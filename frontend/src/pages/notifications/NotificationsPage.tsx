import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { getRelativeTime, formatKolkataDate } from '../../lib/date';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Tabs } from '../../components/ui/Tabs';
import { Pagination } from '../../components/ui/Pagination';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import type { NotificationItem, ApiSuccessResponse } from '../../types';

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

export function NotificationsPage() {
  useDocumentMeta('Notifications', 'Review clinical appointments, queue alerts, and consultation updates.');

  const [activeTab, setActiveTab] = useState<'all' | 'unread' | 'read'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const queryClient = useQueryClient();

  const queryParams = new URLSearchParams();
  queryParams.set('page', String(currentPage));
  queryParams.set('limit', '15');
  if (activeTab === 'unread') queryParams.set('read', 'false');
  if (activeTab === 'read') queryParams.set('read', 'true');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['notifications', activeTab, currentPage],
    queryFn: async () => {
      const res = await api.get<
        ApiSuccessResponse<{
          notifications: NotificationItem[];
          unreadCount: number;
        }>
      >(`/notifications?${queryParams.toString()}`);
      return res.data;
    },
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.patch(`/notifications/${id}/read`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      await api.post('/notifications/read-all');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const notifications = data?.data?.notifications || [];
  const pagination = data?.pagination;
  const unreadCount = data?.data?.unreadCount || 0;

  const tabItems = [
    { id: 'all', label: 'All Notifications' },
    {
      id: 'unread',
      label: `Unread${unreadCount > 0 ? ` (${unreadCount})` : ''}`,
    },
    { id: 'read', label: 'Archived / Read' },
  ];

  return (
    <div className="flex flex-col gap-6 max-w-4xl mx-auto w-full">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface tracking-tight">
            Notifications Center
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant mt-1">
            Stay updated on appointment confirmations, schedule shifts, and doctor notes.
          </p>
        </div>

        {unreadCount > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => markAllReadMutation.mutate()}
            disabled={markAllReadMutation.isPending}
            className="self-start sm:self-auto"
          >
            <span className="material-symbols-outlined text-base">done_all</span>
            <span>Mark all as read</span>
          </Button>
        )}
      </div>

      {/* Filter Tabs */}
      <Tabs
        tabs={tabItems}
        activeTab={activeTab}
        onChange={(id) => {
          setActiveTab(id as 'all' | 'unread' | 'read');
          setCurrentPage(1);
        }}
        variant="pill"
      />

      {/* Content */}
      <Card variant="default" padding="none" className="overflow-hidden bg-white/90 backdrop-blur-sm border border-teal-100/80 rounded-2xl shadow-sm">
        {isLoading ? (
          <div className="p-6 flex flex-col gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-start gap-4 p-3 border-b border-teal-50 last:border-none">
                <Skeleton variant="circular" width="36px" height="36px" />
                <div className="flex-1 flex flex-col gap-2">
                  <Skeleton variant="text" width="60%" />
                  <Skeleton variant="text" width="90%" />
                  <Skeleton variant="text" width="30%" />
                </div>
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="p-8 text-center flex flex-col items-center gap-3">
            <span className="material-symbols-outlined text-3xl text-error">error</span>
            <span className="font-bold text-on-surface">Failed to load notifications</span>
            <Button variant="secondary" size="sm" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        ) : notifications.length === 0 ? (
          <div className="p-12">
            <EmptyState
              icon="notifications_off"
              title={
                activeTab === 'unread'
                  ? 'No unread notifications'
                  : 'No notifications in this folder'
              }
              description="When appointments, queue calls, or doctor notes are issued, you will see alerts here."
            />
          </div>
        ) : (
          <div className="divide-y divide-teal-100/60">
            {notifications.map((item) => (
              <div
                key={item._id}
                className={`p-4 sm:p-5 flex items-start gap-3.5 transition-colors ${
                  !item.read ? 'bg-surface-container/40 hover:bg-surface-container/60' : 'hover:bg-slate-50/80'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${
                    !item.read
                      ? 'bg-teal-100 text-primary'
                      : 'bg-slate-100 text-on-surface-variant'
                  }`}
                >
                  <span className="material-symbols-outlined text-lg">
                    {item.type.includes('APPOINTMENT')
                      ? 'calendar_month'
                      : item.type.includes('QUEUE')
                      ? 'confirmation_number'
                      : item.type.includes('NOTE')
                      ? 'description'
                      : 'notifications'}
                  </span>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-on-surface">
                        {item.title}
                      </span>
                      {!item.read && (
                        <span className="w-2 h-2 rounded-full bg-secondary" />
                      )}
                    </div>
                    <span className="text-[11px] text-on-surface-variant">
                      {getRelativeTime(item.createdAt)} •{' '}
                      {formatKolkataDate(item.createdAt, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-on-surface-variant mt-1 leading-relaxed">
                    {item.message}
                  </p>

                  <div className="flex items-center gap-4 mt-3">
                    {item.link && (
                      <Link
                        to={resolveNotificationLink(item.link)}
                        onClick={() => {
                          if (!item.read) markReadMutation.mutate(item._id);
                        }}
                        className="text-xs font-bold text-secondary hover:text-primary transition-colors inline-flex items-center gap-1"
                      >
                        <span>Open details</span>
                        <span className="material-symbols-outlined text-sm">arrow_forward</span>
                      </Link>
                    )}
                    {!item.read && (
                      <button
                        type="button"
                        onClick={() => markReadMutation.mutate(item._id)}
                        className="text-xs text-on-surface-variant hover:text-on-surface font-medium transition-colors"
                      >
                        Mark as read
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <Pagination
          currentPage={pagination.page}
          totalPages={pagination.totalPages}
          onPageChange={setCurrentPage}
        />
      )}
    </div>
  );
}
