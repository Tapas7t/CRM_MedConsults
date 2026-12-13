import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { formatKolkataDate, getTodayKolkataString } from '../../lib/date';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { Card } from '../../components/ui/Card';
import { Tabs } from '../../components/ui/Tabs';
import { Modal } from '../../components/ui/Modal';
import { FormField } from '../../components/ui/FormField';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusChip, getTaskPriorityVariant } from '../../components/ui/StatusChip';
import { RowActions } from '../../components/ui/RowActions';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { Icon } from '../../components/ui/Icon';
import { formatTaskPriority } from '../../lib/labels';
import { useToast } from '../../components/ui/Toast';
import { useAuth } from '../../auth/AuthContext';
import type { TaskItem, TaskPriority, ApiSuccessResponse, PatientRecord } from '../../types';

export function DoctorTasksPage() {
  useDocumentMeta(
    'Doctor Tasks & Follow-ups',
    'Personal clinical follow-up reminders, patient reviews, and action items.'
  );

  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { success: showToastSuccess, error: showToastError } = useToast();
  const todayKolkata = getTodayKolkataString();

  const [activeTab, setActiveTab] = useState<'today' | 'upcoming' | 'overdue' | 'completed'>('today');
  const [priorityFilter, setPriorityFilter] = useState<string>('');

  // Modals state
  const [newTaskOpen, setNewTaskOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<TaskItem | null>(null);

  // New task form state
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newDueDate, setNewDueDate] = useState(todayKolkata);
  const [newPriority, setNewPriority] = useState<TaskPriority>('medium');
  const [newPatientId, setNewPatientId] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Edit task form state
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editDueDate, setEditDueDate] = useState('');
  const [editPriority, setEditPriority] = useState<TaskPriority>('medium');
  const [editError, setEditError] = useState<string | null>(null);

  // 1. Fetch Doctor's Own Patients (for task association)
  const { data: patientsData } = useQuery({
    queryKey: ['doctor-me-patients'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ patients: PatientRecord[] }>>('/doctors/me/patients');
      return res.data.data.patients || [];
    },
  });

  const patientOptions = (patientsData || []).map((p) => ({
    value: p._id,
    label: `${p.name} (${p.patientCode || p.phone})`,
  }));

  // 2. Fetch Tasks for active tab (backend restricts to doctor's own tasks)
  const {
    data: tasks = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['doctor-tasks', activeTab, priorityFilter],
    queryFn: async () => {
      const params: Record<string, string | number> = { tab: activeTab, limit: 50 };
      if (priorityFilter) params.priority = priorityFilter;
      const res = await api.get<ApiSuccessResponse<{ tasks: TaskItem[] }>>('/tasks', { params });
      return res.data.data.tasks || [];
    },
  });

  // 2.1 Fetch tab counts
  const { data: tabCounts = { today: 0, upcoming: 0, overdue: 0, completed: 0 } } = useQuery({
    queryKey: ['doctor-task-tab-counts'],
    queryFn: async () => {
      const [todayRes, upcomingRes, overdueRes, completedRes] = await Promise.all([
        api.get<ApiSuccessResponse<{ pagination?: { total?: number } }>>('/tasks?tab=today&limit=1'),
        api.get<ApiSuccessResponse<{ pagination?: { total?: number } }>>('/tasks?tab=upcoming&limit=1'),
        api.get<ApiSuccessResponse<{ pagination?: { total?: number } }>>('/tasks?tab=overdue&limit=1'),
        api.get<ApiSuccessResponse<{ pagination?: { total?: number } }>>('/tasks?tab=completed&limit=1'),
      ]);
      return {
        today: todayRes.data.data?.pagination?.total ?? 0,
        upcoming: upcomingRes.data.data?.pagination?.total ?? 0,
        overdue: overdueRes.data.data?.pagination?.total ?? 0,
        completed: completedRes.data.data?.pagination?.total ?? 0,
      };
    },
  });

  // 3. Toggle Complete / Reopen Mutation (Optimistic)
  const toggleMutation = useMutation({
    mutationFn: async ({ taskId, isCompleted }: { taskId: string; isCompleted: boolean }) => {
      const endpoint = isCompleted ? `/tasks/${taskId}/reopen` : `/tasks/${taskId}/complete`;
      const res = await api.post<ApiSuccessResponse<{ task: TaskItem }>>(endpoint);
      return res.data.data.task;
    },
    onMutate: async ({ taskId, isCompleted }) => {
      await queryClient.cancelQueries({ queryKey: ['doctor-tasks', activeTab, priorityFilter] });
      const previous = queryClient.getQueryData<TaskItem[]>(['doctor-tasks', activeTab, priorityFilter]);
      if (previous) {
        queryClient.setQueryData<TaskItem[]>(['doctor-tasks', activeTab, priorityFilter], (old = []) =>
          old.map((t) =>
            t._id === taskId
              ? { ...t, status: isCompleted ? 'pending' : 'completed' }
              : t
          )
        );
      }
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['doctor-tasks', activeTab, priorityFilter], context.previous);
      }
      showToastError('Failed to update task status');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['doctor-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['doctor-task-tab-counts'] });
    },
  });

  // 4. Create Task Mutation
  const createTaskMutation = useMutation({
    mutationFn: async () => {
      setFormError(null);
      if (!newTitle.trim()) {
        throw new Error('Task title is required');
      }
      if (!newPatientId) {
        throw new Error('Please select a patient for this clinical task');
      }

      const res = await api.post<ApiSuccessResponse<{ task: TaskItem }>>('/tasks', {
        title: newTitle.trim(),
        description: newDesc.trim() || undefined,
        dueDate: newDueDate,
        priority: newPriority,
        patientId: newPatientId,
        assignedTo: user?._id,
      });
      return res.data.data.task;
    },
    onSuccess: () => {
      showToastSuccess('Task created', 'Clinical follow-up task has been scheduled.');
      setNewTaskOpen(false);
      setNewTitle('');
      setNewDesc('');
      setNewDueDate(todayKolkata);
      setNewPriority('medium');
      setNewPatientId('');
      queryClient.invalidateQueries({ queryKey: ['doctor-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['doctor-task-tab-counts'] });
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setFormError(apiErr.message);
    },
  });

  // 5. Update Task Mutation
  const updateTaskMutation = useMutation({
    mutationFn: async () => {
      if (!selectedTask) return;
      setEditError(null);
      if (!editTitle.trim()) {
        throw new Error('Task title is required');
      }

      const res = await api.patch<ApiSuccessResponse<{ task: TaskItem }>>(`/tasks/${selectedTask._id}`, {
        title: editTitle.trim(),
        description: editDesc.trim() || undefined,
        dueDate: editDueDate,
        priority: editPriority,
      });
      return res.data.data.task;
    },
    onSuccess: () => {
      showToastSuccess('Task updated', 'Changes have been saved.');
      setSelectedTask(null);
      queryClient.invalidateQueries({ queryKey: ['doctor-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['doctor-task-tab-counts'] });
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setEditError(apiErr.message);
    },
  });

  // 6. Delete Task Mutation
  const deleteTaskMutation = useMutation({
    mutationFn: async (taskId: string) => {
      await api.delete(`/tasks/${taskId}`);
    },
    onSuccess: () => {
      showToastSuccess('Task deleted', 'The task has been removed.');
      setTaskToDelete(null);
      queryClient.invalidateQueries({ queryKey: ['doctor-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['doctor-task-tab-counts'] });
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      showToastError('Delete failed', apiErr.message);
    },
  });

  const openEditModal = (task: TaskItem) => {
    setSelectedTask(task);
    setEditTitle(task.title);
    setEditDesc(task.description || '');
    setEditDueDate(
      new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date(task.dueDate))
    );
    setEditPriority(task.priority);
    setEditError(null);
  };

  return (
    <div className="flex flex-col gap-6 pb-12">
      {/* Page Header */}
      <PageHeader
        title="Tasks"
        subtitle="Personal follow-up reminders, patient reviews, and clinical action items."
        breadcrumbs={[
          { label: 'Doctor', href: '/doctor' },
          { label: 'Tasks' },
        ]}
        actions={
          <Button
            variant="primary"
            onClick={() => {
              setFormError(null);
              setNewTaskOpen(true);
            }}
            data-testid="create-task-btn"
          >
            <Icon name="add" size="sm" />
            <span>Create Task</span>
          </Button>
        }
      />

      {/* Tabs and Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-teal-100/70 shadow-xs">
        <Tabs
          variant="pill"
          tabs={[
            { id: 'today', label: `Today (${tabCounts.today})` },
            { id: 'upcoming', label: `Upcoming (${tabCounts.upcoming})` },
            { id: 'overdue', label: `Overdue (${tabCounts.overdue})` },
            { id: 'completed', label: `Completed (${tabCounts.completed})` },
          ]}
          activeTab={activeTab}
          onChange={(id) => setActiveTab(id as 'today' | 'upcoming' | 'overdue' | 'completed')}
        />

        <div className="w-48">
          <Select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            options={[
              { value: '', label: 'All Priorities' },
              { value: 'high', label: 'High Priority' },
              { value: 'medium', label: 'Medium Priority' },
              { value: 'low', label: 'Low Priority' },
            ]}
          />
        </div>
      </div>

      {/* Task List Content */}
      {isLoading ? (
        <Card className="p-6 space-y-4">
          <Skeleton className="h-16 w-full rounded-2xl" />
          <Skeleton className="h-16 w-full rounded-2xl" />
          <Skeleton className="h-16 w-full rounded-2xl" />
        </Card>
      ) : isError ? (
        <Card className="p-6 text-center text-rose-700 bg-rose-50 border border-rose-200">
          <p className="text-sm font-semibold">Failed to load tasks.</p>
          <Button variant="outline" size="sm" onClick={() => refetch()} className="mt-3">
            Retry
          </Button>
        </Card>
      ) : tasks.length === 0 ? (
        <EmptyState
          title={`No ${activeTab} tasks`}
          description={
            activeTab === 'completed'
              ? 'Completed clinical tasks will appear here for your historical records.'
              : 'You have no pending clinical follow-up tasks in this category.'
          }
          icon="task_alt"
        />
      ) : (
        <div className="flex flex-col gap-3">
          {tasks.map((task) => {
            const isCompleted = task.status === 'completed';
            const patientName =
              task.patientId && typeof task.patientId === 'object'
                ? task.patientId.name
                : null;

            return (
              <div
                key={task._id}
                data-testid={`task-item-${task._id}`}
                className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                  isCompleted
                    ? 'bg-slate-50/60 border-slate-200 opacity-70'
                    : 'bg-white border-teal-100 hover:border-teal-200 shadow-xs'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <button
                    type="button"
                    onClick={() =>
                      toggleMutation.mutate({ taskId: task._id, isCompleted })
                    }
                    className="mt-0.5 text-secondary hover:text-primary transition-colors focus:outline-none"
                    aria-label={isCompleted ? 'Mark task open' : 'Mark task completed'}
                  >
                    <Icon
                      name={isCompleted ? 'check_circle' : 'radio_button_unchecked'}
                      size="lg"
                      className={isCompleted ? 'text-emerald-600' : 'text-slate-400'}
                    />
                  </button>

                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-sm font-bold truncate ${
                          isCompleted ? 'line-through text-on-surface-variant' : 'text-on-surface'
                        }`}
                      >
                        {task.title}
                      </span>
                      <StatusChip
                        label={formatTaskPriority(task.priority)}
                        variant={getTaskPriorityVariant(task.priority)}
                      />
                    </div>

                    {task.description && (
                      <p className="text-xs text-on-surface-variant mt-0.5 line-clamp-2">
                        {task.description}
                      </p>
                    )}

                    <div className="flex items-center gap-3 text-[11px] text-on-surface-variant mt-1.5 flex-wrap">
                      <span>Due: {formatKolkataDate(task.dueDate)}</span>
                      {patientName && (
                        <span className="flex items-center gap-1 text-teal-700 font-medium">
                          <Icon name="person" size="xs" />
                          <span>Patient: {patientName}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                  <RowActions
                    primaryAction={{
                      label: isCompleted ? 'Reopen' : 'Done',
                      icon: isCompleted ? 'replay' : 'check',
                      onClick: () =>
                        toggleMutation.mutate({ taskId: task._id, isCompleted }),
                    }}
                    secondaryActions={[
                      {
                        label: 'Edit Task',
                        icon: 'edit',
                        onClick: () => openEditModal(task),
                      },
                      {
                        label: 'Delete Task',
                        icon: 'delete',
                        destructive: true,
                        onClick: () => setTaskToDelete(task),
                      },
                    ]}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Task Modal */}
      <Modal
        isOpen={newTaskOpen}
        onClose={() => setNewTaskOpen(false)}
        title="Create Clinical Task"
        description="Schedule a follow-up or diagnostic review task for one of your patients."
        footer={
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setNewTaskOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={createTaskMutation.isPending}
              onClick={() => createTaskMutation.mutate()}
            >
              Create Task
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4 py-2">
          {formError && (
            <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 p-2.5 rounded-xl font-medium">
              {formError}
            </p>
          )}

          <FormField label="Task Title *" required>
            <Input
              placeholder="e.g. Follow-up on post-op audiometry report"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
          </FormField>

          <FormField label="Assigned Patient *" required hint="Doctors can create tasks for their own patients">
            <Select
              value={newPatientId}
              onChange={(e) => setNewPatientId(e.target.value)}
              options={
                patientOptions.length > 0
                  ? [{ value: '', label: 'Select a patient...' }, ...patientOptions]
                  : [{ value: '', label: 'No patients found under your care' }]
              }
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Due Date *">
              <input
                type="date"
                min={todayKolkata}
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-teal-200 text-sm focus:ring-2 focus:ring-teal-400 outline-none"
              />
            </FormField>

            <FormField label="Priority">
              <Select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
                options={[
                  { value: 'medium', label: 'Medium Priority' },
                  { value: 'high', label: 'High Priority' },
                  { value: 'low', label: 'Low Priority' },
                ]}
              />
            </FormField>
          </div>

          <FormField label="Assignee (Fixed to Self)">
            <Input value={user?.name || 'Dr. Medical Consultant'} disabled className="bg-slate-50 cursor-not-allowed" />
          </FormField>

          <FormField label="Clinical Notes / Description">
            <Textarea
              placeholder="Provide clinical details, lab parameters, or instructions..."
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              rows={3}
            />
          </FormField>
        </div>
      </Modal>

      {/* Edit Task Modal */}
      <Modal
        isOpen={Boolean(selectedTask)}
        onClose={() => setSelectedTask(null)}
        title="Edit Clinical Task"
        footer={
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setSelectedTask(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={updateTaskMutation.isPending}
              onClick={() => updateTaskMutation.mutate()}
            >
              Save Changes
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4 py-2">
          {editError && (
            <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 p-2.5 rounded-xl font-medium">
              {editError}
            </p>
          )}

          <FormField label="Task Title *" required>
            <Input
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Due Date *">
              <input
                type="date"
                value={editDueDate}
                onChange={(e) => setEditDueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-teal-200 text-sm focus:ring-2 focus:ring-teal-400 outline-none"
              />
            </FormField>

            <FormField label="Priority">
              <Select
                value={editPriority}
                onChange={(e) => setEditPriority(e.target.value as TaskPriority)}
                options={[
                  { value: 'medium', label: 'Medium Priority' },
                  { value: 'high', label: 'High Priority' },
                  { value: 'low', label: 'Low Priority' },
                ]}
              />
            </FormField>
          </div>

          <FormField label="Clinical Notes / Description">
            <Textarea
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              rows={3}
            />
          </FormField>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(taskToDelete)}
        onClose={() => setTaskToDelete(null)}
        onConfirm={() => {
          if (taskToDelete) deleteTaskMutation.mutate(taskToDelete._id);
        }}
        title="Delete Task?"
        description={`Are you sure you want to delete "${taskToDelete?.title}"? This action cannot be undone.`}
        confirmLabel="Delete Task"
        confirmVariant="danger"
        isLoading={deleteTaskMutation.isPending}
      />
    </div>
  );
}
