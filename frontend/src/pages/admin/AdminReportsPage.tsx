import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { api, getApiError } from '../../lib/api';
import { formatRole } from '../../lib/labels';
import { StaffReportsPage, type ReportsRange } from '../staff/StaffReportsPage';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Icon } from '../../components/ui/Icon';
import { useToast } from '../../components/ui/Toast';
import { formatRupees } from './adminShared';
import type {
  ApiSuccessResponse,
  DoctorWorkloadItem,
  LeadsOverTimeData,
  NoShowsReportData,
  TopStaffItem,
} from '../../types';

type ExportType = 'leads' | 'appointments' | 'patients';

const EXPORT_TYPES: Array<{ type: ExportType; label: string }> = [
  { type: 'leads', label: 'Leads' },
  { type: 'appointments', label: 'Appointments' },
  { type: 'patients', label: 'Patients' },
];

/** Reads the JSON error out of a failed blob download so the API message can be shown. */
export async function readExportError(err: unknown): Promise<string> {
  if (axios.isAxiosError(err) && err.response?.data instanceof Blob) {
    try {
      const parsed = JSON.parse(await err.response.data.text());
      if (parsed?.error?.message) return parsed.error.message as string;
    } catch {
      // fall through to the generic message
    }
  }
  return getApiError(err).message;
}

function useAdminReport<T>(key: string, path: string, range: ReportsRange, extra = '') {
  return useQuery({
    queryKey: ['admin-report', key, range.from, range.to, extra],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<T>>(`${path}?from=${range.from}&to=${range.to}${extra}`);
      return res.data.data;
    },
    enabled: range.isValid,
  });
}

function BarList({ rows, ariaLabel }: { rows: Array<{ label: string; value: number }>; ariaLabel: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="flex flex-col gap-2" role="img" aria-label={ariaLabel}>
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[minmax(0,10rem)_1fr_3rem] items-center gap-3 text-xs">
          <span className="truncate text-on-surface-variant" title={r.label}>
            {r.label}
          </span>
          <div className="h-2.5 rounded-full bg-surface-container overflow-hidden">
            <div className="h-full rounded-full bg-secondary" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
          <span className="font-mono font-semibold text-on-surface text-right">{r.value}</span>
        </div>
      ))}
    </div>
  );
}

