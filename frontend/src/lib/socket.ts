import { io, type Socket } from 'socket.io-client';
import { env } from './env';
import { tokenStore } from '../auth/tokenStore';

export type SocketConnectionStatus = 'connected' | 'reconnecting' | 'disconnected';

let socketInstance: Socket | null = null;
let currentStatus: SocketConnectionStatus = 'disconnected';
const statusListeners = new Set<(status: SocketConnectionStatus) => void>();

function notifyStatus(next: SocketConnectionStatus) {
  if (currentStatus === next) return;
  currentStatus = next;
  statusListeners.forEach((listener) => listener(next));
}

function getSocketBaseUrl(): string {
  return (env.VITE_SOCKET_URL || env.VITE_API_BASE_URL).replace(/\/api\/v1\/?$/, '');
}

export function getSocket(): Socket | null {
  return socketInstance;
}

export function getSocketStatus(): SocketConnectionStatus {
  return currentStatus;
}

export function subscribeSocketStatus(
  listener: (status: SocketConnectionStatus) => void
): () => void {
  statusListeners.add(listener);
  listener(currentStatus);
  return () => {
    statusListeners.delete(listener);
  };
}

export function connectSocket(explicitToken?: string): Socket | null {
  const token = explicitToken ?? tokenStore.get();
  if (!token) {
    return null;
  }

  if (!socketInstance) {
    socketInstance = io(getSocketBaseUrl(), {
      autoConnect: false,
      transports: ['websocket', 'polling'],
      auth: { token },
    });

    socketInstance.on('connect', () => {
      notifyStatus('connected');
    });

    socketInstance.on('disconnect', (reason) => {
      if (reason === 'io client disconnect') {
        notifyStatus('disconnected');
      } else {
        notifyStatus('reconnecting');
      }
    });

    socketInstance.on('connect_error', () => {
      notifyStatus('reconnecting');
    });

    socketInstance.io.on('reconnect_attempt', () => {
      const latestToken = tokenStore.get();
      if (socketInstance && latestToken) {
        socketInstance.auth = { token: latestToken };
      }
      notifyStatus('reconnecting');
    });
  } else {
    socketInstance.auth = { token };
  }

  if (!socketInstance.connected) {
    socketInstance.connect();
  }

  return socketInstance;
}

export function reconnectSocketWithToken(newToken: string): void {
  if (!socketInstance) {
    return;
  }
  socketInstance.auth = { token: newToken };
  if (socketInstance.connected) {
    socketInstance.disconnect();
  }
  socketInstance.connect();
}

export function disconnectSocket(): void {
  if (socketInstance) {
    socketInstance.removeAllListeners();
    socketInstance.disconnect();
    socketInstance = null;
  }
  notifyStatus('disconnected');
}
