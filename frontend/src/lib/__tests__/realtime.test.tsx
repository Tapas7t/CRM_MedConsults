import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StatusChip } from '../../components/ui/StatusChip';
import { useRealtime } from '../useRealtime';
import type { SocketConnectionStatus } from '../socket';

type Handler = (...args: unknown[]) => void;

const listeners = new Map<string, Set<Handler>>();
const statusSubscribers = new Set<(s: SocketConnectionStatus) => void>();
let mockStatus: SocketConnectionStatus = 'disconnected';

const mockSocket = {
  on: vi.fn((event: string, fn: Handler) => {
    if (!listeners.has(event)) listeners.set(event, new Set());
    listeners.get(event)!.add(fn);
  }),
  off: vi.fn((event: string, fn: Handler) => {
    listeners.get(event)?.delete(fn);
  }),
};

function emitMockSocketEvent(event: string, payload: unknown) {
  listeners.get(event)?.forEach((fn) => fn(payload));
}

function setMockSocketStatus(next: SocketConnectionStatus) {
  mockStatus = next;
  statusSubscribers.forEach((fn) => fn(next));
}

vi.mock('../socket', () => ({
  getSocket: () => mockSocket,
  getSocketStatus: () => mockStatus,
  subscribeSocketStatus: (fn: (s: SocketConnectionStatus) => void) => {
    statusSubscribers.add(fn);
    fn(mockStatus);
    return () => {
      statusSubscribers.delete(fn);
    };
  },
}));

function RealtimeProbe() {
  const { isConnected, connectionStatus } = useRealtime();
  const pollingMs = isConnected ? false : 15000;

  return (
    <div>
      <span data-testid="polling-ms">{String(pollingMs)}</span>
      {connectionStatus === 'reconnecting' && (
        <StatusChip label="Reconnecting" variant="warning" size="sm" pulse />
      )}
    </div>
  );
}

describe('useRealtime & Polling Fallback', () => {
  beforeEach(() => {
    listeners.clear();
    statusSubscribers.clear();
    mockStatus = 'disconnected';
    vi.clearAllMocks();
  });

  it('invalidates expected TanStack Query keys for all realtime events', () => {
    const queryClient = new QueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    render(
      <QueryClientProvider client={queryClient}>
        <RealtimeProbe />
      </QueryClientProvider>
    );

    act(() => {
      emitMockSocketEvent('appointment.changed', { appointmentId: 'a1' });
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['appointments'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['appointments-today'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['queue-today'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['admin-overview'] });

    invalidateSpy.mockClear();
    act(() => {
      emitMockSocketEvent('queue.changed', { doctorId: 'd1', queueDate: '2026-12-25' });
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['doctor-queue-today'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['queue-today'] });

    invalidateSpy.mockClear();
    act(() => {
      emitMockSocketEvent('notification.created', { id: 'n1' });
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['notifications'] });

    invalidateSpy.mockClear();
    act(() => {
      emitMockSocketEvent('doctor.presence', { doctorId: 'd1', online: true });
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['doctors'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['doctors-directory'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['staff-doctors'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['admin-doctors'] });
  });

  it('disables polling when connected, falls back to polling when disconnected, and shows Reconnecting chip', () => {
    const queryClient = new QueryClient();

    render(
      <QueryClientProvider client={queryClient}>
        <RealtimeProbe />
      </QueryClientProvider>
    );

    // Initially disconnected -> polling fallback active
    expect(screen.getByTestId('polling-ms').textContent).toBe('15000');
    expect(screen.queryByText('Reconnecting')).toBeNull();

    // Connected -> polling disabled
    act(() => {
      setMockSocketStatus('connected');
    });
    expect(screen.getByTestId('polling-ms').textContent).toBe('false');
    expect(screen.queryByText('Reconnecting')).toBeNull();

    // Reconnecting -> polling fallback active + Reconnecting chip shown
    act(() => {
      setMockSocketStatus('reconnecting');
    });
    expect(screen.getByTestId('polling-ms').textContent).toBe('15000');
    expect(screen.getByText('Reconnecting')).toBeTruthy();

    // Connected again -> polling disabled + Reconnecting chip clears
    act(() => {
      setMockSocketStatus('connected');
    });
    expect(screen.getByTestId('polling-ms').textContent).toBe('false');
    expect(screen.queryByText('Reconnecting')).toBeNull();
  });
});
