import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { formatKolkataDate } from '../../lib/date';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Skeleton } from '../../components/ui/Skeleton';
import { Avatar } from '../../components/ui/Avatar';
import { Icon } from '../../components/ui/Icon';
import type { PatientRecord, ApiSuccessResponse } from '../../types';

export function DoctorPatientDetailPage() {
  const { id } = useParams<{ id: string }>();

  useDocumentMeta(
    'Patient Details',
    'Review patient demographic information and consultation records.'
  );

  const {
    data: patient,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ['doctor-patient-detail', id],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ patient: PatientRecord }>>(`/patients/${id}`);
      return res.data.data.patient;
    },
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6 pb-12">
        <PageHeader
          title="Patient Details"
          breadcrumbs={[
            { label: 'Doctor', href: '/doctor' },
            { label: 'Patients', href: '/doctor/patients' },
            { label: 'Patient Record' },
          ]}
        />
        <Card className="p-6 space-y-4">
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-40 w-full rounded-2xl" />
        </Card>
      </div>
    );
  }

  // If 404 or unauthorized access to another doctor's patient: render friendly clinical not found page!
  if (isError || !patient) {
    return (
      <div
        data-testid="patient-not-found"
        className="min-h-[60vh] flex items-center justify-center p-4 sm:p-6"
      >
        <Card className="max-w-lg w-full p-8 text-center flex flex-col items-center gap-4 border border-teal-100 shadow-md">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200">
            <Icon name="person_off" size="xl" />
          </div>

          <div className="flex flex-col gap-1.5">
            <h1 className="text-xl font-bold font-headline text-[#0F292B]">
              Patient Record Not Found
            </h1>
            <p className="text-sm text-[#4A6062] leading-relaxed">
              This patient is not assigned to your consultation care or does not exist in the clinic registry. Under patient privacy guidelines, clinicians may only access medical records for patients under their direct treatment.
            </p>
          </div>

          <div className="pt-3">
            <Link to="/doctor/patients">
              <Button variant="primary">
                <Icon name="arrow_back" size="sm" />
                <span>Return to Assigned Patients</span>
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 pb-12">
      <PageHeader
        title={patient.name}
        subtitle={`Patient Code: ${patient.patientCode} • Registered ${formatKolkataDate(patient.createdAt)}`}
        breadcrumbs={[
          { label: 'Doctor', href: '/doctor' },
          { label: 'Patients', href: '/doctor/patients' },
          { label: patient.name },
        ]}
        actions={
          <Link to="/doctor/patients">
            <Button variant="outline" size="sm">
              <Icon name="arrow_back" size="sm" />
              <span>Back to Patients</span>
            </Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="p-6 md:col-span-1 flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <Avatar name={patient.name} size="lg" />
            <div className="flex flex-col min-w-0">
              <h2 className="text-base font-bold text-[#0F292B] truncate">{patient.name}</h2>
              <span className="font-mono text-xs font-semibold text-teal-800">
                {patient.patientCode}
              </span>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-col gap-3 text-xs">
            <div>
              <span className="text-[#4A6062] block">Phone</span>
              <span className="font-medium text-[#0F292B]">{patient.phone}</span>
            </div>
            {patient.email && (
              <div>
                <span className="text-[#4A6062] block">Email</span>
                <span className="font-medium text-[#0F292B]">{patient.email}</span>
              </div>
            )}
            {patient.gender && (
              <div>
                <span className="text-[#4A6062] block">Gender</span>
                <span className="font-medium text-[#0F292B] capitalize">{patient.gender}</span>
              </div>
            )}
          </div>
        </Card>

        <Card className="p-6 md:col-span-2 flex flex-col gap-4">
          <h3 className="text-sm font-bold font-headline text-[#0F292B] uppercase tracking-wider">
            Clinical Summary
          </h3>
          <p className="text-xs text-[#4A6062] leading-relaxed">
            This patient is registered under your care. You can schedule follow-up tasks, view scheduled appointments in your calendar, or record clinical consultation notes during active visits.
          </p>

          <div className="flex items-center gap-3 pt-3">
            <Link to="/doctor/tasks">
              <Button variant="outline" size="sm">
                <Icon name="task_alt" size="sm" />
                <span>Create Follow-up Task</span>
              </Button>
            </Link>
            <Link to="/doctor/calendar">
              <Button variant="ghost" size="sm" className="text-teal-700">
                <Icon name="calendar_month" size="sm" />
                <span>View in Calendar</span>
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
