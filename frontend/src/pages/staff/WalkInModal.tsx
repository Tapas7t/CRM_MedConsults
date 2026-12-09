import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { FormField } from '../../components/ui/FormField';
import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import { QueuePass } from '../../components/QueuePass';
import { getTodayKolkataString, formatKolkataTime } from '../../lib/date';
import type { DoctorPublic, Patient, ApiSuccessResponse, Appointment, Slot, DoctorSlotsResponse } from '../../types';

export interface WalkInModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (appointment: Appointment) => void;
}

export function WalkInModal({ isOpen, onClose, onSuccess }: WalkInModalProps) {
  const queryClient = useQueryClient();

  // Mode: search existing patient or create new patient on the fly
  const [patientMode, setPatientMode] = useState<'existing' | 'new'>('new');
  const [searchPhone, setSearchPhone] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);

  // New patient fields
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | 'other'>('male');

  // Appointment fields
  const [doctorId, setDoctorId] = useState('');
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const todayKolkata = getTodayKolkataString();

  // Success state with pass details
  const [confirmedData, setConfirmedData] = useState<{
    tokenNumber: number;
    appointmentCode: string;
    doctorName: string;
    specialty: string;
    clinicRoom: string;
    patientName: string;
    slotTime?: string;
  } | null>(null);

  // Fetch approved doctors with online status
  const { data: doctors = [] } = useQuery({
    queryKey: ['doctors', 'approved'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ doctors: DoctorPublic[] }>>('/doctors');
      return res.data.data.doctors || [];
    },
    enabled: isOpen,
  });

  // Search existing patients by phone
  const { data: searchResults = [], isFetching: isSearching } = useQuery({
    queryKey: ['patients-search', searchPhone],
    queryFn: async () => {
      if (!searchPhone || searchPhone.trim().length < 4) return [];
      const res = await api.get<ApiSuccessResponse<{ patients: Patient[] }>>('/patients', {
        params: { search: searchPhone.trim(), limit: 5 },
      });
      return res.data.data.patients || [];
    },
    enabled: isOpen && patientMode === 'existing' && searchPhone.trim().length >= 4,
  });

  // Fetch available slots for today for selected doctor
  const { data: slotsData, isLoading: isSlotsLoading } = useQuery({
    queryKey: ['doctor-slots', doctorId, todayKolkata],
    queryFn: async () => {
      if (!doctorId) return null;
      const res = await api.get<ApiSuccessResponse<DoctorSlotsResponse>>(
        `/doctors/${doctorId}/slots?date=${todayKolkata}`
      );
      return res.data.data;
    },
    enabled: isOpen && !!doctorId,
  });

  const availableSlots: Slot[] = slotsData?.slots || [];

  // Reset form on open/close
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (!isOpen) {
      setPatientMode('new');
      setSearchPhone('');
      setSelectedPatient(null);
      setName('');
      setPhone('');
      setDob('');
      setGender('male');
      setDoctorId('');
      setSelectedSlot(null);
      setReason('');
      setFormError(null);
      setConfirmedData(null);
    }
  }
  if (isOpen && doctors.length > 0 && !doctorId) {
    setDoctorId(doctors[0]._id);
    setSelectedSlot(null);
  }

  // Walk-in creation mutation
  const walkInMutation = useMutation({
    mutationFn: async () => {
      setFormError(null);
      const payload: Record<string, string | undefined> = {
        doctorId,
        reason: reason.trim() || undefined,
      };

      if (selectedSlot) {
        payload.start = selectedSlot.start;
      }

      if (patientMode === 'existing' && selectedPatient) {
        payload.patientId = selectedPatient._id;
      } else {
        if (!name.trim()) throw new Error('Patient name is required.');
        if (!phone.trim() || phone.trim().length < 10) throw new Error('Valid 10-digit phone number is required.');
        payload.name = name.trim();
        payload.phone = phone.trim();
        if (dob) payload.dob = dob;
        if (gender) payload.gender = gender;
      }

      const res = await api.post<ApiSuccessResponse<{ appointment: Appointment }>>(
        '/appointments/walk-in',
        payload
      );
      return res.data.data.appointment;
    },
    onSuccess: (appointment) => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['appointments-today'] });
      queryClient.invalidateQueries({ queryKey: ['appointments-summary'] });
      queryClient.invalidateQueries({ queryKey: ['queue-today'] });
      queryClient.invalidateQueries({ queryKey: ['patients'] });
      queryClient.invalidateQueries({ queryKey: ['doctor-slots'] });

      const doc = doctors.find((d) => d._id === doctorId);
      const patientName =
        patientMode === 'existing' && selectedPatient ? selectedPatient.name : name.trim();

      setConfirmedData({
        tokenNumber: appointment.tokenNumber,
        appointmentCode: appointment.appointmentCode,
        doctorName: doc?.name || 'Treating Clinician',
        specialty: doc?.specialty || 'General OPD',
        clinicRoom: doc?.clinicRoom || 'Room 101',
        patientName,
        slotTime: selectedSlot ? formatKolkataTime(selectedSlot.start) : 'Immediate Queue',
      });

      if (onSuccess) {
        onSuccess(appointment);
      }
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setFormError(apiErr.message);
    },
  });

  const handlePrint = () => {
    window.print();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={confirmedData ? 'Walk-in Registered' : 'Quick Walk-in Registration'}
      description={
        confirmedData
          ? 'OPD token issued. Hand physical slip to patient.'
          : 'Issue immediate queue token for patient at reception desk. No booking fee.'
      }
      size="lg"
    >
      {confirmedData ? (
        <div className="flex flex-col gap-6 py-2">
          {/* Printable Slip Container */}
          <div className="print-slip p-6 rounded-2xl bg-teal-50/50 border border-teal-100 flex flex-col items-center text-center">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold uppercase tracking-wider mb-3">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              <span>Token Active</span>
            </div>

            <span className="text-xs uppercase tracking-widest text-on-surface-variant font-semibold">
              Daily OPD Token
            </span>
            <span className="text-5xl font-black font-headline text-on-surface my-2 tracking-tight">
              #{String(confirmedData.tokenNumber).padStart(2, '0')}
            </span>

            <p className="font-bold text-base text-on-surface">{confirmedData.patientName}</p>
            <p className="text-xs text-on-surface-variant mt-0.5">
              {confirmedData.doctorName} • {confirmedData.specialty} ({confirmedData.clinicRoom})
            </p>

            <div className="mt-4 pt-4 border-t border-teal-100/80 w-full flex items-center justify-around text-xs text-primary font-medium">
              <span>Appointment Code: <strong className="font-mono">{confirmedData.appointmentCode}</strong></span>
              <span>Time: <strong>{confirmedData.slotTime}</strong></span>
              <span>Payment: <strong>Pay at clinic</strong></span>
            </div>
          </div>

          {/* Queue Pass Visual Component */}
          <div className="flex justify-center no-print">
            <QueuePass
              variant="compact"
              token={confirmedData.tokenNumber}
              appointmentCode={confirmedData.appointmentCode}
              doctorName={confirmedData.doctorName}
              specialty={confirmedData.specialty}
              clinicRoom={confirmedData.clinicRoom}
              estimatedWait={confirmedData.slotTime || 'Queue position active'}
              status="Checked In"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-teal-100/60 no-print">
            <Button variant="outline" onClick={handlePrint} leftIcon={<span className="material-symbols-outlined text-[18px]">print</span>}>
              Print token slip
            </Button>
            <Button variant="primary" onClick={onClose}>
              Done
            </Button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            walkInMutation.mutate();
          }}
          className="flex flex-col gap-5 py-2"
        >
          {formError && (
            <div className="p-3.5 rounded-xl bg-error-container/20 border border-error/30 text-error text-xs flex items-center gap-2">
              <span className="material-symbols-outlined text-base">error</span>
              <span>{formError}</span>
            </div>
          )}

          {/* 1. Patient Selection Mode */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-on-surface uppercase tracking-wider">
              Patient Information
            </span>
            <div className="grid grid-cols-2 gap-2 p-1 bg-surface-container rounded-xl">
              <button
                type="button"
                onClick={() => setPatientMode('new')}
                className={`py-1.5 text-xs font-bold rounded-lg transition-all ${
                  patientMode === 'new'
                    ? 'bg-white text-primary shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                New Patient
              </button>
              <button
                type="button"
                onClick={() => setPatientMode('existing')}
                className={`py-1.5 text-xs font-bold rounded-lg transition-all ${
                  patientMode === 'existing'
                    ? 'bg-white text-primary shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Existing Patient Lookup
              </button>
            </div>
          </div>

          {patientMode === 'existing' ? (
            <div className="flex flex-col gap-3">
              <FormField label="Search by Phone or Patient Code" htmlFor="search-patient">
                <Input
                  id="search-patient"
                  placeholder="Enter 10-digit phone number or code..."
                  value={searchPhone}
                  onChange={(e) => {
                    setSearchPhone(e.target.value);
                    setSelectedPatient(null);
                  }}
                  leftIcon={<span className="material-symbols-outlined text-[18px]">search</span>}
                />
              </FormField>

              {isSearching && (
                <p className="text-xs text-on-surface-variant flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                  <span>Searching patient directory...</span>
                </p>
              )}

              {searchResults.length > 0 && !selectedPatient && (
                <div className="border border-teal-100 rounded-xl divide-y divide-teal-50 max-h-40 overflow-y-auto">
                  {searchResults.map((p) => (
                    <button
                      key={p._id}
                      type="button"
                      onClick={() => setSelectedPatient(p)}
                      className="w-full text-left p-2.5 hover:bg-teal-50/50 flex items-center justify-between transition-colors"
                    >
                      <div className="flex items-center gap-2.5">
                        <Avatar name={p.name} size="sm" />
                        <div>
                          <p className="text-xs font-bold text-on-surface">{p.name}</p>
                          <p className="text-[11px] text-on-surface-variant">{p.phone} • {p.patientCode}</p>
                        </div>
                      </div>
                      <Badge variant="teal" size="sm">Select</Badge>
                    </button>
                  ))}
                </div>
              )}

              {selectedPatient && (
                <div className="p-3 rounded-xl bg-teal-50/60 border border-teal-100 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Avatar name={selectedPatient.name} size="md" />
                    <div>
                      <p className="text-xs font-bold text-on-surface">{selectedPatient.name}</p>
                      <p className="text-[11px] text-on-surface-variant">
                        {selectedPatient.phone} • Code: {selectedPatient.patientCode}
                      </p>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setSelectedPatient(null)}>
                    Change
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <FormField label="Full Name" htmlFor="walkin-name" required>
                <Input
                  id="walkin-name"
                  placeholder="e.g. Priya Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </FormField>

              <FormField label="Phone Number (10 Digits)" htmlFor="walkin-phone" required>
                <Input
                  id="walkin-phone"
                  placeholder="9820011223"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  maxLength={15}
                  required
                />
              </FormField>

              <FormField label="Date of Birth" htmlFor="walkin-dob">
                <Input
                  id="walkin-dob"
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                />
              </FormField>

              <FormField label="Gender" htmlFor="walkin-gender">
                <Select
                  id="walkin-gender"
                  value={gender}
                  onChange={(e) => setGender(e.target.value as 'male' | 'female' | 'other')}
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </Select>
              </FormField>
            </div>
          )}

          {/* 2. Doctor Selector with Online Status */}
          <FormField label="Assign Doctor" htmlFor="walkin-doctor" required>
            <Select
              id="walkin-doctor"
              value={doctorId}
              onChange={(e) => {
                setDoctorId(e.target.value);
                setSelectedSlot(null);
              }}
              required
            >
              {doctors.map((doc) => (
                <option key={doc._id} value={doc._id}>
                  {doc.name} — {doc.specialty} ({doc.clinicRoom || 'Room 101'}) {doc.isOnline ? '🟢 Available' : '⚪ Offline'}
                </option>
              ))}
            </Select>
          </FormField>

          {/* 2.1 Consultation Slot / Timing Selection */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-on-surface uppercase tracking-wider">
                Slot Timing (Today)
              </span>
              <span className="text-[11px] text-on-surface-variant">
                {availableSlots.length} available slot{availableSlots.length === 1 ? '' : 's'}
              </span>
            </div>

            {/* Quick Option: Immediate Queue */}
            <div className="flex items-center gap-2 mb-1">
              <button
                type="button"
                onClick={() => setSelectedSlot(null)}
                className={`flex-1 py-2 px-3 text-xs font-semibold rounded-xl border transition-all flex items-center justify-center gap-1.5 ${
                  selectedSlot === null
                    ? 'bg-primary text-white border-primary shadow-xs'
                    : 'bg-white text-on-surface border-teal-200/60 hover:bg-teal-50/40'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">bolt</span>
                <span>Queue Now (Immediate Token)</span>
              </button>
            </div>

            {/* Slots Grid */}
            {isSlotsLoading ? (
              <div className="p-3 text-xs text-on-surface-variant flex items-center justify-center gap-2 bg-teal-50/30 rounded-xl border border-teal-100/50">
                <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                <span>Checking available slots for today...</span>
              </div>
            ) : availableSlots.length > 0 ? (
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] text-on-surface-variant">Or pick a specific available consultation slot:</span>
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5 max-h-36 overflow-y-auto p-1.5 border border-teal-100 rounded-xl bg-teal-50/20">
                  {availableSlots.map((slot) => {
                    const isSelected = selectedSlot?.start === slot.start;
                    return (
                      <button
                        key={slot.start}
                        type="button"
                        onClick={() => setSelectedSlot(slot)}
                        className={`py-1.5 px-2 rounded-lg text-xs font-medium border text-center transition-all ${
                          isSelected
                            ? 'bg-secondary text-white border-secondary shadow-xs font-bold'
                            : 'bg-white text-primary border-teal-100 hover:border-teal-300 hover:bg-teal-50/50'
                        }`}
                      >
                        {formatKolkataTime(slot.start)}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-500 text-xs flex items-center gap-2">
                <span className="material-symbols-outlined text-sm">info</span>
                <span>No pre-scheduled bookable slots remaining today. Patient will be registered as an immediate OPD walk-in.</span>
              </div>
            )}
          </div>

          {/* 3. Reason for Visit (Max 120 chars) */}
          <FormField
            label="Reason for Visit"
            htmlFor="walkin-reason"
            hint={`${reason.length}/120 characters`}
          >
            <Input
              id="walkin-reason"
              placeholder="e.g. Fever checkup, acute headache, joint pain"
              value={reason}
              onChange={(e) => setReason(e.target.value.slice(0, 120))}
              maxLength={120}
            />
          </FormField>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-teal-100/60">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={walkInMutation.isPending}
              disabled={
                !doctorId ||
                (patientMode === 'existing' ? !selectedPatient : !name.trim() || !phone.trim())
              }
              leftIcon={<span className="material-symbols-outlined text-[18px]">confirmation_number</span>}
            >
              Issue Token
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
