import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { getTodayKolkataString } from '../../lib/date';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Card } from '../../components/ui/Card';
import { Skeleton } from '../../components/ui/Skeleton';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatLeadSource, formatLeadStage } from '../../lib/labels';
import type {
  ReportsSummaryData,
  LeadsBySourceData,
  FunnelStageData,
  ApiSuccessResponse,
} from '../../types';

export interface ReportsRange {
  from: string;
  to: string;
  isValid: boolean;
}

export interface StaffReportsPageProps {
  title?: string;
  subtitle?: string;
  /** Additional report sections rendered below the basic reports, sharing the selected period. */
  renderExtra?: (range: ReportsRange) => ReactNode;
}

export function StaffReportsPage({
  title = 'Reports',
  subtitle = 'Clinic volume metrics, lead acquisition sources, and workload analytics.',
  renderExtra,
}: StaffReportsPageProps = {}) {
  useDocumentMeta(
    'Clinic Performance Reports',
    'Intake conversion rates, lead source channels, and OPD queue throughput analytics.'
  );

  const todayKolkata = getTodayKolkataString();

  // Helper to compute date offset in Kolkata timezone
  const getOffsetDate = (daysAgo: number) => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    return getTodayKolkataString(d);
  };

  // Date range state (default: last 30 days)
  const [fromDate, setFromDate] = useState<string>(getOffsetDate(30));
  const [toDate, setToDate] = useState<string>(todayKolkata);
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [activePreset, setActivePreset] = useState<number | null>(30);

  // Validate date range: from <= to and max 366 days
  const handleRangeChange = (newFrom: string, newTo: string) => {
    setActivePreset(null);
    setFromDate(newFrom);
    setToDate(newTo);

    if (!newFrom || !newTo) {
      setRangeError('Both start date and end date are required.');
      return;
    }

    const fromTime = new Date(newFrom).getTime();
    const toTime = new Date(newTo).getTime();

    if (fromTime > toTime) {
      setRangeError('From date cannot be after To date.');
      return;
    }

    const diffDays = Math.round((toTime - fromTime) / (1000 * 60 * 60 * 24));
    if (diffDays > 366) {
      setRangeError('Selected date range cannot exceed 366 days.');
      return;
    }

    setRangeError(null);
  };

  // Quick Range Presets
  const handleQuickPreset = (days: number) => {
    const newFrom = getOffsetDate(days);
    setRangeError(null);
    setFromDate(newFrom);
    setToDate(todayKolkata);
    setActivePreset(days);
  };

  // 1. Fetch Summary Metrics
  const {
    data: summaryData,
    isLoading: isSummaryLoading,
    isError: isSummaryError,
    refetch: refetchSummary,
  } = useQuery({
    queryKey: ['reports-summary', fromDate, toDate],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<ReportsSummaryData>>(
        `/reports/summary?from=${fromDate}&to=${toDate}`
      );
      return res.data.data;
    },
    enabled: !rangeError && Boolean(fromDate && toDate),
  });

  // 2. Fetch Leads by Source
  const {
    data: sourceData,
    isLoading: isSourceLoading,
    isError: isSourceError,
    refetch: refetchSource,
  } = useQuery({
    queryKey: ['reports-leads-by-source', fromDate, toDate],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<LeadsBySourceData>>(
        `/reports/leads-by-source?from=${fromDate}&to=${toDate}`
      );
      return res.data.data;
    },
    enabled: !rangeError && Boolean(fromDate && toDate),
  });

  // 3. Fetch Conversion Funnel
  const {
    data: funnelData,
    isLoading: isFunnelLoading,
    isError: isFunnelError,
    refetch: refetchFunnel,
  } = useQuery({
    queryKey: ['reports-funnel', fromDate, toDate],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<FunnelStageData>>(
        `/reports/funnel?from=${fromDate}&to=${toDate}`
      );
      return res.data.data;
    },
    enabled: !rangeError && Boolean(fromDate && toDate),
  });

  const isAnyLoading = isSummaryLoading || isSourceLoading || isFunnelLoading;
  const isAnyError = isSummaryError || isSourceError || isFunnelError;

  const handleRetryAll = () => {
    if (isSummaryError) refetchSummary();
    if (isSourceError) refetchSource();
    if (isFunnelError) refetchFunnel();
  };

  const cur = summaryData?.current;
  const prev = summaryData?.previous;
  const change = summaryData?.change;

  // Safe calculated delta for converted leads
  const convertedLeadsChange =
    change?.convertedLeads ??
    ((cur?.convertedLeads ?? 0) - (prev?.convertedLeads ?? 0));

  // Defensive array extraction
  const sourcesList = sourceData?.sources || [];
  const totalSourceCount =
    sourceData?.total ?? sourcesList.reduce((acc, s) => acc + (s.count || 0), 0);

  const stagesList = funnelData?.stages || funnelData?.funnel || [];
  const totalFunnelCount =
    funnelData?.total ?? stagesList.reduce((acc, s) => acc + (s.count || 0), 0);

  // Check if current range has zero activity
  const isRangeEmpty =
    !isAnyLoading &&
    !isAnyError &&
    (cur?.totalLeads ?? 0) === 0 &&
    (cur?.totalAppointments ?? 0) === 0;

  return (
    <div className="flex flex-col gap-6 pb-12">
      <PageHeader title={title} subtitle={subtitle} />

      {/* Date Range Selection Bar */}
      <Card padding="md" className="bg-white/90 backdrop-blur-sm border border-teal-100/80 rounded-2xl shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        {/* Quick Range Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-on-surface-variant uppercase tracking-wider mr-1">
            Period:
          </span>
          <div className="flex items-center p-1 bg-teal-50/70 border border-teal-100/80 rounded-full gap-1">
            <button
              type="button"
              onClick={() => handleQuickPreset(7)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                activePreset === 7
                  ? 'bg-primary text-white font-bold shadow-xs'
                  : 'text-on-surface-variant hover:text-primary hover:bg-white/80'
              }`}
            >
              Last 7 Days
            </button>
            <button
              type="button"
              onClick={() => handleQuickPreset(30)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                activePreset === 30
                  ? 'bg-primary text-white font-bold shadow-xs'
                  : 'text-on-surface-variant hover:text-primary hover:bg-white/80'
              }`}
            >
              Last 30 Days
            </button>
            <button
              type="button"
              onClick={() => handleQuickPreset(90)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                activePreset === 90
                  ? 'bg-primary text-white font-bold shadow-xs'
                  : 'text-on-surface-variant hover:text-primary hover:bg-white/80'
              }`}
            >
              Last 90 Days
            </button>
          </div>
        </div>

        {/* Custom Date Pickers */}
        <div className="flex items-center gap-2">
          <input
            type="date"
            aria-label="Start date"
            value={fromDate}
            onChange={(e) => handleRangeChange(e.target.value, toDate)}
            className="text-xs font-bold text-on-surface bg-teal-50/60 border border-teal-100 rounded-full px-3.5 py-1.5 focus:outline-none cursor-pointer"
          />
          <span className="text-xs text-on-surface-variant">to</span>
          <input
            type="date"
            aria-label="End date"
            value={toDate}
            onChange={(e) => handleRangeChange(fromDate, e.target.value)}
            className="text-xs font-bold text-on-surface bg-teal-50/60 border border-teal-100 rounded-full px-3.5 py-1.5 focus:outline-none cursor-pointer"
          />
        </div>
      </Card>

      {/* Date Validation Alert */}
      {rangeError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-error-container/20 border border-error/30 text-error text-xs flex items-center gap-2"
        >
          <span className="material-symbols-outlined text-base">error</span>
          <span>{rangeError}</span>
        </div>
      )}

      {/* API Error State */}
      {isAnyError && !rangeError && (
        <Card padding="lg" className="border-error/20 bg-error-container/10">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-error-container text-error flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-xl">cloud_off</span>
              </div>
              <div>
                <h3 className="font-headline text-sm font-bold text-on-surface">
                  Unable to load reports telemetry
                </h3>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  Failed to fetch clinic performance metrics. Please verify your connection or retry.
                </p>
              </div>
            </div>
            <Button variant="primary" size="sm" onClick={handleRetryAll}>
              <span className="material-symbols-outlined text-sm">refresh</span>
              Try Again
            </Button>
          </div>
        </Card>
      )}

      {/* Empty State for Period with Zero Activity */}
      {isRangeEmpty && (
        <EmptyState
          icon="query_stats"
          title="No clinic activity recorded for this period"
          description="There were no leads, consultations, or queue movements recorded within the selected date range. Try choosing a broader period."
        />
      )}

      {/* 5 Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {isSummaryLoading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <Card key={i} padding="md" className="flex flex-col gap-2">
              <Skeleton variant="text" width="60%" height="16px" />
              <Skeleton variant="text" width="40%" height="32px" />
              <Skeleton variant="text" width="50%" height="12px" />
            </Card>
          ))
        ) : (
          <>
            <StatCard
              title="Total Leads"
              value={cur?.totalLeads ?? 0}
              change={
                change
                  ? {
                      value: change.totalLeads,
                      trend: change.totalLeads >= 0 ? 'up' : 'down',
                      label: 'vs prior period',
                      isPercentage: false,
                    }
                  : undefined
              }
              icon="group_add"
            />
            <StatCard
              title="Converted Leads"
              value={cur?.convertedLeads ?? 0}
              change={
                change || prev
                  ? {
                      value: convertedLeadsChange,
                      trend: convertedLeadsChange >= 0 ? 'up' : 'down',
                      label: 'vs prior period',
                      isPercentage: false,
                    }
                  : undefined
              }
              icon="how_to_reg"
            />
            <StatCard
              title="Conversion Rate"
              value={`${cur?.conversionRate ?? 0}%`}
              change={
                change
                  ? {
                      value: change.conversionRate,
                      trend: change.conversionRate >= 0 ? 'up' : 'down',
                      label: 'pts vs prior',
                      isPercentage: true,
                    }
                  : undefined
              }
              icon="percent"
            />
            <StatCard
              title="Total Appointments"
              value={cur?.totalAppointments ?? 0}
              change={
                change
                  ? {
                      value: change.totalAppointments,
                      trend: change.totalAppointments >= 0 ? 'up' : 'down',
                      label: 'vs prior period',
                      isPercentage: false,
                    }
                  : undefined
              }
              icon="calendar_month"
            />
            <StatCard
              title="No-Show Rate"
              value={`${cur?.noShowRate ?? 0}%`}
              change={
                change
                  ? {
                      value: change.noShowRate,
                      trend: change.noShowRate <= 0 ? 'up' : 'down',
                      label: 'pts vs prior',
                      isPercentage: true,
                    }
                  : undefined
              }
              icon="person_cancel"
            />
          </>
        )}
      </div>

      {/* Visual Analytics Grid: Leads by Source & Funnel Stages */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (6 cols): Leads by Source */}
        <div className="lg:col-span-6 flex flex-col gap-4">
          <Card padding="md" className="flex flex-col gap-4 bg-white/90 backdrop-blur-sm border border-teal-100/80 rounded-2xl shadow-sm">
            <div className="flex items-center justify-between pb-2 border-b border-teal-100">
              <h2 className="font-headline text-sm font-bold text-on-surface">
                Leads by Source Channel
              </h2>
              <span className="text-xs text-on-surface-variant font-mono">
                {isSourceLoading ? '...' : `${totalSourceCount} Total`}
              </span>
            </div>

            {isSourceLoading ? (
              <div className="flex flex-col gap-3 py-4">
                <Skeleton variant="rectangular" height="24px" className="rounded-lg" />
                <Skeleton variant="rectangular" height="24px" className="rounded-lg" />
                <Skeleton variant="rectangular" height="24px" className="rounded-lg" />
              </div>
            ) : isSourceError ? (
              <p className="text-xs text-error py-6 text-center">
                Failed to load lead channel telemetry.
              </p>
            ) : sourcesList.length === 0 ? (
              <p className="text-xs text-on-surface-variant py-8 text-center italic">
                No lead intake data recorded in this period.
              </p>
            ) : (
              <div className="flex flex-col gap-3.5">
                {sourcesList.map((s) => (
                  <div key={s.source} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-on-surface">
                        {formatLeadSource(s.source)}
                      </span>
                      <span className="text-on-surface-variant font-mono">
                        {s.count} ({s.percentage}%)
                      </span>
                    </div>
                    {/* Accessible CSS Bar Chart */}
                    <div
                      role="progressbar"
                      aria-valuenow={s.percentage}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${formatLeadSource(s.source)} lead percentage`}
                      className="w-full h-3 bg-teal-50 rounded-full overflow-hidden border border-teal-100"
                    >
                      <div
                        className="h-full bg-gradient-to-r from-secondary to-primary rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(100, Math.max(0, s.percentage))}%` }}
                      />
                    </div>
                  </div>
                ))}

                {/* Accessible Text Table Alternative */}
                <details className="mt-2 text-xs text-on-surface-variant">
                  <summary className="cursor-pointer font-bold text-secondary hover:underline">
                    View raw data table
                  </summary>
                  <table className="w-full mt-2 text-left border border-teal-100 rounded-lg">
                    <thead className="bg-teal-50/60">
                      <tr>
                        <th className="p-2">Channel</th>
                        <th className="p-2">Count</th>
                        <th className="p-2">Share</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-teal-50">
                      {sourcesList.map((s) => (
                        <tr key={s.source}>
                          <td className="p-2">{formatLeadSource(s.source)}</td>
                          <td className="p-2 font-mono">{s.count}</td>
                          <td className="p-2 font-mono">{s.percentage}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </details>
              </div>
            )}
          </Card>
        </div>

        {/* Right Column (6 cols): Pipeline Funnel */}
        <div className="lg:col-span-6 flex flex-col gap-4">
          <Card padding="md" className="flex flex-col gap-4 bg-white/90 backdrop-blur-sm border border-teal-100/80 rounded-2xl shadow-sm">
            <div className="flex items-center justify-between pb-2 border-b border-teal-100">
              <h2 className="font-headline text-sm font-bold text-on-surface">
                Conversion Pipeline Funnel
              </h2>
              <span className="text-xs text-on-surface-variant font-mono">
                {isFunnelLoading ? '...' : `${totalFunnelCount} Leads`}
              </span>
            </div>

            {isFunnelLoading ? (
              <div className="flex flex-col gap-3 py-4">
                <Skeleton variant="rectangular" height="24px" className="rounded-lg" />
                <Skeleton variant="rectangular" height="24px" className="rounded-lg" />
                <Skeleton variant="rectangular" height="24px" className="rounded-lg" />
              </div>
            ) : isFunnelError ? (
              <p className="text-xs text-error py-6 text-center">
                Failed to load conversion funnel data.
              </p>
            ) : stagesList.length === 0 ? (
              <p className="text-xs text-on-surface-variant py-8 text-center italic">
                No funnel progression events recorded in this period.
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {stagesList.map((stage, idx) => {
                  const stageRate =
                    typeof stage.conversionRate === 'number'
                      ? stage.conversionRate
                      : totalFunnelCount > 0
                      ? Number(((stage.count / totalFunnelCount) * 100).toFixed(1))
                      : 0;

                  return (
                    <div key={stage.stage} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-on-surface">
                          {idx + 1}. {formatLeadStage(stage.stage)}
                        </span>
                        <span className="text-on-surface-variant font-mono">
                          {stage.count} leads ({stageRate}%)
                        </span>
                      </div>

                      {/* Step Visual Bar */}
                      <div
                        role="progressbar"
                        aria-valuenow={stageRate}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${formatLeadStage(stage.stage)} conversion rate`}
                        className="w-full h-3 bg-teal-50 rounded-full overflow-hidden border border-teal-100"
                      >
                        <div
                          className="h-full bg-gradient-to-r from-emerald-400 to-teal-700 rounded-full transition-all duration-500"
                          style={{ width: `${Math.min(100, Math.max(0, stageRate))}%` }}
                        />
                      </div>
                    </div>
                  );
                })}

                {/* Accessible Text Table Alternative */}
                <details className="mt-2 text-xs text-on-surface-variant">
                  <summary className="cursor-pointer font-bold text-secondary hover:underline">
                    View raw funnel table
                  </summary>
                  <table className="w-full mt-2 text-left border border-teal-100 rounded-lg">
                    <thead className="bg-teal-50/60">
                      <tr>
                        <th className="p-2">Stage</th>
                        <th className="p-2">Leads</th>
                        <th className="p-2">Share</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-teal-50">
                      {stagesList.map((f) => {
                        const stageRate =
                          typeof f.conversionRate === 'number'
                            ? f.conversionRate
                            : totalFunnelCount > 0
                            ? Number(((f.count / totalFunnelCount) * 100).toFixed(1))
                            : 0;
                        return (
                          <tr key={f.stage}>
                            <td className="p-2">{formatLeadStage(f.stage)}</td>
                            <td className="p-2 font-mono">{f.count}</td>
                            <td className="p-2 font-mono">{stageRate}%</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </details>
              </div>
            )}
          </Card>
        </div>
      </div>
      {renderExtra?.({ from: fromDate, to: toDate, isValid: !rangeError && Boolean(fromDate && toDate) })}
    </div>
  );
}
