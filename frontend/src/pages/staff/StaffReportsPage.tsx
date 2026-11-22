import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { getTodayKolkataString } from '../../lib/date';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Card } from '../../components/ui/Card';
import { Skeleton } from '../../components/ui/Skeleton';
import type {
  ReportsSummaryData,
  LeadsBySourceData,
  FunnelStageData,
  ApiSuccessResponse,
} from '../../types';

export function StaffReportsPage() {
  useDocumentMeta(
    'Clinic Performance Reports',
    'Intake conversion rates, lead source channels, and OPD queue throughput analytics.'
  );

  const todayKolkata = getTodayKolkataString();

  // Helper to compute date offset
  const getOffsetDate = (daysAgo: number) => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    return getTodayKolkataString(d);
  };

  // Date range state (default: last 30 days)
  const [fromDate, setFromDate] = useState<string>(getOffsetDate(30));
  const [toDate, setToDate] = useState<string>(todayKolkata);
  const [rangeError, setRangeError] = useState<string | null>(null);

  // Validate date range: from <= to and max 366 days
  const handleRangeChange = (newFrom: string, newTo: string) => {
    setRangeError(null);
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

    setFromDate(newFrom);
    setToDate(newTo);
  };

  // Quick Range Presets
  const handleQuickPreset = (days: number) => {
    const newFrom = getOffsetDate(days);
    handleRangeChange(newFrom, todayKolkata);
  };

  // 1. Fetch Summary Metrics
  const {
    data: summaryData,
    isLoading: isSummaryLoading,
  } = useQuery({
    queryKey: ['reports-summary', fromDate, toDate],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<ReportsSummaryData>>(
        `/reports/summary?from=${fromDate}&to=${toDate}`
      );
      return res.data.data;
    },
    enabled: !rangeError,
  });

  // 2. Fetch Leads by Source
  const { data: sourceData, isLoading: isSourceLoading } = useQuery({
    queryKey: ['reports-leads-by-source', fromDate, toDate],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<LeadsBySourceData>>(
        `/reports/leads-by-source?from=${fromDate}&to=${toDate}`
      );
      return res.data.data;
    },
    enabled: !rangeError,
  });

  // 3. Fetch Conversion Funnel
  const { data: funnelData, isLoading: isFunnelLoading } = useQuery({
    queryKey: ['reports-funnel', fromDate, toDate],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<FunnelStageData>>(
        `/reports/funnel?from=${fromDate}&to=${toDate}`
      );
      return res.data.data;
    },
    enabled: !rangeError,
  });

  const cur = summaryData?.current;
  const change = summaryData?.change;

  return (
    <div className="flex flex-col gap-6 pb-12">
      <PageHeader
        title="Reception & Intake Reports"
        subtitle="Clinic performance telemetry, lead conversions, and patient intake distribution."
      />

      {/* Date Range Selection Bar */}
      <Card padding="md" className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        {/* Quick Range Buttons */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-[#4A6062] uppercase tracking-wider mr-1">
            Period:
          </span>
          <button
            type="button"
            onClick={() => handleQuickPreset(7)}
            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-teal-50 hover:bg-teal-100/70 text-[#0D3B3E] transition-colors"
          >
            Last 7 Days
          </button>
          <button
            type="button"
            onClick={() => handleQuickPreset(30)}
            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-teal-50 hover:bg-teal-100/70 text-[#0D3B3E] transition-colors"
          >
            Last 30 Days
          </button>
          <button
            type="button"
            onClick={() => handleQuickPreset(90)}
            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-teal-50 hover:bg-teal-100/70 text-[#0D3B3E] transition-colors"
          >
            Last 90 Days
          </button>
        </div>

        {/* Custom Date Pickers */}
        <div className="flex items-center gap-2">
          <input
            type="date"
            aria-label="Start date"
            value={fromDate}
            onChange={(e) => handleRangeChange(e.target.value, toDate)}
            className="text-xs font-bold text-[#0F292B] bg-teal-50/50 border border-teal-100 rounded-xl px-3 py-1.5 focus:outline-none cursor-pointer"
          />
          <span className="text-xs text-[#4A6062]">to</span>
          <input
            type="date"
            aria-label="End date"
            value={toDate}
            onChange={(e) => handleRangeChange(fromDate, e.target.value)}
            className="text-xs font-bold text-[#0F292B] bg-teal-50/50 border border-teal-100 rounded-xl px-3 py-1.5 focus:outline-none cursor-pointer"
          />
        </div>
      </Card>

      {rangeError && (
        <div className="p-3.5 rounded-xl bg-error-container/20 border border-error/30 text-error text-xs flex items-center gap-2">
          <span className="material-symbols-outlined text-base">error</span>
          <span>{rangeError}</span>
        </div>
      )}

      {/* 5 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Total Leads"
          value={isSummaryLoading ? '...' : cur?.totalLeads ?? 0}
          change={
            change
              ? {
                  value: change.totalLeads,
                  trend: change.totalLeads >= 0 ? 'up' : 'down',
                  label: 'vs prior period',
                }
              : undefined
          }
          icon="group_add"
        />
        <StatCard
          title="Converted Leads"
          value={isSummaryLoading ? '...' : cur?.convertedLeads ?? 0}
          change={
            change
              ? {
                  value: change.convertedLeads,
                  trend: change.convertedLeads >= 0 ? 'up' : 'down',
                  label: 'vs prior period',
                }
              : undefined
          }
          icon="how_to_reg"
        />
        <StatCard
          title="Conversion Rate"
          value={isSummaryLoading ? '...' : `${cur?.conversionRate ?? 0}%`}
          change={
            change
              ? {
                  value: change.conversionRate,
                  trend: change.conversionRate >= 0 ? 'up' : 'down',
                  label: 'pts vs prior',
                }
              : undefined
          }
          icon="percent"
        />
        <StatCard
          title="Total Appointments"
          value={isSummaryLoading ? '...' : cur?.totalAppointments ?? 0}
          change={
            change
              ? {
                  value: change.totalAppointments,
                  trend: change.totalAppointments >= 0 ? 'up' : 'down',
                  label: 'vs prior period',
                }
              : undefined
          }
          icon="calendar_month"
        />
        <StatCard
          title="No-Show Rate"
          value={isSummaryLoading ? '...' : `${cur?.noShowRate ?? 0}%`}
          change={
            change
              ? {
                  value: change.noShowRate,
                  trend: change.noShowRate <= 0 ? 'up' : 'down',
                  label: 'pts vs prior',
                }
              : undefined
          }
          icon="person_cancel"
        />
      </div>

      {/* Visual Analytics Grid: Leads by Source & Funnel Stages */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (6 cols): Leads by Source */}
        <div className="lg:col-span-6 flex flex-col gap-4">
          <Card padding="md" className="flex flex-col gap-4">
            <div className="flex items-center justify-between pb-2 border-b border-teal-100">
              <h2 className="font-headline text-sm font-bold text-[#0F292B]">
                Leads by Source Channel
              </h2>
              <span className="text-xs text-[#4A6062]">
                {sourceData?.sources?.reduce((acc, s) => acc + s.count, 0) || 0} Total
              </span>
            </div>

            {isSourceLoading ? (
              <div className="flex flex-col gap-3 py-4">
                <Skeleton variant="rectangular" height="24px" className="rounded-lg" />
                <Skeleton variant="rectangular" height="24px" className="rounded-lg" />
                <Skeleton variant="rectangular" height="24px" className="rounded-lg" />
              </div>
            ) : !sourceData || sourceData.sources.length === 0 ? (
              <p className="text-xs text-[#4A6062] py-8 text-center italic">
                No lead intake data recorded in this period.
              </p>
            ) : (
              <div className="flex flex-col gap-3.5">
                {sourceData.sources.map((s) => (
                  <div key={s.source} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#0F292B] capitalize">{s.source.replace('_', ' ')}</span>
                      <span className="text-[#4A6062] font-mono">
                        {s.count} ({s.percentage}%)
                      </span>
                    </div>
                    {/* Accessible CSS Bar Chart */}
                    <div
                      role="progressbar"
                      aria-valuenow={s.percentage}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${s.source} lead percentage`}
                      className="w-full h-3 bg-teal-50 rounded-full overflow-hidden border border-teal-100"
                    >
                      <div
                        className="h-full bg-gradient-to-r from-[#3FA396] to-[#0D3B3E] rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(100, Math.max(0, s.percentage))}%` }}
                      />
                    </div>
                  </div>
                ))}

                {/* Accessible Text Table Alternative */}
                <details className="mt-2 text-xs text-[#4A6062]">
                  <summary className="cursor-pointer font-bold text-[#3FA396] hover:underline">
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
                      {sourceData.sources.map((s) => (
                        <tr key={s.source}>
                          <td className="p-2 capitalize">{s.source}</td>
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
          <Card padding="md" className="flex flex-col gap-4">
            <div className="flex items-center justify-between pb-2 border-b border-teal-100">
              <h2 className="font-headline text-sm font-bold text-[#0F292B]">
                Conversion Pipeline Funnel
              </h2>
              <span className="text-xs text-[#4A6062]">
                Stage Conversion Rates
              </span>
            </div>

            {isFunnelLoading ? (
              <div className="flex flex-col gap-3 py-4">
                <Skeleton variant="rectangular" height="24px" className="rounded-lg" />
                <Skeleton variant="rectangular" height="24px" className="rounded-lg" />
              </div>
            ) : !funnelData || funnelData.funnel.length === 0 ? (
              <p className="text-xs text-[#4A6062] py-8 text-center italic">
                No funnel progression events recorded in this period.
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {funnelData.funnel.map((stage, idx) => (
                  <div key={stage.stage} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#0F292B] capitalize">
                        {idx + 1}. {stage.stage.replace(/_/g, ' ')}
                      </span>
                      <span className="text-[#4A6062] font-mono">
                        {stage.count} leads ({stage.conversionRate}%)
                      </span>
                    </div>

                    {/* Step Visual Bar */}
                    <div
                      role="progressbar"
                      aria-valuenow={stage.conversionRate}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${stage.stage} conversion rate`}
                      className="w-full h-3 bg-teal-50 rounded-full overflow-hidden border border-teal-100"
                    >
                      <div
                        className="h-full bg-gradient-to-r from-emerald-400 to-teal-700 rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(100, Math.max(0, stage.conversionRate))}%` }}
                      />
                    </div>
                  </div>
                ))}

                {/* Accessible Text Table Alternative */}
                <details className="mt-2 text-xs text-[#4A6062]">
                  <summary className="cursor-pointer font-bold text-[#3FA396] hover:underline">
                    View raw funnel table
                  </summary>
                  <table className="w-full mt-2 text-left border border-teal-100 rounded-lg">
                    <thead className="bg-teal-50/60">
                      <tr>
                        <th className="p-2">Stage</th>
                        <th className="p-2">Leads</th>
                        <th className="p-2">Conversion</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-teal-50">
                      {funnelData.funnel.map((f) => (
                        <tr key={f.stage}>
                          <td className="p-2 capitalize">{f.stage.replace(/_/g, ' ')}</td>
                          <td className="p-2 font-mono">{f.count}</td>
                          <td className="p-2 font-mono">{f.conversionRate}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </details>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