function TextTable({ caption, headers, rows }: { caption: string; headers: string[]; rows: Array<Array<ReactNode>> }) {
  return (
    <details className="text-xs">
      <summary className="cursor-pointer font-semibold text-secondary hover:text-primary">View as table</summary>
      <table className="w-full mt-2 text-left">
        <caption className="sr-only">{caption}</caption>
        <thead className="text-on-surface-variant uppercase tracking-wider">
          <tr>
            {headers.map((h) => (
              <th key={h} className="p-2">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant text-on-surface">
          {rows.map((cells, i) => (
            <tr key={i}>
              {cells.map((c, j) => (
                <td key={j} className="p-2">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

function ReportSection({
  title,
  subtitle,
  isLoading,
  isError,
  error,
  onRetry,
  isEmpty,
  emptyText,
  children,
}: {
  title: string;
  subtitle: string;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
  isEmpty: boolean;
  emptyText: string;
  children: ReactNode;
}) {
  return (
    <Card padding="md" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="font-headline font-bold text-base text-on-surface">{title}</h2>
        <p className="text-xs text-on-surface-variant">{subtitle}</p>
      </div>
      {isLoading ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-5 w-full" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState title={`Could not load ${title.toLowerCase()}`} message={getApiError(error).message} onRetry={onRetry} />
      ) : isEmpty ? (
        <EmptyState icon="bar_chart" title="No data for this period" description={emptyText} />
      ) : (
        children
      )}
    </Card>
  );
}

export function AdminAdvancedReports({ range }: { range: ReportsRange }) {
  const toast = useToast();
  const [exporting, setExporting] = useState<ExportType | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const leadsOverTime = useAdminReport<LeadsOverTimeData>('leads-over-time', '/reports/leads-over-time', range, '&granularity=day');
  const workload = useAdminReport<{ workload: DoctorWorkloadItem[] }>('doctor-workload', '/reports/doctor-workload', range);
  const noShows = useAdminReport<NoShowsReportData>('no-shows', '/reports/no-shows', range);
  const topStaff = useAdminReport<{ staff: TopStaffItem[] }>('top-staff', '/reports/top-staff', range);

  const handleExport = async (type: ExportType) => {
    setExporting(type);
    setExportError(null);
    try {
      const res = await api.get<Blob>('/reports/export.csv', {
        params: { type, from: range.from, to: range.to },
        responseType: 'blob',
      });
      const url = URL.createObjectURL(res.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${type}-${range.from}-to-${range.to}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success('Export ready', `${type.charAt(0).toUpperCase() + type.slice(1)} CSV downloaded.`);
    } catch (err) {
      const message = await readExportError(err);
      setExportError(message);
      toast.error('Export failed', message);
    } finally {
      setExporting(null);
    }
  };

  const lotRows = (leadsOverTime.data?.data || []).map((d) => ({ label: d.date, value: d.count }));
  const workloadRows = workload.data?.workload || [];
  const noShowDoctors = noShows.data?.byDoctor || [];
  const noShowDays = noShows.data?.byDayOfWeek || [];
  const staffRows = topStaff.data?.staff || [];

  return (
    <div className="flex flex-col gap-6" data-testid="admin-advanced-reports">
      <Card padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="font-headline font-bold text-base text-on-surface">Export CSV</h2>
          <p className="text-xs text-on-surface-variant">
            Downloads cover the selected period. Every export is recorded in the audit log.
          </p>
          {exportError && (
            <p role="alert" className="text-xs text-error">
              {exportError}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {EXPORT_TYPES.map(({ type, label }) => (
            <Button
              key={type}
              variant="outline"
              size="sm"
              onClick={() => handleExport(type)}
              isLoading={exporting === type}
              disabled={!range.isValid || (exporting !== null && exporting !== type)}
              leftIcon={<Icon name="download" size="xs" />}
            >
              {label}
            </Button>
          ))}
        </div>
      </Card>

      <ReportSection
        title="Leads over time"
        subtitle="New leads per day in the selected period."
        isLoading={leadsOverTime.isLoading}
        isError={leadsOverTime.isError}
        error={leadsOverTime.error}
        onRetry={() => leadsOverTime.refetch()}
        isEmpty={lotRows.length === 0}
        emptyText="No leads were created in this period."
      >
        <BarList rows={lotRows} ariaLabel="Leads per day" />
        <TextTable caption="Leads per day" headers={['Date', 'Leads']} rows={lotRows.map((r) => [r.label, r.value])} />
      </ReportSection>

      <ReportSection
        title="Doctor workload"
        subtitle="Appointments, outcomes and fees collected per doctor."
        isLoading={workload.isLoading}
        isError={workload.isError}
        error={workload.error}
        onRetry={() => workload.refetch()}
        isEmpty={workloadRows.length === 0}
        emptyText="No appointments in this period."
      >
        <BarList
          rows={workloadRows.map((w) => ({ label: w.doctorName, value: w.totalAppointments }))}
          ariaLabel="Appointments per doctor"
        />
        <TextTable
          caption="Doctor workload"
          headers={['Doctor', 'Specialty', 'Total', 'Completed', 'Cancelled', 'No-shows', 'Fees']}
          rows={workloadRows.map((w) => [
            w.doctorName,
            w.specialty || '—',
            w.totalAppointments,
            w.completed,
            w.cancelled,
            w.noShow,
            formatRupees(w.revenue),
          ])}
        />
      </ReportSection>

      <ReportSection
        title="No-shows"
        subtitle={`Overall no-show rate ${noShows.data?.overallNoShowRate ?? 0}% across ${noShows.data?.totalAppointments ?? 0} appointments.`}
        isLoading={noShows.isLoading}
        isError={noShows.isError}
        error={noShows.error}
        onRetry={() => noShows.refetch()}
        isEmpty={noShowDoctors.length === 0}
        emptyText="No appointments in this period."
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="flex flex-col gap-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">By doctor</h3>
            <BarList rows={noShowDoctors.map((d) => ({ label: d.doctorName, value: d.noShows }))} ariaLabel="No-shows per doctor" />
            <TextTable
              caption="No-shows by doctor"
              headers={['Doctor', 'Appointments', 'No-shows', 'Rate']}
              rows={noShowDoctors.map((d) => [d.doctorName, d.total, d.noShows, `${d.noShowRate}%`])}
            />
          </div>
          <div className="flex flex-col gap-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">By weekday</h3>
            <BarList rows={noShowDays.map((d) => ({ label: d.dayOfWeek, value: d.noShows }))} ariaLabel="No-shows per weekday" />
            <TextTable
              caption="No-shows by weekday"
              headers={['Day', 'Appointments', 'No-shows', 'Rate']}
              rows={noShowDays.map((d) => [d.dayOfWeek, d.total, d.noShows, `${d.noShowRate}%`])}
            />
          </div>
        </div>
      </ReportSection>

      <ReportSection
        title="Top staff"
        subtitle="Leads handled and converted, and tasks completed per team member."
        isLoading={topStaff.isLoading}
        isError={topStaff.isError}
        error={topStaff.error}
        onRetry={() => topStaff.refetch()}
        isEmpty={staffRows.length === 0}
        emptyText="No staff activity in this period."
      >
        <BarList
          rows={staffRows.map((s) => ({ label: s.name, value: s.leadsConverted + s.tasksCompleted }))}
          ariaLabel="Converted leads plus completed tasks per team member"
        />
        <TextTable
          caption="Top staff"
          headers={['Name', 'Role', 'Leads handled', 'Leads converted', 'Tasks completed']}
          rows={staffRows.map((s) => [s.name, formatRole(s.role), s.leadsHandled, s.leadsConverted, s.tasksCompleted])}
        />
      </ReportSection>
    </div>
  );
}

export function AdminReportsPage() {
  return (
    <StaffReportsPage
      title="Reports"
      subtitle="Clinic volume, lead sources, doctor workload, no-shows and team activity, with CSV export."
      renderExtra={(range) => <AdminAdvancedReports range={range} />}
    />
  );
}
