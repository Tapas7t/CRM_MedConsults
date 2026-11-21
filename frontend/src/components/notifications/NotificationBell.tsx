import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { getRelativeTime } from '../../lib/date';
import type { NotificationItem, ApiSuccessResponse } from '../../types';

export function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  // Query notifications with 60s polling only while document is visible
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

  // Click outside listener
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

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

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
        aria-expanded={isOpen}
        aria-haspopup="true"
        className="relative p-2 rounded-xl text-[#0F292B] hover:text-[#0D3B3E] hover:bg-teal-50 transition-colors focus:outline-none focus:ring-2 focus:ring-[#3FA396]"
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
          {/* Header */}
          <div className="px-4 py-3 border-b border-teal-100 flex items-center justify-between bg-[#F4FBF9]">
            <div className="flex items-center gap-2">
              <span className="font-headline text-sm font-bold text-[#0F292B]">
                Notifications
              </span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-teal-100 text-[#0D3B3E] text-xs font-bold">
                  {unreadCount} new
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllReadMutation.mutate()}
                disabled={markAllReadMutation.isPending}
                className="text-xs font-semibold text-[#3FA396] hover:text-[#0D3B3E] transition-colors disabled:opacity-50"
              >
                Mark all as read
              </button>
            )}
          </div>

          {/* Notifications List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-teal-50">
            {isLoading ? (
              <div className="p-6 text-center text-xs text-[#4A6062] flex flex-col items-center gap-2">
                <span className="material-symbols-outlined text-2xl text-[#3FA396] animate-spin">
                  progress_activity
                </span>
                <span>Loading notifications...</span>
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-8 text-center flex flex-col items-center gap-2 text-[#4A6062]">
                <div className="w-10 h-10 rounded-full bg-teal-50 flex items-center justify-center text-[#3FA396]">
                  <span className="material-symbols-outlined text-xl">notifications_off</span>
                </div>
                <span className="text-xs font-semibold text-[#0F292B]">No notifications yet</span>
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
                      !item.read ? 'bg-[#3FA396]' : 'bg-transparent'
                    }`}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-bold text-[#0F292B] truncate">
                        {item.title}
                      </span>
                      <span className="text-[10px] text-[#4A6062] shrink-0">
                        {getRelativeTime(item.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-[#4A6062] mt-0.5 line-clamp-2 leading-relaxed">
                      {item.message}
                    </p>
                    <div className="flex items-center gap-3 mt-1.5">
                      {item.link && (
                        <Link
                          to={item.link}
                          onClick={() => {
                            if (!item.read) markReadMutation.mutate(item._id);
                            setIsOpen(false);
                          }}
                          className="text-[11px] font-bold text-[#3FA396] hover:underline flex items-center gap-0.5"
                        >
                          <span>View details</span>
                          <span className="material-symbols-outlined text-[12px]">arrow_forward</span>
                        </Link>
                      )}
                      {!item.read && (
                        <button
                          type="button"
                          onClick={() => markReadMutation.mutate(item._id)}
                          className="text-[11px] text-[#4A6062] hover:text-[#0F292B]"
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
          <div className="p-2.5 border-t border-teal-100 bg-[#F4FBF9] text-center">
            <Link
              to="/notifications"
              onClick={() => setIsOpen(false)}
              className="text-xs font-bold text-[#3FA396] hover:text-[#0D3B3E] transition-colors"
            >
              View all notifications
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
