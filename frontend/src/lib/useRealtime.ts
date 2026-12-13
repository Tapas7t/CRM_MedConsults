import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getSocket,
  getSocketStatus,
  subscribeSocketStatus,
  type SocketConnectionStatus,
} from './socket';

export interface UseRealtimeResult {
  isConnected: boolean;
  connectionStatus: SocketConnectionStatus;
}

export function useRealtimeStatus(): UseRealtimeResult {
  const [connectionStatus, setConnectionStatus] = useState<SocketConnectionStatus>(() =>
    getSocketStatus()
  );

  useEffect(() => {
    return subscribeSocketStatus(setConnectionStatus);
  }, []);

  return {
    isConnected: connectionStatus === 'connected',
    connectionStatus,
  };
}

export function useRealtime(): UseRealtimeResult {
  const queryClient = useQueryClient();
  const [connectionStatus, setConnectionStatus] = useState<SocketConnectionStatus>(() =>
    getSocketStatus()
  );

  useEffect(() => {
    const unsubStatus = subscribeSocketStatus(setConnectionStatus);
    const socket = getSocket();

    if (!socket) {
      return unsubStatus;
    }

    const handleAppointmentChanged = () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['appointments-today'] });
      queryClient.invalidateQueries({ queryKey: ['appointments-summary'] });
      queryClient.invalidateQueries({ queryKey: ['appointment'] });
      queryClient.invalidateQueries({ queryKey: ['doctor-appointments'] });
      queryClient.invalidateQueries({ queryKey: ['doctor-queue-today'] });
      queryClient.invalidateQueries({ queryKey: ['queue-today'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    };

    const handleQueueChanged = () => {
      queryClient.invalidateQueries({ queryKey: ['doctor-queue-today'] });
      queryClient.invalidateQueries({ queryKey: ['queue-today'] });
      queryClient.invalidateQueries({ queryKey: ['appointments-today'] });
      queryClient.invalidateQueries({ queryKey: ['appointments-summary'] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    };

    const handleNotificationCreated = () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    };

    const handleDoctorPresence = () => {
      queryClient.invalidateQueries({ queryKey: ['doctors'] });
      queryClient.invalidateQueries({ queryKey: ['doctors-directory'] });
      queryClient.invalidateQueries({ queryKey: ['staff-doctors'] });
      queryClient.invalidateQueries({ queryKey: ['admin-doctors'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['appointments-summary'] });
    };

    socket.on('appointment.changed', handleAppointmentChanged);
    socket.on('queue.changed', handleQueueChanged);
    socket.on('notification.created', handleNotificationCreated);
    socket.on('doctor.presence', handleDoctorPresence);

    return () => {
      unsubStatus();
      socket.off('appointment.changed', handleAppointmentChanged);
      socket.off('queue.changed', handleQueueChanged);
      socket.off('notification.created', handleNotificationCreated);
      socket.off('doctor.presence', handleDoctorPresence);
    };
  }, [queryClient, connectionStatus]);

  return {
    isConnected: connectionStatus === 'connected',
    connectionStatus,
  };
}
