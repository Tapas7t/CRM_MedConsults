import type { Server as HttpServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { verifyAccess } from '../utils/jwt.js';
import { UserModel } from '../modules/user/user.model.js';
import { Doctor } from '../modules/doctor/doctor.model.js';

let io: Server | null = null;

export interface SocketServerOptions {
  maxConnectionsPerIpPerMinute?: number;
}

const ipConnectionTimestamps = new Map<string, number[]>();

export function resetSocketRateLimitForTesting(): void {
  ipConnectionTimestamps.clear();
}

function isIpRateLimited(ip: string, limit: number): boolean {
  const now = Date.now();
  const windowStart = now - 60 * 1000;
  const recent = (ipConnectionTimestamps.get(ip) || []).filter((ts) => ts > windowStart);
  if (recent.length >= limit) {
    ipConnectionTimestamps.set(ip, recent);
    return true;
  }
  recent.push(now);
  ipConnectionTimestamps.set(ip, recent);
  return false;
}

export function initSocketServer(
  httpServer: HttpServer,
  options: SocketServerOptions = {}
): Server {
  const maxConnections =
    options.maxConnectionsPerIpPerMinute ?? (env.NODE_ENV === 'test' ? 100 : 30);

  const server = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin || env.CORS_ORIGINS.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error('Origin not allowed by CORS'));
        }
      },
      credentials: true,
    },
  });

  server.use(async (socket: Socket, next) => {
    try {
      const clientIp =
        (socket.handshake.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
        socket.handshake.address ||
        'unknown';

      if (isIpRateLimited(clientIp, maxConnections)) {
        return next(new Error('RATE_LIMIT_EXCEEDED'));
      }

      const authToken =
        typeof socket.handshake.auth?.token === 'string'
          ? socket.handshake.auth.token
          : undefined;
      const headerAuth =
        typeof socket.handshake.headers.authorization === 'string' &&
        socket.handshake.headers.authorization.startsWith('Bearer ')
          ? socket.handshake.headers.authorization.slice(7)
          : undefined;

      const token = authToken || headerAuth;
      if (!token) {
        return next(new Error('UNAUTHORIZED'));
      }

      let decoded: ReturnType<typeof verifyAccess> & { exp?: number };
      try {
        decoded = verifyAccess(token) as ReturnType<typeof verifyAccess> & { exp?: number };
      } catch (err) {
        if (err instanceof jwt.TokenExpiredError) {
          return next(new Error('TOKEN_EXPIRED'));
        }
        return next(new Error('TOKEN_INVALID'));
      }

      const user = await UserModel.findOne({ _id: decoded.userId, isDeleted: false }).select(
        '_id role status'
      );
      if (!user) {
        return next(new Error('UNAUTHORIZED'));
      }

      if (user.status === 'blocked') {
        return next(new Error('FORBIDDEN'));
      }

      socket.data.userId = user._id.toString();
      socket.data.role = user.role;
      socket.data.tokenExpMs = decoded.exp ? decoded.exp * 1000 : undefined;

      return next();
    } catch {
      return next(new Error('UNAUTHORIZED'));
    }
  });

  server.on('connection', async (socket: Socket) => {
    const userId = socket.data.userId as string | undefined;
    const role = socket.data.role as string | undefined;
    const tokenExpMs = socket.data.tokenExpMs as number | undefined;

    if (!userId || !role) {
      socket.disconnect(true);
      return;
    }

    await socket.join(`user:${userId}`);

    if (role === 'doctor') {
      try {
        const doctor = await Doctor.findOne({ userId, isDeleted: false }).select('_id');
        if (doctor) {
          await socket.join(`doctor:${doctor._id.toString()}`);
        }
      } catch {
        // Ignore room lookup failure
      }
    } else if (role === 'staff' || role === 'admin') {
      await socket.join('clinic');
    }

    let expiryTimer: ReturnType<typeof setTimeout> | undefined;
    if (tokenExpMs !== undefined) {
      const remainingMs = tokenExpMs - Date.now();
      if (remainingMs <= 0) {
        socket.disconnect(true);
        return;
      }
      // Cap setTimeout at 2^31 - 1 ms
      const safeDelay = Math.min(remainingMs, 2_147_483_647);
      expiryTimer = setTimeout(() => {
        socket.disconnect(true);
      }, safeDelay);
      if (typeof expiryTimer.unref === 'function') {
        expiryTimer.unref();
      }
    }

    socket.on('disconnect', () => {
      if (expiryTimer) {
        clearTimeout(expiryTimer);
      }
    });
  });

  io = server;
  return server;
}

export function getIO(): Server | null {
  return io;
}

export function closeSocketServer(): void {
  if (io) {
    io.close();
    io = null;
  }
}

export function disconnectUserSockets(userId: string): void {
  try {
    if (!io || !userId) return;
    io.in(`user:${userId}`).disconnectSockets(true);
  } catch (err) {
    console.error('Socket disconnect failed (silenced):', (err as Error)?.message || err);
  }
}

export interface AppointmentChangedPayload {
  appointmentId: string;
  doctorId: string;
  status: string;
  tokenNumber: number;
  queueDate: string;
}

export function emitAppointmentChanged(
  payload: AppointmentChangedPayload,
  patientUserId?: string
): void {
  try {
    if (!io) return;
    const cleanPayload: AppointmentChangedPayload = {
      appointmentId: payload.appointmentId,
      doctorId: payload.doctorId,
      status: payload.status,
      tokenNumber: payload.tokenNumber,
      queueDate: payload.queueDate,
    };
    const targets = ['clinic', `doctor:${cleanPayload.doctorId}`];
    if (patientUserId) {
      targets.push(`user:${patientUserId}`);
    }
    io.to(targets).emit('appointment.changed', cleanPayload);
  } catch (err) {
    console.error('Socket emit appointment.changed failed (silenced):', (err as Error)?.message || err);
  }
}

export interface QueueChangedPayload {
  doctorId: string;
  queueDate: string;
}

export function emitQueueChanged(payload: QueueChangedPayload): void {
  try {
    if (!io) return;
    const cleanPayload: QueueChangedPayload = {
      doctorId: payload.doctorId,
      queueDate: payload.queueDate,
    };
    io.to(['clinic', `doctor:${cleanPayload.doctorId}`]).emit('queue.changed', cleanPayload);
  } catch (err) {
    console.error('Socket emit queue.changed failed (silenced):', (err as Error)?.message || err);
  }
}

export function emitNotificationCreated(userId: string, id: string): void {
  try {
    if (!io || !userId) return;
    io.to(`user:${userId}`).emit('notification.created', { id });
  } catch (err) {
    console.error('Socket emit notification.created failed (silenced):', (err as Error)?.message || err);
  }
}

export interface DoctorPresencePayload {
  doctorId: string;
  online: boolean;
}

export function emitDoctorPresence(payload: DoctorPresencePayload): void {
  try {
    if (!io) return;
    const cleanPayload: DoctorPresencePayload = {
      doctorId: payload.doctorId,
      online: payload.online,
    };
    io.to('clinic').emit('doctor.presence', cleanPayload);
  } catch (err) {
    console.error('Socket emit doctor.presence failed (silenced):', (err as Error)?.message || err);
  }
}
