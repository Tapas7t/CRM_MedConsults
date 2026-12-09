import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import {
  getTodayKolkataString,
  formatKolkataDate,
  formatKolkataTime,
  getRelativeTime,
} from '../../lib/date';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';
import { Tabs } from '../../components/ui/Tabs';
import { Modal } from '../../components/ui/Modal';
import { FormField } from '../../components/ui/FormField';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusChip, getAppointmentStatusVariant, getTaskPriorityVariant } from '../../components/ui/StatusChip';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import {
  formatPatientStatus,
  formatAppointmentStatus,
  formatAppointmentType,
  formatTaskPriority,
  formatGender,
} from '../../lib/labels';
import { QueuePass } from '../../components/QueuePass';
import type {
  Patient,
  Appointment,
  ConsultationNote,
  TaskItem,
  ActivityItem,
  DoctorPublic,
  DoctorSlotsResponse,
  Slot,
  ApiSuccessResponse,
} from '../../types';

export function Patient360Page() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const todayKolkata = getTodayKolkataString();

  const [activeTab, setActiveTab] = useState<'overview' | 'appointments' | 'notes' | 'tasks' | 'activity'>('overview');

  // Modals state
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [editDetailsOpen, setEditDetailsOpen] = useState(false);
  const [addNoteOpen, setAddNoteOpen] = useState(false);
  const [addTaskOpen, setAddTaskOpen] = useState(false);
  const [selectedPassAppointment, setSelectedPassAppointment] = useState<Appointment | null>(null);
  const [noteToDelete, setNoteToDelete] = useState<ConsultationNote | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<TaskItem | null>(null);

  // Edit details form state
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editDob, setEditDob] = useState('');
  const [editGender, setEditGender] = useState<'male' | 'female' | 'other'>('male');
  const [editAddress, setEditAddress] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  // Add Internal Note form state
  const [noteBody, setNoteBody] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);

  // Add Task form state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [taskPriority, setTaskPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [taskError, setTaskError] = useState<string | null>(null);

  // Booking modal form state
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [bookingDate, setBookingDate] = useState<string>(todayKolkata);
  const [bookingSlot, setBookingSlot] = useState<Slot | null>(null);
  const [bookingReason, setBookingReason] = useState('');
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [bookedSuccessAppointment, setBookedSuccessAppointment] = useState<Appointment | null>(null);

  // 1. Fetch Patient Record
  const {
    data: patient,
    isLoading: isPatientLoading,
    isError: isPatientError,
  } = useQuery({
    queryKey: ['patient', id],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ patient: Patient }>>(`/patients/${id}`);
      return res.data.data.patient;
    },
    enabled: Boolean(id),
  });

  useDocumentMeta(
    patient ? `Patient 360: ${patient.name}` : 'Patient 360 Dossier',
    'Comprehensive patient profile, visit history, internal administrative notes, and timeline.'
  );

  // Sync edit form with patient data
  const [prevPatient, setPrevPatient] = useState(patient);
  if (patient && patient !== prevPatient) {
    setPrevPatient(patient);
    setEditName(patient.name);
    setEditPhone(patient.phone);
    setEditEmail(patient.email || '');
    setEditDob(patient.dob ? patient.dob.substring(0, 10) : '');
    setEditGender((patient.gender as 'male' | 'female' | 'other') || 'male');
    setEditAddress(patient.address || '');
  }

  // 2. Fetch Patient Appointments History
  const { data: appointments = [], isLoading: isAppointmentsLoading } = useQuery({
    queryKey: ['appointments', 'patient', id],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ appointments: Appointment[] }>>(
        `/appointments?patientId=${id}&limit=50`
      );
      return res.data.data.appointments || [];
    },
    enabled: Boolean(id),
  });

  // 3. Fetch Internal Staff Notes ONLY (Strictly visibility=internal)
  const { data: internalNotes = [], isLoading: isNotesLoading } = useQuery({
    queryKey: ['notes', 'patient', id],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ notes: ConsultationNote[] }>>(
        `/notes?patientId=${id}&visibility=internal`
      );
      return res.data.data.notes || [];
    },
    enabled: Boolean(id),
  });

  // 4. Fetch Tasks for Patient
  const { data: tasks = [], isLoading: isTasksLoading } = useQuery({
    queryKey: ['tasks', 'patient', id],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ tasks: TaskItem[] }>>(
        `/tasks?patientId=${id}&limit=50`
      );
      return res.data.data.tasks || [];
    },
    enabled: Boolean(id),
  });

  // 5. Fetch Activity Timeline
  const { data: timeline = [], isLoading: isTimelineLoading } = useQuery({
    queryKey: ['patient-timeline', id],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ timeline: ActivityItem[] }>>(
        `/patients/${id}/timeline`
      );
      return res.data.data.timeline || [];
    },
    enabled: Boolean(id),
  });

  // 6. Fetch Doctors for Booking
  const { data: doctors = [] } = useQuery({
    queryKey: ['doctors', 'approved'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ doctors: DoctorPublic[] }>>('/doctors');
      return res.data.data.doctors || [];
    },
    enabled: bookModalOpen,
  });

  if (doctors.length > 0 && !selectedDoctorId) {
    setSelectedDoctorId(doctors[0]._id);
  }

  // 7. Fetch Slots for selected doctor & booking date
  const { data: slotsData, isLoading: isSlotsLoading } = useQuery({
    queryKey: ['doctor-slots', selectedDoctorId, bookingDate],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<DoctorSlotsResponse>>(
        `/doctors/${selectedDoctorId}/slots?date=${bookingDate}`
      );
      return res.data.data;
    },
    enabled: bookModalOpen && Boolean(selectedDoctorId) && Boolean(bookingDate),
  });

  // Edit details mutation
  const editDetailsMutation = useMutation({
    mutationFn: async () => {
      setEditError(null);
      const payload: Record<string, unknown> = {
        name: editName.trim(),
        phone: editPhone.trim(),
        gender: editGender,
      };
      if (editEmail.trim()) payload.email = editEmail.trim();
      if (editDob) payload.dob = editDob;
      if (editAddress.trim()) payload.address = editAddress.trim();

      const res = await api.patch<ApiSuccessResponse<{ patient: Patient }>>(`/patients/${id}`, payload);
      return res.data.data.patient;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['patient', id] });
      queryClient.invalidateQueries({ queryKey: ['patients'] });
      setEditDetailsOpen(false);
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setEditError(apiErr.message);
    },
  });

  // Add Internal Note mutation (Always visibility: 'internal')
  const addNoteMutation = useMutation({
    mutationFn: async () => {
      setNoteError(null);
      if (!noteBody.trim()) throw new Error('Note content cannot be empty.');
      const res = await api.post<ApiSuccessResponse<{ note: ConsultationNote }>>('/notes', {
        patientId: id,
        body: noteBody.trim(),
        visibility: 'internal',
      });
      return res.data.data.note;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes', 'patient', id] });
      setNoteBody('');
      setAddNoteOpen(false);
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setNoteError(apiErr.message);
    },
  });

  // Delete Note mutation (Internal staff notes)
  const deleteNoteMutation = useMutation({
    mutationFn: async (noteId: string) => {
      await api.delete(`/notes/${noteId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes', 'patient', id] });
      setNoteToDelete(null);
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setNoteError(apiErr.message);
    },
  });

  // Delete Task mutation
  const deleteTaskMutation = useMutation({
    mutationFn: async (taskId: string) => {
      await api.delete(`/tasks/${taskId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', 'patient', id] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      setTaskToDelete(null);
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setTaskError(apiErr.message);
    },
  });

  // Add Task mutation
  const addTaskMutation = useMutation({
    mutationFn: async () => {
      setTaskError(null);
      if (!taskTitle.trim() || !taskDueDate) throw new Error('Task title and due date are required.');
      const res = await api.post<ApiSuccessResponse<{ task: TaskItem }>>('/tasks', {
        title: taskTitle.trim(),
        dueDate: taskDueDate,
        priority: taskPriority,
        patientId: id,
      });
      return res.data.data.task;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', 'patient', id] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      setTaskTitle('');
      setTaskDueDate('');
      setAddTaskOpen(false);
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setTaskError(apiErr.message);
    },
  });

  // Book Appointment mutation
  const bookAppointmentMutation = useMutation({
    mutationFn: async () => {
      setBookingError(null);
      if (!selectedDoctorId || !bookingSlot) throw new Error('Please select a doctor and consultation slot.');
      const res = await api.post<ApiSuccessResponse<{ appointment: Appointment }>>('/appointments', {
        doctorId: selectedDoctorId,
        start: bookingSlot.start,
        reason: bookingReason.trim() || undefined,
        patientId: id,
      });
      return res.data.data.appointment;
    },
    onSuccess: (appointment) => {
      queryClient.invalidateQueries({ queryKey: ['appointments', 'patient', id] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      setBookedSuccessAppointment(appointment);
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setBookingError(apiErr.message);
    },
  });

  // Toggle Task Completion
  const toggleTaskMutation = useMutation({
    mutationFn: async ({ taskId, isCompleted }: { taskId: string; isCompleted: boolean }) => {
      const endpoint = isCompleted ? `/tasks/${taskId}/reopen` : `/tasks/${taskId}/complete`;
      await api.post(endpoint);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', 'patient', id] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });

  // Derived patient age
  const [mountTimeMs] = useState(() => Date.now());
  const calculateAge = (dobString?: string) => {
    if (!dobString) return null;
    const dob = new Date(dobString);
    if (isNaN(dob.getTime())) return null;
    const diffMs = mountTimeMs - dob.getTime();
    const ageDt = new Date(diffMs);
    return Math.abs(ageDt.getUTCFullYear() - 1970);
  };
  const patientAge = calculateAge(patient?.dob);

  // Next upcoming appointment
  const upcomingAppointment = appointments.find((a) =>
    ['booked', 'checked_in'].includes(a.status) && new Date(a.start).getTime() >= mountTimeMs - 3600000
  );

  if (isPatientLoading) {
    return (
      <div className="flex flex-col gap-6 py-6">
        <Skeleton variant="rectangular" height="120px" className="rounded-2xl" />
        <Skeleton variant="rectangular" height="300px" className="rounded-2xl" />
      </div>
    );
  }

  if (isPatientError || !patient) {
    return (
      <div className="p-12 text-center flex flex-col items-center gap-3">
        <span className="material-symbols-outlined text-4xl text-error">person_off</span>
        <h2 className="font-headline text-lg font-bold text-on-surface">Patient Not Found</h2>
        <p className="text-xs text-on-surface-variant">The requested patient dossier does not exist or has been removed.</p>
        <Link to="/staff/patients">
          <Button variant="outline" size="sm">Back to Patient Directory</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 pb-12">
      {/* Breadcrumb Navigation with Back Button */}
      <div className="flex items-center gap-3 text-xs text-on-surface-variant">
        <Link
          to="/staff/patients"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/80 border border-teal-100/80 hover:bg-teal-50 hover:text-primary text-on-surface-variant font-semibold transition-colors shadow-2xs group"
          title="Back to Patient Directory"
        >
          <span className="material-symbols-outlined text-[16px] text-secondary group-hover:-translate-x-0.5 transition-transform" aria-hidden="true">
            arrow_back
          </span>
          <span>Back to Patients</span>
        </Link>
        <span>/</span>
        <span className="font-bold text-on-surface">{patient.name}</span>
      </div>

      {/* Header Card (Patient 360 summary) */}
      <Card padding="lg" className="bg-white/90 backdrop-blur-sm border border-teal-100/80 rounded-2xl shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-start sm:items-center gap-4">
          <Avatar name={patient.name} size="xl" />
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-headline text-2xl font-bold text-on-surface">
                {patient.name}
              </h1>
              <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-full bg-teal-100/70 text-primary border border-teal-200">
                {patient.patientCode}
              </span>
              <StatusChip
                label={formatPatientStatus(patient.status)}
                variant={patient.status === 'active' ? 'success' : 'neutral'}
                size="sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-y-1 gap-x-3 text-xs text-on-surface-variant">
              {patientAge !== null && (
                <span>
                  <strong>{patientAge} yrs</strong> • <span>{formatGender(patient.gender)}</span>
                </span>
              )}
              <span>•</span>
              <span className="flex items-center gap-1">
                <span className="material-symbols-outlined text-[14px] text-secondary">call</span>
                {patient.phone}
              </span>
              {patient.email && (
                <>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-[14px] text-secondary">mail</span>
                    {patient.email}
                  </span>
                </>
              )}
              {patient.address && (
                <>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-[14px] text-secondary">location_on</span>
                    {patient.address}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          <Button
            variant="primary"
            onClick={() => {
              setBookedSuccessAppointment(null);
              setBookingError(null);
              setBookModalOpen(true);
            }}
            leftIcon={<span className="material-symbols-outlined text-[16px]">calendar_add_on</span>}
          >
            Book Appointment
          </Button>
          <Button
            variant="outline"
            onClick={() => setAddNoteOpen(true)}
            leftIcon={<span className="material-symbols-outlined text-[16px] text-secondary">note_add</span>}
          >
            Add Note
          </Button>
          <Button
            variant="outline"
            onClick={() => setAddTaskOpen(true)}
            leftIcon={<span className="material-symbols-outlined text-[16px] text-secondary">add_task</span>}
          >
            Add Task
          </Button>
          <Button
            variant="ghost"
            onClick={() => setEditDetailsOpen(true)}
            leftIcon={<span className="material-symbols-outlined text-[16px] text-secondary">edit</span>}
          >
            Edit
          </Button>
        </div>
      </Card>

      {/* 5 Dossier Tabs */}
      <Tabs
        tabs={[
          { id: 'overview', label: 'Overview', icon: 'dashboard' },
          { id: 'appointments', label: 'Appointments', icon: 'event', count: appointments.length },
          { id: 'notes', label: 'Internal Notes', icon: 'description', count: internalNotes.length },
          { id: 'tasks', label: 'Tasks', icon: 'task_alt', count: tasks.filter((t) => t.status === 'pending').length },
          { id: 'activity', label: 'Activity Timeline', icon: 'history' },
        ]}
        activeTab={activeTab}
        onChange={(tabId) => setActiveTab(tabId as 'overview' | 'notes' | 'tasks' | 'activity')}
      />

      {/* Tab 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column (7 cols): Upcoming Pass & History Summary */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            {/* Next Upcoming Appointment Pass */}
            {upcomingAppointment ? (
              <Card padding="md" className="bg-white/90 backdrop-blur-sm border border-teal-100/80 rounded-2xl shadow-sm flex flex-col gap-4">
                <div className="flex items-center justify-between pb-2 border-b border-teal-100">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="font-headline text-sm font-bold text-on-surface">
                      Upcoming Confirmed Appointment
                    </span>
                  </div>
                  <Badge variant="teal" size="sm">
                    Token #{String(upcomingAppointment.tokenNumber).padStart(2, '0')}
                  </Badge>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div>
                    <p className="font-bold text-sm text-on-surface">
                      {formatKolkataDate(upcomingAppointment.start, {
                        weekday: 'short',
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </p>
                    <p className="text-xs text-primary font-medium mt-0.5">
                      {formatKolkataTime(upcomingAppointment.start)} • Slot Confirmed
                    </p>
                    <p className="text-xs text-on-surface-variant mt-1 font-mono">
                      Code: {upcomingAppointment.appointmentCode}
                    </p>
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedPassAppointment(upcomingAppointment)}
                    leftIcon={<span className="material-symbols-outlined text-[16px] text-secondary">qr_code_2</span>}
                  >
                    View Digital Pass
                  </Button>
                </div>
              </Card>
            ) : (
              <div className="p-6 rounded-2xl bg-white/90 backdrop-blur-sm border border-teal-100/80 shadow-xs flex items-center justify-between">
                <div>
                  <p className="font-bold text-xs text-on-surface">No Upcoming Appointment</p>
                  <p className="text-[11px] text-on-surface-variant mt-0.5">Patient has no active appointments scheduled.</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setBookModalOpen(true)}
                  leftIcon={<span className="material-symbols-outlined text-sm text-secondary">add</span>}
                >
                  Schedule Visit
                </Button>
              </div>
            )}

            {/* Visit History Summary */}
            <Card padding="md" className="flex flex-col gap-4 bg-white/90 backdrop-blur-sm border border-teal-100/80 rounded-2xl shadow-sm">
              <h2 className="font-headline text-sm font-bold text-on-surface">
                Consultation Summary
              </h2>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-xl bg-teal-50/50 border border-teal-100">
                  <span className="text-[10px] uppercase font-bold text-on-surface-variant">Total Visits</span>
                  <p className="text-xl font-headline font-bold text-primary mt-0.5">
                    {appointments.length}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-teal-50/50 border border-teal-100">
                  <span className="text-[10px] uppercase font-bold text-on-surface-variant">Completed</span>
                  <p className="text-xl font-headline font-bold text-emerald-700 mt-0.5">
                    {appointments.filter((a) => a.status === 'completed').length}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-teal-50/50 border border-teal-100">
                  <span className="text-[10px] uppercase font-bold text-on-surface-variant">No-Shows</span>
                  <p className="text-xl font-headline font-bold text-amber-700 mt-0.5">
                    {appointments.filter((a) => a.status === 'no_show').length}
                  </p>
                </div>
              </div>
            </Card>
          </div>

          {/* Right Column (5 cols): Activity Timeline Preview */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            <Card padding="md" className="flex flex-col gap-3 bg-white/90 backdrop-blur-sm border border-teal-100/80 rounded-2xl shadow-sm">
              <div className="flex items-center justify-between pb-2 border-b border-teal-100">
                <span className="font-headline text-sm font-bold text-on-surface">
                  Recent Activity
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('activity')}
                  className="text-xs font-bold text-secondary hover:text-primary"
                >
                  Full timeline
                </button>
              </div>

              {isTimelineLoading ? (
                <div className="flex flex-col gap-2">
                  <Skeleton variant="text" width="80%" />
                  <Skeleton variant="text" width="60%" />
                </div>
              ) : timeline.length === 0 ? (
                <p className="text-xs text-on-surface-variant py-4 italic text-center">
                  No activity entries logged yet.
                </p>
              ) : (
                <div className="border-l-2 border-teal-200 ml-2 pl-3 flex flex-col gap-3">
                  {timeline.slice(0, 5).map((item) => (
                    <div key={item._id} className="flex flex-col gap-0.5">
                      <span className="text-xs font-bold text-on-surface">
                        {item.type.replace(/_/g, ' ')}
                      </span>
                      <span className="text-[10px] text-on-surface-variant">{getRelativeTime(item.at)}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* Tab 2: APPOINTMENTS */}
      {activeTab === 'appointments' && (
        <Card padding="none" className="overflow-hidden bg-white/90 backdrop-blur-sm border border-teal-100/80 rounded-2xl shadow-sm">
          {isAppointmentsLoading ? (
            <div className="p-6 flex flex-col gap-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} variant="rectangular" height="40px" className="rounded-lg" />
              ))}
            </div>
          ) : appointments.length === 0 ? (
            <EmptyState
              icon="calendar_month"
              title="No appointment history found"
              description="Click 'Book Appointment' to schedule this patient's first clinic consultation."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-teal-50/50 border-b border-teal-100 text-on-surface-variant uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="py-3 px-4">Date & Time</th>
                    <th className="py-3 px-4">Token</th>
                    <th className="py-3 px-4">Doctor</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Pass</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-teal-50">
                  {appointments.map((a) => {
                    const docName = (typeof a.doctorId === 'object' && a.doctorId ? a.doctorId.name : null) || 'Doctor';
                    return (
                      <tr key={a._id} className="hover:bg-teal-50/30 transition-colors">
                        <td className="py-3 px-4 font-mono font-medium text-on-surface">
                          {formatKolkataDate(a.start, { day: 'numeric', month: 'short', year: 'numeric' })} at {formatKolkataTime(a.start)}
                        </td>
                        <td className="py-3 px-4 font-bold text-primary">
                          #{String(a.tokenNumber).padStart(2, '0')}
                        </td>
                        <td className="py-3 px-4 text-on-surface font-medium">{docName}</td>
                        <td className="py-3 px-4">
                          <StatusChip
                            label={formatAppointmentType(a.isWalkIn)}
                            variant="neutral"
                            size="sm"
                          />
                        </td>
                        <td className="py-3 px-4">
                          <StatusChip
                            label={formatAppointmentStatus(a.status)}
                            variant={getAppointmentStatusVariant(a.status)}
                            size="sm"
                          />
                        </td>
                        <td className="py-3 px-4 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedPassAppointment(a)}
                          >
                            Queue Pass
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Tab 3: NOTES (Internal Staff Notes ONLY) */}
      {activeTab === 'notes' && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-headline text-base font-bold text-on-surface">
                Internal Administrative Notes
              </h2>
              <p className="text-xs text-on-surface-variant">
                Visible exclusively to front-desk staff and clinic administrators. Clinical records are isolated.
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setAddNoteOpen(true)}
              leftIcon={<span className="material-symbols-outlined text-[16px]">add</span>}
            >
              Add Note
            </Button>
          </div>

          <Card padding="none" className="overflow-hidden bg-white/90 backdrop-blur-sm border border-teal-100/80 rounded-2xl shadow-sm">
            {isNotesLoading ? (
              <div className="p-6 flex flex-col gap-3">
                <Skeleton variant="rectangular" height="60px" className="rounded-xl" />
              </div>
            ) : internalNotes.length === 0 ? (
              <EmptyState
                icon="note_stack"
                title="No internal notes recorded"
                description="Record front-desk observations, call callbacks, or intake remarks here."
              />
            ) : (
              <div className="divide-y divide-teal-50">
                {internalNotes.map((note) => {
                  const authorName = typeof note.authorId === 'object' ? note.authorId.name : 'Staff Member';
                  return (
                    <div key={note._id} className="p-4 flex flex-col gap-1.5 hover:bg-teal-50/20 group">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-on-surface">{authorName}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-on-surface-variant">{getRelativeTime(note.createdAt)}</span>
                          <button
                            type="button"
                            onClick={() => setNoteToDelete(note)}
                            title="Delete internal note"
                            aria-label="Delete internal note"
                            className="p-1 rounded-lg text-slate-400 hover:text-error hover:bg-error-container/20 transition-colors cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[15px]">delete</span>
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-on-surface-variant whitespace-pre-wrap leading-relaxed">{note.body}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Tab 4: TASKS */}
      {activeTab === 'tasks' && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-base font-bold text-on-surface">
              Follow-up Tasks
            </h2>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setAddTaskOpen(true)}
              leftIcon={<span className="material-symbols-outlined text-[16px]">add</span>}
            >
              Add Task
            </Button>
          </div>

          <Card padding="none" className="overflow-hidden bg-white/90 backdrop-blur-sm border border-teal-100/80 rounded-2xl shadow-sm">
            {isTasksLoading ? (
              <div className="p-6 flex flex-col gap-3">
                <Skeleton variant="text" width="80%" />
              </div>
            ) : tasks.length === 0 ? (
              <EmptyState
                icon="task_alt"
                title="No tasks linked to patient"
                description="Add follow-up callbacks or administrative tasks using the button above."
              />
            ) : (
              <div className="divide-y divide-teal-50">
                {tasks.map((t) => {
                  const isDone = t.status === 'completed';
                  return (
                    <div key={t._id} className="p-3.5 flex items-center justify-between gap-3 hover:bg-teal-50/30">
                      <label className="flex items-center gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isDone}
                          onChange={() => toggleTaskMutation.mutate({ taskId: t._id, isCompleted: isDone })}
                          className="rounded text-primary focus:ring-teal-500"
                        />
                        <div>
                          <p className={`text-xs font-bold text-on-surface ${isDone ? 'line-through text-on-surface-variant/60' : ''}`}>
                            {t.title}
                          </p>
                          <p className="text-[11px] text-on-surface-variant">Due: {formatKolkataDate(t.dueDate)}</p>
                        </div>
                      </label>
                      <div className="flex items-center gap-2">
                        <StatusChip
                          label={formatTaskPriority(t.priority)}
                          variant={getTaskPriorityVariant(t.priority)}
                          size="sm"
                        />
                        <button
                          type="button"
                          onClick={() => setTaskToDelete(t)}
                          title="Delete task"
                          aria-label={`Delete task ${t.title}`}
                          className="p-1 rounded-lg text-slate-400 hover:text-error hover:bg-error-container/20 transition-colors cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[15px]">delete</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Tab 5: ACTIVITY TIMELINE */}
      {activeTab === 'activity' && (
        <Card padding="md" className="flex flex-col gap-4 bg-white/90 backdrop-blur-sm border border-teal-100/80 rounded-2xl shadow-sm">
          <h2 className="font-headline text-base font-bold text-on-surface">
            Patient Activity Timeline
          </h2>
          {isTimelineLoading ? (
            <div className="flex flex-col gap-3">
              <Skeleton variant="text" width="70%" />
            </div>
          ) : timeline.length === 0 ? (
            <p className="text-xs text-on-surface-variant py-4 italic text-center">No activity events recorded.</p>
          ) : (
            <div className="border-l-2 border-teal-200 ml-4 pl-4 flex flex-col gap-4">
              {timeline.map((act) => (
                <div key={act._id} className="flex flex-col gap-1 relative">
                  <span className="w-2.5 h-2.5 rounded-full bg-primary absolute -left-[21px] top-1" />
                  <p className="text-xs font-bold text-on-surface">{act.type.replace(/_/g, ' ')}</p>
                  <p className="text-[11px] text-on-surface-variant">{formatKolkataDate(act.at)} ({getRelativeTime(act.at)})</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Edit Contact Details Modal */}
      <Modal
        isOpen={editDetailsOpen}
        onClose={() => setEditDetailsOpen(false)}
        title="Edit Patient Details"
        description="Update contact information and demographic records."
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            editDetailsMutation.mutate();
          }}
          className="flex flex-col gap-4 py-2"
        >
          {editError && (
            <p className="text-xs text-error bg-error-container/20 p-2.5 rounded-lg">{editError}</p>
          )}

          <FormField label="Full Name" htmlFor="edit-name" required>
            <Input id="edit-name" value={editName} onChange={(e) => setEditName(e.target.value)} required />
          </FormField>

          <FormField label="Phone Number" htmlFor="edit-phone" required>
            <Input id="edit-phone" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} required />
          </FormField>

          <FormField label="Email Address" htmlFor="edit-email">
            <Input id="edit-email" type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} />
          </FormField>

          <FormField label="Date of Birth" htmlFor="edit-dob">
            <Input id="edit-dob" type="date" value={editDob} onChange={(e) => setEditDob(e.target.value)} />
          </FormField>

          <FormField label="Address" htmlFor="edit-address">
            <Input id="edit-address" value={editAddress} onChange={(e) => setEditAddress(e.target.value)} />
          </FormField>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button variant="ghost" onClick={() => setEditDetailsOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" isLoading={editDetailsMutation.isPending}>Save Changes</Button>
          </div>
        </form>
      </Modal>

      {/* Add Internal Note Modal */}
      <Modal
        isOpen={addNoteOpen}
        onClose={() => setAddNoteOpen(false)}
        title="Add Internal Staff Note"
        description="Administrative remarks for reception desk and billing. Never visible to patients."
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addNoteMutation.mutate();
          }}
          className="flex flex-col gap-4 py-2"
        >
          {noteError && (
            <p className="text-xs text-error bg-error-container/20 p-2.5 rounded-lg">{noteError}</p>
          )}

          <FormField label="Note Text" htmlFor="note-body" required>
            <Textarea
              id="note-body"
              rows={4}
              placeholder="e.g. Patient prefers afternoon slots. Requested bill split for insurance."
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              required
            />
          </FormField>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button variant="ghost" onClick={() => setAddNoteOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" isLoading={addNoteMutation.isPending} disabled={!noteBody.trim()}>
              Save Note
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Task Modal */}
      <Modal
        isOpen={addTaskOpen}
        onClose={() => setAddTaskOpen(false)}
        title="Add Follow-up Task"
        description="Create an action item linked to this patient."
        size="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addTaskMutation.mutate();
          }}
          className="flex flex-col gap-4 py-2"
        >
          {taskError && (
            <p className="text-xs text-error bg-error-container/20 p-2.5 rounded-lg">{taskError}</p>
          )}

          <FormField label="Task Title" htmlFor="p360-task-title" required>
            <Input
              id="p360-task-title"
              placeholder="e.g. Call patient to confirm test reports"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              required
            />
          </FormField>

          <FormField label="Due Date" htmlFor="p360-task-date" required>
            <Input
              id="p360-task-date"
              type="date"
              value={taskDueDate}
              onChange={(e) => setTaskDueDate(e.target.value)}
              required
            />
          </FormField>

          <FormField label="Priority" htmlFor="p360-task-priority">
            <Select
              id="p360-task-priority"
              value={taskPriority}
              onChange={(e) => setTaskPriority(e.target.value as 'low' | 'medium' | 'high')}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </Select>
          </FormField>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button variant="ghost" onClick={() => setAddTaskOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" isLoading={addTaskMutation.isPending} disabled={!taskTitle.trim() || !taskDueDate}>
              Save Task
            </Button>
          </div>
        </form>
      </Modal>

      {/* Book Appointment Modal */}
      <Modal
        isOpen={bookModalOpen}
        onClose={() => setBookModalOpen(false)}
        title="Schedule Clinic Appointment"
        description={`Book in-clinic consultation for ${patient.name}.`}
        size="lg"
      >
        {bookedSuccessAppointment ? (
          <div className="flex flex-col gap-6 py-2">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-center flex flex-col items-center gap-1">
              <span className="material-symbols-outlined text-emerald-600 text-3xl">check_circle</span>
              <p className="font-bold text-sm text-emerald-900">Appointment Confirmed!</p>
              <p className="text-xs text-emerald-700">
                Daily Token #{String(bookedSuccessAppointment.tokenNumber).padStart(2, '0')} • Code: {bookedSuccessAppointment.appointmentCode}
              </p>
            </div>

            <div className="flex justify-center">
              <QueuePass
                variant="compact"
                token={bookedSuccessAppointment.tokenNumber}
                appointmentCode={bookedSuccessAppointment.appointmentCode}
                status="Confirmed"
              />
            </div>

            <div className="flex justify-end pt-2">
              <Button variant="primary" onClick={() => setBookModalOpen(false)}>
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              bookAppointmentMutation.mutate();
            }}
            className="flex flex-col gap-5 py-2"
          >
            {bookingError && (
              <p className="text-xs text-error bg-error-container/20 p-2.5 rounded-lg">{bookingError}</p>
            )}

            <FormField label="Doctor / Specialist" htmlFor="book-doctor" required>
              <Select
                id="book-doctor"
                value={selectedDoctorId}
                onChange={(e) => {
                  setSelectedDoctorId(e.target.value);
                  setBookingSlot(null);
                }}
                required
              >
                {doctors.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name} — {d.specialty} ({d.clinicRoom || 'Room 101'}) {d.isOnline ? '🟢' : '⚪'}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField label="Consultation Date" htmlFor="book-date" required>
              <Input
                id="book-date"
                type="date"
                value={bookingDate}
                min={todayKolkata}
                onChange={(e) => {
                  setBookingDate(e.target.value);
                  setBookingSlot(null);
                }}
                required
              />
            </FormField>

            {/* Slots Selection */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-on-surface uppercase tracking-wider">
                Select Available Slot
              </span>
              {isSlotsLoading ? (
                <div className="flex gap-2">
                  <Skeleton variant="rectangular" width="80px" height="36px" className="rounded-xl" />
                  <Skeleton variant="rectangular" width="80px" height="36px" className="rounded-xl" />
                </div>
              ) : !slotsData || !slotsData.slots || slotsData.slots.length === 0 ? (
                <p className="text-xs text-on-surface-variant italic py-2">
                  No slots available for this clinician on {formatKolkataDate(bookingDate)}.
                </p>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2 max-h-48 overflow-y-auto p-1">
                  {slotsData.slots.map((s) => {
                    const isSelected = bookingSlot?.start === s.start;
                    return (
                      <button
                        key={s.start}
                        type="button"
                        onClick={() => setBookingSlot(s)}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold font-mono transition-all border ${
                          isSelected
                            ? 'bg-primary text-white border-primary shadow-sm'
                            : 'bg-white text-on-surface border-teal-200/80 hover:bg-teal-50'
                        }`}
                      >
                        {formatKolkataTime(s.start)}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <FormField label="Reason for Consultation" htmlFor="book-reason" hint={`${bookingReason.length}/120 characters`}>
              <Input
                id="book-reason"
                placeholder="e.g. Routine follow-up, cardiology review"
                value={bookingReason}
                onChange={(e) => setBookingReason(e.target.value.slice(0, 120))}
                maxLength={120}
              />
            </FormField>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-teal-100">
              <Button variant="ghost" onClick={() => setBookModalOpen(false)}>Cancel</Button>
              <Button
                type="submit"
                variant="primary"
                isLoading={bookAppointmentMutation.isPending}
                disabled={!selectedDoctorId || !bookingSlot}
              >
                Confirm Appointment
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* View Digital Pass Modal */}
      {selectedPassAppointment && (
        <Modal
          isOpen={Boolean(selectedPassAppointment)}
          onClose={() => setSelectedPassAppointment(null)}
          title="Digital OPD Queue Pass"
          description="Reception queue pass with inline QR verification."
          size="sm"
        >
          <div className="flex flex-col items-center gap-4 py-2">
            <QueuePass
              variant="live"
              token={selectedPassAppointment.tokenNumber}
              appointmentCode={selectedPassAppointment.appointmentCode}
              status={selectedPassAppointment.status}
            />
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              Print Pass
            </Button>
          </div>
        </Modal>
      )}
      {/* Delete Internal Note Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(noteToDelete)}
        onClose={() => setNoteToDelete(null)}
        onConfirm={() => {
          if (noteToDelete) deleteNoteMutation.mutate(noteToDelete._id);
        }}
        title="Delete Internal Note"
        description="Are you sure you want to permanently delete this internal administrative note?"
        confirmLabel="Delete Note"
        confirmVariant="danger"
        isLoading={deleteNoteMutation.isPending}
      >
        {noteToDelete && (
          <p className="text-xs text-on-surface-variant bg-teal-50/50 p-2.5 rounded-lg border border-teal-100 italic line-clamp-3">
            &ldquo;{noteToDelete.body}&rdquo;
          </p>
        )}
      </ConfirmModal>

      {/* Delete Task Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(taskToDelete)}
        onClose={() => setTaskToDelete(null)}
        onConfirm={() => {
          if (taskToDelete) deleteTaskMutation.mutate(taskToDelete._id);
        }}
        title="Delete Follow-up Task"
        description={`Are you sure you want to delete "${taskToDelete?.title}"? This task will be removed from this patient and the clinic tasks list.`}
        confirmLabel="Delete Task"
        confirmVariant="danger"
        isLoading={deleteTaskMutation.isPending}
      />
    </div>
  );
}
