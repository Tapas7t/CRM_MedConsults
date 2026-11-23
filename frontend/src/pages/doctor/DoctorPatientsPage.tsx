import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { formatKolkataDate } from '../../lib/date';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { Avatar } from '../../components/ui/Avatar';
import { Icon } from '../../components/ui/Icon';
import type { PatientRecord, ApiSuccessResponse } from '../../types';

export function DoctorPatientsPage() {
  useDocumentMeta(
    'Assigned Patients Directory',
    'Review patients who have consulted or hold active appointments under your clinical care.'
  );

  const [searchQuery, setSearchQuery] = useState('');

  const {
    data: patients = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['doctor-me-patients', searchQuery],
    queryFn: async () => {
      const url = searchQuery.trim()
        ? `/doctors/me/patients?q=${encodeURIComponent(searchQuery.trim())}`
        : '/doctors/me/patients';
      const res = await api.get<ApiSuccessResponse<{ patients: PatientRecord[] }>>(url);
      return res.data.data.patients || [];
    },
  });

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

      {/* Search Toolbar */}
      <div className="p-4 rounded-2xl bg-white border border-teal-100/70 shadow-xs flex items-center gap-3">
        <div className="w-full sm:w-96">
          <Input
            placeholder="Search patients by name, code, or phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Directory Content */}
      {isLoading ? (
        <Card className="p-6 space-y-4">
          <Skeleton className="h-16 w-full rounded-2xl" />
          <Skeleton className="h-16 w-full rounded-2xl" />
          <Skeleton className="h-16 w-full rounded-2xl" />
        </Card>
      ) : isError ? (
        <Card className="p-6 text-center text-rose-700 bg-rose-50 border border-rose-200">
          <p className="text-sm font-semibold">Failed to load patients directory.</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-3 text-xs underline font-bold"
          >
            Retry
          </button>
        </Card>
      ) : patients.length === 0 ? (
        <EmptyState
          title={searchQuery ? 'No matching patients found' : 'No patients assigned yet'}
          description={
            searchQuery
              ? 'Try modifying your search term.'
              : 'Patients who book or check in for appointments with you will appear here.'
          }
          icon="group"
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {patients.map((patient) => (
            <Card
              key={patient._id}
              className="p-5 flex flex-col justify-between gap-4 border border-teal-100 hover:border-teal-300 transition-all shadow-xs hover:shadow-sm"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <Avatar name={patient.name} size="md" />
                <div className="flex flex-col min-w-0">
                  <span className="font-bold text-sm text-[#0F292B] truncate">
                    {patient.name}
                  </span>
                  <span className="text-[11px] font-mono font-semibold text-teal-800">
                    {patient.patientCode}
                  </span>
                  <span className="text-xs text-[#4A6062] mt-0.5 truncate">
                    {patient.phone}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-[#4A6062]">
                  Registered: {formatKolkataDate(patient.createdAt)}
                </span>
                <Link
                  to={`/doctor/patients/${patient._id}`}
                  className="font-semibold text-teal-700 hover:text-[#0D3B3E] flex items-center gap-1"
                >
                  <span>Details</span>
                  <Icon name="arrow_forward" size="xs" />
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
