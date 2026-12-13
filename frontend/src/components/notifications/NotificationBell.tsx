import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { getRelativeTime } from '../../lib/date';
import { useRealtime } from '../../lib/useRealtime';
import type { NotificationItem, ApiSuccessResponse } from '../../types';

export interface NotificationBellProps {
  variant?: 'topbar' | 'sidebar';
  collapsed?: boolean;
  onItemClick?: () => void;
  isActive?: boolean;
}

function resolveNotificationLink(link?: string): string {
  if (!link) return '';
  if (link.startsWith('/leads/')) {
    const leadId = link.replace('/leads/', '');
    return `/staff/leads?leadId=${leadId}`;
  }
  if (link === '/leads') return '/staff/leads';
  if (link.startsWith('/tasks')) return `/staff/tasks${link.includes('?') ? link.substring(link.indexOf('?')) : ''}`;
  return link;
}

export function NotificationBell({
  variant = 'topbar',
  collapsed = false,
  onItemClick,
  isActive = false,
}: NotificationBellProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 80, left: 280 });
  const dropdownRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const queryClient = useQueryClient();
  const { isConnected: isRealtimeConnected } = useRealtime();

  // Query notifications with 60s polling only while document is visible and socket is disconnected
  const { data, isLoading } = useQuery({
    queryKey: ['notifications', 'bell'],
    queryFn: async () => {
      const res = await api.get<
        ApiSuccessResponse<{
          notifications: NotificationItem[];
          unreadCount: number;
        }>
      >('/notifications?limit=5');
      return res.data.data;
    },
    refetchInterval: () => {
      if (isRealtimeConnected) {
        return false;
      }
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        return false;
      }
      return 60000;
    },
    refetchOnWindowFocus: true,
  });

  // Handle visibility change to resume/pause polling
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        queryClient.invalidateQueries({ queryKey: ['notifications'] });
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [queryClient]);

  // Click outside listener for topbar variant
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        variant === 'topbar' &&
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        !buttonRef.current?.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, variant]);

  // Mark single notification as read mutation
  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.patch(`/notifications/${id}/read`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  // Mark all as read mutation
  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      await api.post('/notifications/read-all');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const unreadCount = data?.unreadCount || 0;
  const notifications = data?.notifications || [];

  const handleToggle = () => {
    if (!isOpen && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const isMobile = typeof window !== 'undefined' && window.innerWidth < 1024;
      setCoords({
        top: Math.max(16, Math.min(typeof window !== 'undefined' ? window.innerHeight - 440 : 200, rect.top)),
        left: isMobile ? Math.max(16, rect.left) : rect.right + 12,
      });
    }
    setIsOpen((prev) => !prev);
  };

  const renderDropdownContent = () => (
    <>
      {/* Header */}
      <div className="px-4 py-3 border-b border-teal-100 flex items-center justify-between bg-surface-container-low">
        <div className="flex items-center gap-2">
          <span className="font-headline text-sm font-bold text-on-surface">
            Notifications
          </span>
          {unreadCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-teal-100 text-primary text-xs font-bold">
              {unreadCount} new
            </span>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => markAllReadMutation.mutate()}
            disabled={markAllReadMutation.isPending}
            className="text-xs font-semibold text-secondary hover:text-primary transition-colors disabled:opacity-50 cursor-pointer"
          >
            Mark all as read
          </button>
        )}
      </div>

      {/* Notifications List */}
      <div className="max-h-80 overflow-y-auto divide-y divide-teal-50">
        {isLoading ? (
          <div className="p-6 text-center text-xs text-on-surface-variant flex flex-col items-center gap-2">
            <span className="material-symbols-outlined text-2xl text-secondary animate-spin">
              progress_activity
            </span>
            <span>Loading notifications...</span>
          </div>
        ) : notifications.length === 0 ? (
          <div className="p-8 text-center flex flex-col items-center gap-2 text-on-surface-variant">
            <div className="w-10 h-10 rounded-full bg-teal-50 flex items-center justify-center text-secondary">
              <span className="material-symbols-outlined text-xl">notifications_off</span>
            </div>
            <span className="text-xs font-semibold text-on-surface">No notifications yet</span>
            <span className="text-[11px]">You are all caught up on clinic updates.</span>
          </div>
        ) : (
          notifications.map((item) => (
            <div
              key={item._id}
              className={`p-3.5 flex items-start gap-3 transition-colors ${
                !item.read ? 'bg-teal-50/40 hover:bg-teal-50/70' : 'hover:bg-slate-50'
              }`}
            >
              <div
                className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                  !item.read ? 'bg-secondary' : 'bg-transparent'
                }`}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-bold text-on-surface truncate">
                    {item.title}
                  </span>
                  <span className="text-[10px] text-on-surface-variant shrink-0">
                    {getRelativeTime(item.createdAt)}
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant mt-0.5 line-clamp-2 leading-relaxed">
                  {item.message}
                </p>
                <div className="flex items-center gap-3 mt-1.5">
                  {item.link && (
                    <Link
                      to={resolveNotificationLink(item.link)}
                      onClick={() => {
                        if (!item.read) markReadMutation.mutate(item._id);
                        setIsOpen(false);
                        onItemClick?.();
                      }}
                      className="text-[11px] font-bold text-secondary hover:underline flex items-center gap-0.5"
                    >
                      <span>View details</span>
                      <span className="material-symbols-outlined text-[12px]">arrow_forward</span>
                    </Link>
                  )}
                  {!item.read && (
                    <button
                      type="button"
                      onClick={() => markReadMutation.mutate(item._id)}
                      className="text-[11px] text-on-surface-variant hover:text-on-surface cursor-pointer"
                    >
                      Mark as read
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer */}
      <div className="p-2.5 border-t border-teal-100 bg-surface-container-low text-center">
        <Link
          to="/notifications"
          onClick={() => {
            setIsOpen(false);
            onItemClick?.();
          }}
          className="text-xs font-bold text-secondary hover:text-primary transition-colors"
        >
          View all notifications
        </Link>
      </div>
    </>
  );

  // Topbar variant (legacy)
  if (variant === 'topbar') {
    return (
      <div className="relative" ref={dropdownRef}>
        <button
          ref={buttonRef}
          type="button"
          onClick={handleToggle}
          aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
          aria-expanded={isOpen}
          aria-haspopup="true"
          className="relative p-2 rounded-xl text-on-surface hover:text-primary hover:bg-teal-50 transition-colors focus:outline-none focus:ring-2 focus:ring-secondary"
        >
          <span className="material-symbols-outlined text-[22px]">notifications</span>
          {unreadCount > 0 && (
            <span
              data-testid="notifications-unread-badge"
              className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-error text-white font-headline text-[10px] font-bold flex items-center justify-center leading-none shadow-xs"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>

        {isOpen && (
          <div
            data-testid="notifications-dropdown"
            className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white border border-teal-100 shadow-xl shadow-teal-950/10 z-50 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150"
          >
            {renderDropdownContent()}
          </div>
        )}
      </div>
    );
  }

  // Sidebar variant
  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={handleToggle}
        aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
        aria-expanded={isOpen}
        aria-haspopup="true"
        title={collapsed ? `Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}` : undefined}
        className={`w-full flex items-center ${
          collapsed ? 'justify-center p-2.5' : 'gap-3 px-3.5 py-2'
        } rounded-xl font-medium text-sm transition-all outline-none focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-1 focus-visible:ring-offset-surface-container relative cursor-pointer ${
          isActive
            ? 'bg-white/90 text-primary font-semibold border border-teal-200/70 shadow-sm'
            : 'text-on-surface hover:text-primary hover:bg-teal-100/40'
        }`}
      >
        {isActive && (
          <span
            className="absolute left-0 top-2 bottom-2 w-1 bg-secondary rounded-r-full"
            aria-hidden="true"
          />
        )}
        <div className="relative flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-[16px] text-secondary" aria-hidden="true">notifications</span>
          {collapsed && unreadCount > 0 && (
            <span
              data-testid="notifications-unread-badge"
              className="absolute -top-1.5 -right-1.5 min-w-[16px] h-[16px] px-0.5 rounded-full bg-error text-white font-headline text-[9px] font-bold flex items-center justify-center leading-none shadow-xs"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </div>
        {!collapsed && (
          <div className="flex items-center justify-between flex-1 min-w-0">
            <span className="truncate text-sm font-medium">Notifications</span>
            {unreadCount > 0 && (
              <span
                data-testid="notifications-unread-badge"
                className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-error text-white font-headline text-[10px] font-bold flex items-center justify-center leading-none shadow-xs"
              >
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </div>
        )}
      </button>

      {/* Floating Dropdown portal */}
      {isOpen && typeof document !== 'undefined' &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-50 bg-slate-900/20 backdrop-blur-xs"
              onClick={() => setIsOpen(false)}
              aria-hidden="true"
            />
            <div
              ref={dropdownRef}
              data-testid="notifications-dropdown"
              style={{
                position: 'fixed',
                top: `${coords.top}px`,
                left: `${coords.left}px`,
              }}
              className="w-80 sm:w-96 rounded-2xl bg-white border border-teal-100 shadow-2xl z-50 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150"
            >
              {renderDropdownContent()}
            </div>
          </>,
          document.body
        )}
    </div>
  );
}
