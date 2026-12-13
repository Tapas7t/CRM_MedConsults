import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { formatKolkataDate } from '../../lib/date';
import { PageHeader } from '../../components/ui/PageHeader';
import { FilterBar } from '../../components/ui/FilterBar';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Card } from '../../components/ui/Card';
import { Avatar } from '../../components/ui/Avatar';
import { Modal } from '../../components/ui/Modal';
import { FormField } from '../../components/ui/FormField';
import { Checkbox } from '../../components/ui/Checkbox';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { Pagination } from '../../components/ui/Pagination';
import { StatusChip } from '../../components/ui/StatusChip';
import { RowActions } from '../../components/ui/RowActions';
import { Icon } from '../../components/ui/Icon';
import { formatPatientStatus, formatGender } from '../../lib/labels';
import type { Patient, ApiSuccessResponse } from '../../types';

export function StaffPatientsPage() {
  useDocumentMeta(
    'Patient Records Directory',
    'Search clinic patients, manage contact details, and open Patient 360 dossiers.'
  );

  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [newPatientOpen, setNewPatientOpen] = useState(false);

  // New Patient Form state
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | 'other'>('male');
  const [address, setAddress] = useState('');
  const [whatsappConsent, setWhatsappConsent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // 1. Fetch Patients Directory
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['patients', currentPage, search, statusFilter],
    queryFn: async () => {
      const params: Record<string, string | number> = { page: currentPage, limit: 15 };
      if (search.trim()) {
        params.q = search.trim();
        params.search = search.trim();
      }
      if (statusFilter) params.status = statusFilter;
      const res = await api.get<ApiSuccessResponse<{ patients: Patient[]; total: number; page: number; totalPages: number }>>(
        '/patients',
        { params }
      );
      return res.data.data;
    },
  });

  // 2. Create Patient Mutation
  const createPatientMutation = useMutation({
    mutationFn: async () => {
      setFormError(null);
      if (!name.trim()) throw new Error('Patient name is required.');
      if (!phone.trim() || phone.trim().length < 10) throw new Error('Valid 10-digit phone number is required.');

      const payload: Record<string, string> = {
        name: name.trim(),
        phone: phone.trim(),
        gender,
      };
      if (email.trim()) payload.email = email.trim();
      if (dob) payload.dob = dob;
      if (address.trim()) payload.address = address.trim();

      const res = await api.post<ApiSuccessResponse<{ patient: Patient }>>('/patients', payload);
      return res.data.data.patient;
    },
    onSuccess: (patient) => {
      queryClient.invalidateQueries({ queryKey: ['patients'] });
      setNewPatientOpen(false);
      navigate(`/staff/patients/${patient._id}`);
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setFormError(apiErr.message);
    },
  });

  return (
    <div className="flex flex-col gap-6 pb-12">
      <PageHeader
        title="Patients"
        subtitle="Clinic patient database, contact details, and visit dossiers."
        actions={
          <Button
            variant="primary"
            onClick={() => setNewPatientOpen(true)}
            leftIcon={<Icon name="person_add" size="sm" />}
          >
            New Patient
          </Button>
        }
      />

      {/* Search & Status Filters */}
      <FilterBar
        actions={
          <div className="w-full sm:w-44">
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="">All Statuses</option>
              <option value="active">Active Patients</option>
              <option value="inactive">Inactive</option>
            </Select>
          </div>
        }
      >
        <div className="flex-1 min-w-[220px]">
          <Input
            placeholder="Search by name, phone, email, or patient code..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            leftIcon={<Icon name="search" size="sm" className="text-secondary" />}
          />
        </div>
      </FilterBar>

      {/* Patients Table / Mobile Cards */}
      <Card padding="none" className="overflow-hidden bg-white/90 backdrop-blur-sm border border-teal-100/80 rounded-2xl shadow-sm">
        {isLoading ? (
          <div className="p-6 flex flex-col gap-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} variant="rectangular" height="48px" className="rounded-xl" />
            ))}
          </div>
        ) : isError ? (
          <div className="p-8 text-center flex flex-col items-center gap-2">
            <span className="material-symbols-outlined text-error text-3xl">error</span>
            <p className="text-xs text-on-surface-variant">Unable to load patient records.</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        ) : !data || data.patients.length === 0 ? (
          <EmptyState
            icon="group"
            title="No patients found"
            description="Use the button above to register a new clinic patient record."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-teal-50/50 border-b border-teal-100 text-on-surface-variant uppercase tracking-wider font-semibold">
                <tr>
                  <th className="py-2.5 px-4">Patient</th>
                  <th className="py-2.5 px-4">Patient Code</th>
                  <th className="py-2.5 px-4">Phone</th>
                  <th className="py-2.5 px-4">Gender</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Registered</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-teal-50">
                {data.patients.map((p) => (
                  <tr
                    key={p._id}
                    onClick={() => navigate(`/staff/patients/${p._id}`)}
                    className="h-14 hover:bg-teal-50/40 transition-colors cursor-pointer"
                  >
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={p.name} size="sm" />
                        <div>
                          <p className="font-bold text-on-surface">{p.name}</p>
                          {p.email && <p className="text-[11px] text-on-surface-variant">{p.email}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-4 font-mono font-bold text-primary">
                      {p.patientCode}
                    </td>
                    <td className="py-2.5 px-4 text-on-surface-variant">{p.phone}</td>
                    <td className="py-2.5 px-4 text-on-surface-variant">{formatGender(p.gender)}</td>
                    <td className="py-2.5 px-4">
                      <StatusChip
                        label={formatPatientStatus(p.status)}
                        variant={p.status === 'active' ? 'success' : 'neutral'}
                        size="sm"
                      />
                    </td>
                    <td className="py-2.5 px-4 text-on-surface-variant">
                      {formatKolkataDate(p.createdAt, { day: 'numeric', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="py-2.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <RowActions
                        primaryAction={{
                          label: 'Patient 360',
                          onClick: () => navigate(`/staff/patients/${p._id}`),
                          variant: 'ghost',
                          icon: 'arrow_forward',
                        }}
                        moreAriaLabel={`Actions for patient ${p.name}`}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Pagination */}
      {data && data.totalPages > 1 && (
        <div className="flex justify-center pt-2">
          <Pagination
            currentPage={data.page}
            totalPages={data.totalPages}
            onPageChange={(page) => setCurrentPage(page)}
          />
        </div>
      )}

      {/* New Patient Registration Modal */}
      <Modal
        isOpen={newPatientOpen}
        onClose={() => setNewPatientOpen(false)}
        title="Register New Patient"
        description="Create clinic profile, contact details, and assign unique patient code."
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createPatientMutation.mutate();
          }}
          className="flex flex-col gap-4 py-2"
        >
          {formError && (
            <div className="p-3 rounded-xl bg-error-container/20 border border-error/30 text-error text-xs flex items-center gap-2">
              <span className="material-symbols-outlined text-base">error</span>
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <FormField label="Full Name" htmlFor="new-p-name" required>
              <Input
                id="new-p-name"
                placeholder="e.g. Ananya Deshmukh"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </FormField>

            <FormField label="Phone Number (10 Digits)" htmlFor="new-p-phone" required>
              <Input
                id="new-p-phone"
                placeholder="9820123456"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={15}
                required
              />
            </FormField>

            <FormField label="Email Address" htmlFor="new-p-email">
              <Input
                id="new-p-email"
                type="email"
                placeholder="ananya.deshmukh@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </FormField>

            <FormField label="Date of Birth" htmlFor="new-p-dob">
              <Input
                id="new-p-dob"
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <FormField label="Gender" htmlFor="new-p-gender">
              <Select
                id="new-p-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as 'male' | 'female' | 'other')}
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </Select>
            </FormField>

            <FormField label="Residential Area / Address" htmlFor="new-p-address">
              <Input
                id="new-p-address"
                placeholder="e.g. Bandra West, Mumbai"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </FormField>
          </div>

          {/* WhatsApp Consent Checkbox (Records Consent Only) */}
          <div className="p-3 rounded-xl bg-teal-50/50 border border-teal-100 flex flex-col gap-1">
            <Checkbox
              id="new-patient-whatsapp-consent"
              checked={whatsappConsent}
              onChange={(e) => setWhatsappConsent(e.target.checked)}
              label="Patient agreed to WhatsApp updates"
            />
            <p className="text-[11px] text-on-surface-variant pl-6 leading-relaxed">
              Consent is recorded for clinic records. No automated WhatsApp messages are sent.
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-teal-100/60">
            <Button type="button" variant="ghost" onClick={() => setNewPatientOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={createPatientMutation.isPending}
              disabled={!name.trim() || !phone.trim()}
            >
              Save Patient
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
