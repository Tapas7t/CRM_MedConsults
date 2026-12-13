import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { formatKolkataDate, formatKolkataTime } from '../../lib/date';
import {
  AUDIT_ACTION_LABELS,
  AUDIT_ENTITY_LABELS,
  formatAuditAction,
  formatAuditEntity,
  formatRole,
} from '../../lib/labels';
import { PageHeader } from '../../components/ui/PageHeader';
import { FilterBar } from '../../components/ui/FilterBar';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { FormField } from '../../components/ui/FormField';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Pagination } from '../../components/ui/Pagination';
import { Drawer } from '../../components/ui/Drawer';
import { StatusChip } from '../../components/ui/StatusChip';
import { Icon } from '../../components/ui/Icon';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../../components/ui/Table';
import { useDebouncedValue } from './adminShared';
import type { ApiSuccessResponse, AuditLogItem, AuditLogsResponse } from '../../types';

const PAGE_SIZE = 20;

/** "registrationNo" -> "Registration no" ; meta keys are field names, never enums. */
function formatMetaKey(key: string): string {
  const spaced = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').toLowerCase();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function formatMetaValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  // Snake-case enum values (e.g. checked_in, DOCTOR_APPROVED) are shown as readable text
  if (typeof value === 'string' && /^[a-zA-Z0-9]+(_[a-zA-Z0-9]+)+$/.test(value)) return formatAuditAction(value);
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
}

function formatTimestamp(at: string): string {
  return `${formatKolkataDate(at, { day: 'numeric', month: 'short', year: 'numeric' })}, ${formatKolkataTime(at)}`;
}

/** Converts YYYY-MM-DD filter dates to Asia/Kolkata day boundaries. */
export function auditRangeParams(from: string, to: string): Record<string, string> {
  const params: Record<string, string> = {};
  if (from) params.from = `${from}T00:00:00.000+05:30`;
  if (to) params.to = `${to}T23:59:59.999+05:30`;
  return params;
}

