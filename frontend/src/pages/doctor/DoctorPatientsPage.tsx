import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { formatKolkataDate } from '../../lib/date';
import { formatGender } from '../../lib/labels';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { FilterBar } from '../../components/ui/FilterBar';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { Avatar } from '../../components/ui/Avatar';
import { Icon } from '../../components/ui/Icon';
import { Pagination } from '../../components/ui/Pagination';
import type { ApiSuccessResponse } from '../../types';

interface DoctorPatientItem {
  _id: string;
  name: string;
  phone: string;
  email?: string;
  gender?: string;
  dob?: string;
  patientCode: string;
  visitCount: number;
  lastVisitDate: string | null;
  nextAppointmentDate: string | null;
}

function getAgeFromDob(dob?: string | null): string {
  if (!dob) return '';
  const birthDate = new Date(dob);
  if (isNaN(birthDate.getTime())) return '';
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return `${age} yrs`;
}

export function DoctorPatientsPage() {
  useDocumentMeta(
    'Assigned Patients Directory',
    'Review patients who have consulted or hold active appointments under your clinical care.'
  );

  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const limit = 15;

  const {
    data,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['doctor-me-patients', search, page],
    queryFn: async () => {
      const params: Record<string, string | number> = { page, limit };
      if (search.trim()) params.q = search.trim();
      const res = await api.get<
        ApiSuccessResponse<{
          patients: DoctorPatientItem[];
          pagination: { total: number; page: number; limit: number; totalPages: number };
        }>
      >('/doctors/me/patients', { params });
      return res.data.data;
    },
  });

  const patients = data?.patients || [];
  const pagination = data?.pagination || { total: 0, page: 1, limit, totalPages: 1 };

  return (
    <div className="flex flex-col gap-6 pb-12">
      {/* Page Header */}
      <PageHeader
        title="Patients"
        subtitle="Patients who have consulted or hold appointments under your clinical care."
        breadcrumbs={[
          { label: 'Doctor', href: '/doctor' },
          { label: 'Patients' },
        ]}
      />

      {/* Search & Filter Bar */}
      <FilterBar
        actions={
          <div className="text-xs text-on-surface-variant font-semibold">
            {!isLoading && `${pagination.total} assigned patient${pagination.total === 1 ? '' : 's'}`}
          </div>
        }
      >
        <div className="w-full sm:w-96">
          <Input
            placeholder="Search by patient name, phone, code..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            leftIcon={<Icon name="search" size="sm" />}
            aria-label="Search patients"
          />
        </div>
      </FilterBar>

      {/* Patients Table & Mobile Card Layout */}
      <Card padding="none" className="overflow-hidden bg-white/90 backdrop-blur-sm border border-teal-100/80 rounded-2xl shadow-sm">
        {isLoading ? (
          <div className="p-6 flex flex-col gap-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        ) : isError ? (
          <div className="p-8 text-center flex flex-col items-center gap-2">
            <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <Icon name="error" size="md" />
            </div>
            <p className="text-xs text-on-surface-variant font-semibold">Unable to load patient records.</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        ) : patients.length === 0 ? (
          <EmptyState
            icon="group"
            title={search ? 'No matching patients found' : 'No patients assigned yet'}
            description={
              search
                ? 'Try modifying your search query to locate patient records.'
                : 'Patients who book or check in for appointments with you will appear here.'
            }
          />
        ) : (
          <>
            {/* Desktop Table View (>= 768px) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-teal-50/50 border-b border-teal-100 text-on-surface-variant uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="py-3 px-4">Patient</th>
                    <th className="py-3 px-4">Patient Code</th>
                    <th className="py-3 px-4">Gender &amp; Age</th>
                    <th className="py-3 px-4">Phone</th>
                    <th className="py-3 px-4 text-center">Visits</th>
                    <th className="py-3 px-4">Last Visit</th>
                    <th className="py-3 px-4">Next Appointment</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-teal-50">
                  {patients.map((p) => {
                    const ageStr = getAgeFromDob(p.dob);
                    return (
                      <tr
                        key={p._id}
                        onClick={() => navigate(`/doctor/patients/${p._id}`)}
                        className="h-14 hover:bg-teal-50/40 transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <Avatar name={p.name} size="sm" />
                            <div className="min-w-0">
                              <p className="font-bold text-on-surface truncate">{p.name}</p>
                              {p.email && <p className="text-[11px] text-on-surface-variant truncate">{p.email}</p>}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-primary">
                          {p.patientCode}
                        </td>
                        <td className="py-3 px-4 text-on-surface-variant">
                          <span>{formatGender(p.gender)}</span>
                          {ageStr && <span className="ml-1.5 text-[11px] text-on-surface-variant">({ageStr})</span>}
                        </td>
                        <td className="py-3 px-4 text-on-surface-variant">{p.phone}</td>
                        <td className="py-3 px-4 text-center font-semibold text-on-surface">
                          {p.visitCount}
                        </td>
                        <td className="py-3 px-4 text-on-surface-variant">
                          {p.lastVisitDate ? formatKolkataDate(p.lastVisitDate) : 'First consultation'}
                        </td>
                        <td className="py-3 px-4">
                          {p.nextAppointmentDate ? (
                            <span className="font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                              {formatKolkataDate(p.nextAppointmentDate)}
                            </span>
                          ) : (
                            <span className="text-on-surface-variant">None scheduled</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => navigate(`/doctor/patients/${p._id}`)}
                            title="Open patient consultation workspace"
                          >
                            <span>Workspace</span>
                            <Icon name="arrow_forward" size="sm" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List (< 768px) */}
            <div className="md:hidden divide-y divide-teal-50">
              {patients.map((p) => {
                const ageStr = getAgeFromDob(p.dob);
                return (
                  <div
                    key={p._id}
                    onClick={() => navigate(`/doctor/patients/${p._id}`)}
                    className="p-4 flex flex-col gap-3 hover:bg-teal-50/30 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar name={p.name} size="md" />
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-on-surface truncate">{p.name}</p>
                          <p className="text-xs font-mono font-bold text-primary">{p.patientCode}</p>
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/doctor/patients/${p._id}`);
                        }}
                      >
                        <Icon name="arrow_forward" size="sm" />
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-slate-100">
                      <div>
                        <span className="text-on-surface-variant block text-[11px]">Gender &amp; Age</span>
                        <span className="font-semibold text-on-surface">
                          {formatGender(p.gender)} {ageStr ? `(${ageStr})` : ''}
                        </span>
                      </div>
                      <div>
                        <span className="text-on-surface-variant block text-[11px]">Phone</span>
                        <span className="font-semibold text-on-surface">{p.phone}</span>
                      </div>
                      <div>
                        <span className="text-on-surface-variant block text-[11px]">Completed Visits</span>
                        <span className="font-semibold text-on-surface">{p.visitCount} visits</span>
                      </div>
                      <div>
                        <span className="text-on-surface-variant block text-[11px]">Next Appointment</span>
                        <span className="font-semibold text-on-surface">
                          {p.nextAppointmentDate ? formatKolkataDate(p.nextAppointmentDate) : 'None scheduled'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination Controls */}
            {pagination.totalPages > 1 && (
              <div className="p-4 border-t border-teal-100/70 flex items-center justify-between">
                <Pagination
                  currentPage={page}
                  totalPages={pagination.totalPages}
                  onPageChange={(newPage) => setPage(newPage)}
                />
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
