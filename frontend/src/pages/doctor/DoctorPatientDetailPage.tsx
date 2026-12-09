import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { formatKolkataDate, getTodayKolkataString } from '../../lib/date';
import {
  formatGender,
  formatAppointmentStatus,
  formatTaskPriority,
  NOTE_VISIBILITY_LABELS,
} from '../../lib/labels';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Tabs } from '../../components/ui/Tabs';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusChip, getAppointmentStatusVariant, getTaskPriorityVariant } from '../../components/ui/StatusChip';
import { Avatar } from '../../components/ui/Avatar';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { Drawer } from '../../components/ui/Drawer';
import { FormField } from '../../components/ui/FormField';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { useToast } from '../../components/ui/Toast';
import { DoctorNotesEditor } from './DoctorNotesEditor';
import type {
  PatientRecord,
  Appointment,
  ConsultationNote,
  TaskItem,
  TaskPriority,
  ApiSuccessResponse,
} from '../../types';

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

export function DoctorPatientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { success: showToastSuccess, error: showToastError } = useToast();

  const [activeTab, setActiveTab] = useState<'overview' | 'notes' | 'tasks'>('overview');

  // Notes drawer / modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<ConsultationNote | null>(null);
  const [amendsNote, setAmendsNote] = useState<ConsultationNote | null>(null);
  const [noteVisibilityFilter, setNoteVisibilityFilter] = useState<string>('all');
  const [noteStatusFilter, setNoteStatusFilter] = useState<string>('all');

  // Task creation modal state
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const todayKolkata = getTodayKolkataString();
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskDueDate, setTaskDueDate] = useState(todayKolkata);
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('medium');

  useDocumentMeta(
    'Patient Workspace',
    'Review clinical records, consultation notes, and treatment tasks.'
  );

  // 1. Fetch Patient Record (404 if doctor has no appointments with patient)
  const {
    data: patient,
    isLoading: patientLoading,
    isError: patientError,
  } = useQuery({
    queryKey: ['doctor-patient', id],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ patient: PatientRecord }>>(`/patients/${id}`);
      return res.data.data.patient;
    },
    retry: false,
  });

  // 2. Fetch Consultation Notes for this Patient
  const {
    data: notes = [],
    isLoading: notesLoading,
    refetch: refetchNotes,
  } = useQuery({
    queryKey: ['notes', id],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ notes: ConsultationNote[] }>>(`/notes?patientId=${id}`);
      return res.data.data.notes || [];
    },
    enabled: Boolean(patient && !patientError),
  });

  // 3. Fetch Appointments for this Patient with this Doctor
  const {
    data: appointments = [],
    isLoading: apptsLoading,
  } = useQuery({
    queryKey: ['appointments-for-patient', id],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ appointments: Appointment[] }>>(
        `/appointments?patientId=${id}`
      );
      return res.data.data.appointments || [];
    },
    enabled: Boolean(patient && !patientError),
  });

  // 4. Fetch Tasks for this Patient
  const {
    data: tasks = [],
    isLoading: tasksLoading,
    refetch: refetchTasks,
  } = useQuery({
    queryKey: ['tasks', id],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ tasks: TaskItem[] }>>(
        `/tasks?patientId=${id}&limit=50`
      );
      return res.data.data.tasks || [];
    },
    enabled: Boolean(patient && !patientError),
  });

  // 5. Toggle Task Mutation
  const toggleTaskMutation = useMutation({
    mutationFn: async ({ taskId, isCompleted }: { taskId: string; isCompleted: boolean }) => {
      const endpoint = isCompleted ? `/tasks/${taskId}/reopen` : `/tasks/${taskId}/complete`;
      const res = await api.post(endpoint);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', id] });
      queryClient.invalidateQueries({ queryKey: ['doctor-tasks'] });
    },
    onError: (err) => {
      showToastError(getApiError(err).message);
    },
  });

  // 6. Create Task Mutation
  const createTaskMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<ApiSuccessResponse<{ task: TaskItem }>>('/tasks', {
        title: taskTitle.trim(),
        description: taskDesc.trim(),
        patientId: id,
        dueDate: taskDueDate,
        priority: taskPriority,
      });
      return res.data.data.task;
    },
    onSuccess: () => {
      setTaskModalOpen(false);
      setTaskTitle('');
      setTaskDesc('');
      showToastSuccess('Follow-up task created successfully.');
      refetchTasks();
      queryClient.invalidateQueries({ queryKey: ['doctor-tasks'] });
    },
    onError: (err) => {
      showToastError(getApiError(err).message);
    },
  });

  // Loading skeleton
  if (patientLoading) {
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
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
        </Card>
      </div>
    );
  }

  // Friendly Clinical Not-Found Screen (when doctor does not treat this patient)
  if (patientError || !patient) {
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
            <h1 className="text-xl font-bold font-headline text-on-surface">
              Patient Record Not Found
            </h1>
            <p className="text-xs sm:text-sm text-on-surface-variant leading-relaxed">
              This patient is not assigned to your consultation care or does not exist in the clinic registry. Under medical privacy rules, clinicians may only access records for patients under their direct treatment.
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

  const ageStr = getAgeFromDob(patient.dob || patient.dateOfBirth);
  const now = new Date();
  const nextAppointment = appointments.find(
    (a) =>
      ['booked', 'checked_in'].includes(a.status) &&
      new Date(a.start).getTime() > now.getTime()
  );

  // Filter notes
  const filteredNotes = notes.filter((n) => {
    if (noteVisibilityFilter !== 'all' && n.visibility !== noteVisibilityFilter) return false;
    if (noteStatusFilter === 'draft' && !n.isDraft) return false;
    if (noteStatusFilter === 'finalised' && n.isDraft) return false;
    return true;
  });

  const openNewNoteEditor = () => {
    setEditingNote(null);
    setAmendsNote(null);
    setEditorOpen(true);
  };

  const openCorrectionEditor = (originalNote: ConsultationNote) => {
    setEditingNote(null);
    setAmendsNote(originalNote);
    setEditorOpen(true);
  };

  const openEditDraft = (draftNote: ConsultationNote) => {
    setEditingNote(draftNote);
    setAmendsNote(null);
    setEditorOpen(true);
  };

  return (
    <div className="flex flex-col gap-6 pb-12">
      {/* Patient Dossier Header */}
      <PageHeader
        title={patient.name}
        subtitle={`Patient Code: ${patient.patientCode} • Registered ${formatKolkataDate(patient.createdAt)}`}
        breadcrumbs={[
          { label: 'Doctor', href: '/doctor' },
          { label: 'Patients', href: '/doctor/patients' },
          { label: patient.name },
        ]}
        actions={
          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setTaskTitle(`Follow-up call: ${patient.name}`);
                setTaskModalOpen(true);
              }}
            >
              <Icon name="add_task" size="sm" />
              <span className="hidden sm:inline">Add Task</span>
            </Button>
            <Button variant="primary" size="sm" onClick={openNewNoteEditor}>
              <Icon name="edit_note" size="sm" />
              <span>New Note</span>
            </Button>
          </div>
        }
      />

      {/* Patient Profile Card Header */}
      <Card className="p-6 bg-white/90 backdrop-blur-sm border border-teal-100/80 rounded-2xl shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-4 min-w-0">
          <Avatar name={patient.name} size="xl" />
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-xl font-bold font-headline text-on-surface truncate">{patient.name}</h2>
              <span className="px-2.5 py-0.5 rounded-md bg-teal-50 border border-teal-200 text-xs font-mono font-bold text-primary">
                {patient.patientCode}
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs text-on-surface-variant flex-wrap">
              <span className="font-semibold text-on-surface">{formatGender(patient.gender)}</span>
              {ageStr && <span>• {ageStr}</span>}
              <span>• Phone: <strong className="text-on-surface">{patient.phone}</strong></span>
              {patient.email && <span>• {patient.email}</span>}
            </div>
          </div>
        </div>

        {/* Quick Highlights */}
        <div className="flex items-center gap-4 self-stretch md:self-auto justify-between md:justify-end border-t md:border-t-0 pt-3 md:pt-0 border-slate-100 text-xs">
          <div className="flex flex-col items-start md:items-end">
            <span className="text-on-surface-variant text-[11px]">Total Consultations</span>
            <span className="font-bold text-on-surface text-base font-mono">{appointments.length}</span>
          </div>
          <div className="flex flex-col items-start md:items-end">
            <span className="text-on-surface-variant text-[11px]">Recorded Notes</span>
            <span className="font-bold text-primary text-base font-mono">{notes.length}</span>
          </div>
        </div>
      </Card>

      {/* Navigation Tabs */}
      <Tabs
        activeTab={activeTab}
        onChange={(tab) => setActiveTab(tab as 'overview' | 'notes' | 'tasks')}
        tabs={[
          { id: 'overview', label: 'Overview', icon: 'space_dashboard' },
          { id: 'notes', label: `Consultation Notes (${notes.length})`, icon: 'description' },
          { id: 'tasks', label: `Tasks (${tasks.length})`, icon: 'task_alt' },
        ]}
      />

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="flex flex-col gap-6">
          {/* Next Scheduled Appointment Card */}
          {nextAppointment && (
            <Card className="p-5 bg-emerald-50/60 border border-emerald-200/80 rounded-2xl flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                  <Icon name="event" size="md" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-emerald-900 uppercase tracking-wider">
                      Next Scheduled Appointment
                    </span>
                    <span className="text-xs font-mono font-bold text-emerald-800">
                      #{String(nextAppointment.tokenNumber).padStart(2, '0')}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-on-surface">
                    {formatKolkataDate(nextAppointment.start)}
                  </p>
                  {nextAppointment.reason && (
                    <p className="text-xs text-on-surface-variant mt-0.5">Reason: {nextAppointment.reason}</p>
                  )}
                </div>
              </div>
              <StatusChip
                label={formatAppointmentStatus(nextAppointment.status)}
                variant={getAppointmentStatusVariant(nextAppointment.status)}
              />
            </Card>
          )}

          {/* Consultation History with this Doctor */}
          <Card className="p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold font-headline uppercase tracking-wider text-primary">
                Consultation History
              </h3>
              <span className="text-xs text-on-surface-variant">
                {appointments.length} appointment{appointments.length === 1 ? '' : 's'} with you
              </span>
            </div>

            {apptsLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-12 w-full rounded-xl" />
                <Skeleton className="h-12 w-full rounded-xl" />
              </div>
            ) : appointments.length === 0 ? (
              <p className="text-xs text-on-surface-variant py-4 text-center">No consultation appointments recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-teal-50/50 border-b border-teal-100 text-on-surface-variant uppercase tracking-wider font-semibold">
                    <tr>
                      <th className="py-2.5 px-3">Date &amp; Time</th>
                      <th className="py-2.5 px-3">Token</th>
                      <th className="py-2.5 px-3">Type</th>
                      <th className="py-2.5 px-3">Visit Reason</th>
                      <th className="py-2.5 px-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-teal-50">
                    {appointments.map((apt) => (
                      <tr key={apt._id} className="h-12 hover:bg-teal-50/30 transition-colors">
                        <td className="py-2.5 px-3 font-semibold text-on-surface">
                          {formatKolkataDate(apt.start)}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-primary">
                          #{String(apt.tokenNumber).padStart(2, '0')}
                        </td>
                        <td className="py-2.5 px-3 text-on-surface-variant">
                          {apt.isWalkIn ? 'Walk-in' : 'Online booking'}
                        </td>
                        <td className="py-2.5 px-3 text-on-surface">
                          {apt.reason || 'General medical consultation'}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <StatusChip
                            label={formatAppointmentStatus(apt.status)}
                            variant={getAppointmentStatusVariant(apt.status)}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* Active Patient Tasks */}
          <Card className="p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold font-headline uppercase tracking-wider text-primary">
                Patient Follow-up Tasks
              </h3>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setTaskTitle(`Follow-up: ${patient.name}`);
                  setTaskModalOpen(true);
                }}
              >
                <Icon name="add" size="xs" />
                <span>Add Task</span>
              </Button>
            </div>

            {tasksLoading ? (
              <Skeleton className="h-14 w-full rounded-xl" />
            ) : tasks.length === 0 ? (
              <p className="text-xs text-on-surface-variant py-4 text-center">No active follow-up tasks for this patient.</p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {tasks.map((task) => (
                  <div
                    key={task._id}
                    className="p-3.5 rounded-xl border border-teal-100/70 bg-white flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={task.status === 'completed'}
                        onChange={() =>
                          toggleTaskMutation.mutate({
                            taskId: task._id,
                            isCompleted: task.status === 'completed',
                          })
                        }
                        className="rounded border-slate-300 text-teal-600 focus:ring-teal-500 cursor-pointer"
                        title={task.status === 'completed' ? 'Reopen task' : 'Mark task completed'}
                      />
                      <div className="min-w-0">
                        <p
                          className={`font-semibold truncate ${
                            task.status === 'completed' ? 'line-through text-on-surface-variant' : 'text-on-surface'
                          }`}
                        >
                          {task.title}
                        </p>
                        {task.description && (
                          <p className="text-[11px] text-on-surface-variant truncate">{task.description}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <StatusChip
                        label={formatTaskPriority(task.priority)}
                        variant={getTaskPriorityVariant(task.priority)}
                      />
                      <span className="text-[11px] text-on-surface-variant">
                        Due {formatKolkataDate(task.dueDate)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 2: CONSULTATION NOTES */}
      {activeTab === 'notes' && (
        <div className="flex flex-col gap-5">
          {/* Notes Filters & Actions */}
          <div className="p-4 rounded-2xl bg-white border border-teal-100/80 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="w-40">
                <Select
                  value={noteVisibilityFilter}
                  onChange={(e) => setNoteVisibilityFilter(e.target.value)}
                  aria-label="Filter notes by visibility"
                >
                  <option value="all">All Visibilities</option>
                  <option value="clinical">Private to me</option>
                  <option value="shared">Shared with patient</option>
                  <option value="internal">Internal notes</option>
                </Select>
              </div>

              <div className="w-36">
                <Select
                  value={noteStatusFilter}
                  onChange={(e) => setNoteStatusFilter(e.target.value)}
                  aria-label="Filter notes by status"
                >
                  <option value="all">All States</option>
                  <option value="finalised">Finalised only</option>
                  <option value="draft">Drafts only</option>
                </Select>
              </div>
            </div>

            <Button variant="primary" size="sm" onClick={openNewNoteEditor}>
              <Icon name="add" size="sm" />
              <span>Create Note</span>
            </Button>
          </div>

          {/* Notes Cards List */}
          {notesLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-28 w-full rounded-2xl" />
              <Skeleton className="h-28 w-full rounded-2xl" />
            </div>
          ) : filteredNotes.length === 0 ? (
            <EmptyState
              icon="description"
              title="No consultation notes found"
              description="Click 'Create Note' above to document your clinical consultation observations and treatment plans."
            />
          ) : (
            <div className="flex flex-col gap-4">
              {filteredNotes.map((note) => {
                const amendsObj = typeof note.amends === 'object' ? note.amends : null;
                const amendedByThis = notes.find(
                  (n) =>
                    (typeof n.amends === 'object' && n.amends?._id === note._id) ||
                    (typeof n.amends === 'string' && n.amends === note._id)
                );

                return (
                  <Card
                    key={note._id}
                    className="p-5 flex flex-col gap-3.5 border border-teal-100 hover:border-teal-200 transition-all shadow-xs"
                  >
                    {/* Note Card Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="text-xs font-bold uppercase tracking-wider text-primary">
                          {NOTE_VISIBILITY_LABELS[note.visibility] || note.visibility}
                        </span>
                        <StatusChip
                          label={note.isDraft ? 'Draft' : 'Finalised'}
                          variant={note.isDraft ? 'warning' : 'success'}
                        />
                        {amendsObj && (
                          <span className="text-[11px] font-medium text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-md flex items-center gap-1">
                            <Icon name="link" size="xs" />
                            <span>Amends note from {formatKolkataDate(amendsObj.createdAt || note.createdAt)}</span>
                          </span>
                        )}
                        {amendedByThis && (
                          <span className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md flex items-center gap-1">
                            <Icon name="history_edu" size="xs" />
                            <span>Amended on {formatKolkataDate(amendedByThis.createdAt)}</span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-xs text-on-surface-variant">
                        <span>{formatKolkataDate(note.createdAt)}</span>
                      </div>
                    </div>

                    {/* Note Body Text (STRICT PLAIN TEXT - NEVER RENDERED AS HTML!) */}
                    <div className="text-xs sm:text-sm font-sans text-on-surface whitespace-pre-wrap leading-relaxed select-text">
                      {note.body}
                    </div>

                    {/* Card Actions Footer */}
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100/80">
                      {note.isDraft ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditDraft(note)}
                        >
                          <Icon name="edit" size="xs" />
                          <span>Edit Draft</span>
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openCorrectionEditor(note)}
                        >
                          <Icon name="rate_review" size="xs" />
                          <span>Add Correction</span>
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: TASKS */}
      {activeTab === 'tasks' && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between p-4 rounded-2xl bg-white border border-teal-100/80 shadow-xs">
            <span className="text-xs font-semibold text-on-surface-variant">
              Clinical follow-ups and reminders for {patient.name}
            </span>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setTaskTitle(`Follow-up: ${patient.name}`);
                setTaskModalOpen(true);
              }}
            >
              <Icon name="add" size="sm" />
              <span>Create Task</span>
            </Button>
          </div>

          {tasksLoading ? (
            <Skeleton className="h-20 w-full rounded-2xl" />
          ) : tasks.length === 0 ? (
            <EmptyState
              icon="task_alt"
              title="No tasks for this patient"
              description="Click 'Create Task' above to schedule lab follow-ups or patient reviews."
            />
          ) : (
            <div className="flex flex-col gap-3">
              {tasks.map((task) => (
                <Card
                  key={task._id}
                  className="p-4 flex items-center justify-between gap-4 border border-teal-100"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={task.status === 'completed'}
                      onChange={() =>
                        toggleTaskMutation.mutate({
                          taskId: task._id,
                          isCompleted: task.status === 'completed',
                        })
                      }
                      className="rounded border-slate-300 text-teal-600 focus:ring-teal-500 cursor-pointer h-4 w-4"
                    />
                    <div className="min-w-0">
                      <p
                        className={`text-xs sm:text-sm font-bold ${
                          task.status === 'completed' ? 'line-through text-on-surface-variant' : 'text-on-surface'
                        }`}
                      >
                        {task.title}
                      </p>
                      {task.description && (
                        <p className="text-xs text-on-surface-variant mt-0.5">{task.description}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 flex-shrink-0">
                    <StatusChip
                      label={formatTaskPriority(task.priority)}
                      variant={getTaskPriorityVariant(task.priority)}
                    />
                    <span className="text-xs text-on-surface-variant">
                      Due {formatKolkataDate(task.dueDate)}
                    </span>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Consultation Notes Editor Drawer */}
      <Drawer
        isOpen={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={
          amendsNote
            ? 'Add Consultation Correction'
            : editingNote
            ? 'Edit Consultation Draft'
            : 'New Consultation Note'
        }
        description={`Clinical note documentation for ${patient.name} (${patient.patientCode})`}
        size="lg"
      >
        <DoctorNotesEditor
          patientId={patient._id}
          patientName={patient.name}
          existingNote={editingNote}
          amendsNoteId={amendsNote?._id}
          amendsNoteDate={amendsNote?.createdAt}
          allPatientNotes={notes}
          onSaved={() => {
            refetchNotes();
          }}
          onDeleted={() => {
            setEditorOpen(false);
            refetchNotes();
          }}
          onClose={() => setEditorOpen(false)}
        />
      </Drawer>

      {/* Create Follow-Up Task Modal */}
      <Modal
        isOpen={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        title="Create Follow-up Task"
        description={`Follow-up clinical task linked to ${patient.name}.`}
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createTaskMutation.mutate();
          }}
          className="flex flex-col gap-4 py-2"
        >
          <FormField label="Task Title" required>
            <Input
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="e.g. Check patient blood pressure response"
              required
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Due Date" required>
              <Input
                type="date"
                value={taskDueDate}
                onChange={(e) => setTaskDueDate(e.target.value)}
                required
              />
            </FormField>

            <FormField label="Priority" required>
              <Select
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </Select>
            </FormField>
          </div>

          <FormField label="Task Description / Instructions">
            <Textarea
              rows={3}
              value={taskDesc}
              onChange={(e) => setTaskDesc(e.target.value)}
              placeholder="Add specific instructions for this clinical follow-up..."
            />
          </FormField>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-teal-100/70 mt-2">
            <Button type="button" variant="ghost" onClick={() => setTaskModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={createTaskMutation.isPending}
              disabled={taskTitle.trim().length === 0}
            >
              Create Task
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