export function AdminAuditLogPage() {
  useDocumentMeta('Audit log', 'Who viewed or changed what, and when.');

  const [actor, setActor] = useState('');
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AuditLogItem | null>(null);
  const debouncedActor = useDebouncedValue(actor.trim(), 300);
  const rangeError = from && to && from > to ? 'From date cannot be after To date.' : null;

  const filterKey = `${debouncedActor}|${action}|${entityType}|${from}|${to}`;
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey);
    setPage(1);
  }

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-audit-logs', debouncedActor, action, entityType, from, to, page],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_SIZE),
        ...auditRangeParams(from, to),
      });
      if (debouncedActor) params.set('actor', debouncedActor);
      if (action) params.set('action', action);
      if (entityType) params.set('entityType', entityType);
      const res = await api.get<ApiSuccessResponse<AuditLogsResponse>>(`/audit-logs?${params}`);
      return res.data.data;
    },
    enabled: !rangeError,
  });

  const logs = data?.auditLogs || [];
  const totalPages = data?.pagination?.totalPages || 1;
  const hasFilters = Boolean(debouncedActor || action || entityType || from || to);

  const clearFilters = () => {
    setActor('');
    setAction('');
    setEntityType('');
    setFrom('');
    setTo('');
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Audit log"
        subtitle="A read-only record of sign-ins, approvals, record views, changes and exports."
        badge={data?.pagination ? <StatusChip label={`${data.pagination.total} entries`} variant="teal" /> : undefined}
      />

      <FilterBar>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end w-full">
          <FormField label="Actor" htmlFor="audit-actor">
            <Input
              id="audit-actor"
              type="search"
              placeholder="Name or email"
              value={actor}
              onChange={(e) => setActor(e.target.value)}
              leftIcon={<Icon name="search" size="sm" />}
            />
          </FormField>
          <FormField label="Action" htmlFor="audit-action">
            <Select id="audit-action" value={action} onChange={(e) => setAction(e.target.value)}>
              <option value="">All actions</option>
              {Object.keys(AUDIT_ACTION_LABELS).map((key) => (
                <option key={key} value={key}>
                  {formatAuditAction(key)}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Entity" htmlFor="audit-entity">
            <Select id="audit-entity" value={entityType} onChange={(e) => setEntityType(e.target.value)}>
              <option value="">All entities</option>
              {Object.keys(AUDIT_ENTITY_LABELS).map((key) => (
                <option key={key} value={key}>
                  {formatAuditEntity(key)}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="From" htmlFor="audit-from" error={rangeError || undefined}>
            <Input id="audit-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </FormField>
          <FormField label="To" htmlFor="audit-to">
            <Input id="audit-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </FormField>
        </div>
      </FilterBar>

      {rangeError ? (
        <ErrorState title="Check the date range" message={rangeError} />
      ) : isLoading ? (
        <Card padding="md" className="flex flex-col gap-3" data-testid="audit-skeleton">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </Card>
      ) : isError ? (
        <ErrorState title="Could not load the audit log" message={getApiError(error).message} onRetry={() => refetch()} />
      ) : logs.length === 0 ? (
        <EmptyState
          icon="history"
          title="No audit entries"
          description={hasFilters ? 'No entries match the current filters.' : 'Recorded actions will appear here.'}
          action={
            hasFilters ? (
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="flex flex-col gap-4">
          <Table>
            <TableHeader>
              <tr>
                <TableHead>When</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Entity</TableHead>
                <TableHead className="text-right">Details</TableHead>
              </tr>
            </TableHeader>
            <TableBody>
              {logs.map((log) => (
                <TableRow key={log._id}>
                  <TableCell className="text-xs whitespace-nowrap">{formatTimestamp(log.at)}</TableCell>
                  <TableCell>
                    <div className="flex flex-col min-w-0">
                      <span className="font-semibold text-primary truncate">{log.actorId?.name || '—'}</span>
                      <span className="text-xs text-on-surface-variant truncate">
                        {formatRole(log.actorId?.role || log.role)}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>{formatAuditAction(log.action)}</TableCell>
                  <TableCell>
                    <StatusChip label={formatAuditEntity(log.entityType)} variant="neutral" />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelected(log)}
                      aria-label={`View details for ${formatAuditAction(log.action)}`}
                    >
                      View
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {totalPages > 1 && <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />}
        </div>
      )}

      <Drawer
        isOpen={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? formatAuditAction(selected.action) : undefined}
        description={selected ? formatTimestamp(selected.at) : undefined}
      >
        {selected && (
          <dl className="flex flex-col gap-4 text-sm" data-testid="audit-drawer">
            {[
              ['Actor', selected.actorId?.name || '—'],
              ['Actor email', selected.actorId?.email || '—'],
              ['Actor role', formatRole(selected.actorId?.role || selected.role) || '—'],
              ['Entity', formatAuditEntity(selected.entityType) || '—'],
              ['Entity ID', selected.entityId || '—'],
              ['IP address', selected.ip || '—'],
            ].map(([label, value]) => (
              <div key={label} className="flex flex-col gap-1">
                <dt className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">{label}</dt>
                <dd className="text-on-surface break-all">{value}</dd>
              </div>
            ))}
            {selected.meta && Object.keys(selected.meta).length > 0 && (
              <div className="flex flex-col gap-2 pt-4 border-t border-outline-variant">
                <dt className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">Details</dt>
                <dd className="flex flex-col gap-2">
                  {Object.entries(selected.meta).map(([key, value]) => (
                    <div key={key} className="flex items-start justify-between gap-4 text-xs">
                      <span className="text-on-surface-variant">{formatMetaKey(key)}</span>
                      <span className="text-on-surface text-right break-all">{formatMetaValue(value)}</span>
                    </div>
                  ))}
                </dd>
              </div>
            )}
          </dl>
        )}
      </Drawer>
    </div>
  );
}
