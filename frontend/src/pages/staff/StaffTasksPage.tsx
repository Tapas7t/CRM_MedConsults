import { useState } from 'react';
import { Link } from 'react-router-dom';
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
import { Avatar } from '../../components/ui/Avatar';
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
import type { TaskItem, TaskPriority, ApiSuccessResponse } from '../../types';

export function StaffTasksPage() {
  useDocumentMeta(
    'Staff Tasks & Follow-ups',
    'Organize patient follow-up calls, lab reminders, and administrative task assignments.'
  );

  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { success: showToastSuccess, error: showToastError } = useToast();
  const todayKolkata = getTodayKolkataString();
  const [mountTimeMs] = useState(() => Date.now());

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
  const [formError, setFormError] = useState<string | null>(null);

  // Edit task form state
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editDueDate, setEditDueDate] = useState('');
  const [editPriority, setEditPriority] = useState<TaskPriority>('medium');
  const [editError, setEditError] = useState<string | null>(null);

  // 1. Fetch Tasks for active tab
  const {
    data: tasks = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['tasks', activeTab, priorityFilter],
    queryFn: async () => {
      const params: Record<string, string | number> = { tab: activeTab, limit: 50 };
      if (priorityFilter) params.priority = priorityFilter;
      const res = await api.get<ApiSuccessResponse<{ tasks: TaskItem[] }>>('/tasks', { params });
      return res.data.data.tasks || [];
    },
  });

  // 1.1 Fetch tab counts
  const { data: tabCounts = { today: 0, upcoming: 0, overdue: 0, completed: 0 } } = useQuery({
    queryKey: ['task-tab-counts'],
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

  // 2. Toggle Task Complete / Reopen Mutation (Optimistic)
  const toggleMutation = useMutation({
    mutationFn: async ({ taskId, isCompleted }: { taskId: string; isCompleted: boolean }) => {
      const endpoint = isCompleted ? `/tasks/${taskId}/reopen` : `/tasks/${taskId}/complete`;
      const res = await api.post<ApiSuccessResponse<{ task: TaskItem }>>(endpoint);
      return res.data.data.task;
    },
    onMutate: async ({ taskId, isCompleted }) => {
      await queryClient.cancelQueries({ queryKey: ['tasks', activeTab, priorityFilter] });
      const previous = queryClient.getQueryData<TaskItem[]>(['tasks', activeTab, priorityFilter]);
      if (previous) {
        queryClient.setQueryData<TaskItem[]>(['tasks', activeTab, priorityFilter], (old = []) =>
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
        queryClient.setQueryData(['tasks', activeTab, priorityFilter], context.previous);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['task-tab-counts'] });
      queryClient.invalidateQueries({ queryKey: ['tasks-due-today'] });
    },
  });

  // 3. Create Task Mutation
  const createTaskMutation = useMutation({
    mutationFn: async () => {
      setFormError(null);
      if (!newTitle.trim()) throw new Error('Task title is required.');
      if (!newDueDate) throw new Error('Due date is required.');

      const payload: Record<string, string | undefined> = {
        title: newTitle.trim(),
        description: newDesc.trim() || undefined,
        dueDate: newDueDate,
        priority: newPriority,
      };
      if (user?._id) {
        payload.assignedTo = user._id;
      }

      const res = await api.post<ApiSuccessResponse<{ task: TaskItem }>>('/tasks', payload);
      return res.data.data.task;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['task-tab-counts'] });
      queryClient.invalidateQueries({ queryKey: ['tasks-due-today'] });
      setNewTaskOpen(false);
      setNewTitle('');
      setNewDesc('');
      setNewDueDate(todayKolkata);
      setNewPriority('medium');
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setFormError(apiErr.message);
    },
  });

  // 4. Edit Task Mutation
  const editTaskMutation = useMutation({
    mutationFn: async () => {
      setEditError(null);
      if (!selectedTask) return;
      if (!editTitle.trim()) throw new Error('Title cannot be empty.');
      const res = await api.patch<ApiSuccessResponse<{ task: TaskItem }>>(`/tasks/${selectedTask._id}`, {
        title: editTitle.trim(),
        description: editDesc.trim() || undefined,
        dueDate: editDueDate,
        priority: editPriority,
      });
      return res.data.data.task;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['task-tab-counts'] });
      queryClient.invalidateQueries({ queryKey: ['tasks-due-today'] });
      setSelectedTask(null);
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setEditError(apiErr.message);
    },
  });

  // 5. Delete Task Mutation
  const deleteTaskMutation = useMutation({
    mutationFn: async (taskId: string) => {
      await api.delete(`/tasks/${taskId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['task-tab-counts'] });
      queryClient.invalidateQueries({ queryKey: ['tasks-due-today'] });
      setTaskToDelete(null);
      setSelectedTask(null);
      showToastSuccess('Task deleted successfully');
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      showToastError(apiErr.message);
    },
  });

  // Open Edit Task Modal
  const openEditTask = (task: TaskItem) => {
    setSelectedTask(task);
    setEditTitle(task.title);
    setEditDesc(task.description || '');
    setEditDueDate(task.dueDate ? task.dueDate.substring(0, 10) : todayKolkata);
    setEditPriority(task.priority);
    setEditError(null);
  };

  return (
    <div className="flex flex-col gap-6 pb-12">
      <PageHeader
        title="Tasks"
        subtitle="Manage daily front-desk follow-up calls, patient enquiries, and administrative reminders."
        actions={
          <Button
            variant="primary"
            onClick={() => setNewTaskOpen(true)}
            leftIcon={<Icon name="add_task" size="sm" />}
          >
            New Task
          </Button>
        }
      />

      {/* Tabs & Priority Filter */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <Tabs
          tabs={[
            { id: 'today', label: `Today ${tabCounts.today}`, icon: 'today' },
            { id: 'upcoming', label: `Upcoming ${tabCounts.upcoming}`, icon: 'event_upcoming' },
            { id: 'overdue', label: `Overdue ${tabCounts.overdue}`, icon: 'warning' },
            { id: 'completed', label: `Completed ${tabCounts.completed}`, icon: 'check_circle' },
          ]}
          activeTab={activeTab}
          onChange={(tab) => setActiveTab(tab as 'today' | 'upcoming' | 'overdue' | 'completed')}
        />

        <div className="w-full sm:w-48">
          <Select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            aria-label="Filter tasks by priority"
          >
            <option value="">All Priorities</option>
            <option value="high">High Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="low">Low Priority</option>
          </Select>
        </div>
      </div>

      {/* Tasks List Card */}
      <Card padding="none" className="overflow-hidden bg-white/90 backdrop-blur-sm border border-teal-100/80 rounded-2xl shadow-sm">
        {isLoading ? (
          <div className="p-6 flex flex-col gap-3">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} variant="rectangular" height="52px" className="rounded-xl" />
            ))}
          </div>
        ) : isError ? (
          <div className="p-8 text-center flex flex-col items-center gap-2">
            <span className="material-symbols-outlined text-error text-3xl">error</span>
            <p className="text-xs text-on-surface-variant">Unable to load tasks.</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        ) : tasks.length === 0 ? (
          <EmptyState
            icon="task_alt"
            title={`No ${activeTab} tasks found`}
            description="All administrative callbacks and action items for this view are up to date."
          />
        ) : (
          <div className="divide-y divide-teal-50">
            {tasks.map((task) => {
              const isDone = task.status === 'completed';
              const isOverdue =
                !isDone && task.dueDate && new Date(task.dueDate).getTime() < mountTimeMs - 86400000;

              const patientObj = typeof task.patientId === 'object' ? task.patientId : null;
              const leadObj = typeof task.leadId === 'object' ? task.leadId : null;
              const assigneeName =
                typeof task.assignedTo === 'object' ? task.assignedTo.name : 'Staff Member';

              return (
                <div
                  key={task._id}
                  className={`p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition-colors ${
                    isDone ? 'opacity-60 bg-slate-50/50' : 'hover:bg-teal-50/20'
                  }`}
                >
                  <div className="flex items-start gap-3.5 flex-1">
                    <input
                      type="checkbox"
                      checked={isDone}
                      onChange={() =>
                        toggleMutation.mutate({
                          taskId: task._id,
                          isCompleted: isDone,
                        })
                      }
                      className="mt-1 rounded text-primary focus:ring-teal-500 w-4 h-4 cursor-pointer"
                    />

                    <div className="flex flex-col gap-1">
                      <span
                        onClick={() => openEditTask(task)}
                        className={`text-xs font-bold text-on-surface hover:text-primary cursor-pointer ${
                          isDone ? 'line-through text-on-surface-variant/60' : ''
                        }`}
                      >
                        {task.title}
                      </span>

                      {task.description && (
                        <p
                          className="text-[11px] text-on-surface-variant line-clamp-1 truncate max-w-md"
                          title={task.description}
                        >
                          {task.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 text-[10px] text-on-surface-variant mt-0.5">
                        <span className={isOverdue ? 'text-error font-bold' : ''}>
                          Due: {formatKolkataDate(task.dueDate, { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '')}
                        </span>

                        {patientObj && (
                          <>
                            <span>•</span>
                            <Link
                              to={`/staff/patients/${patientObj._id}`}
                              className="text-secondary font-bold hover:underline"
                            >
                              Patient: {patientObj.name}
                            </Link>
                          </>
                        )}

                        {leadObj && (
                          <>
                            <span>•</span>
                            <Link
                              to="/staff/leads"
                              className="text-secondary font-bold hover:underline"
                            >
                              Lead: {leadObj.name}
                            </Link>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                    <StatusChip
                      label={formatTaskPriority(task.priority)}
                      variant={getTaskPriorityVariant(task.priority)}
                      size="sm"
                    />

                    <div className="flex items-center gap-1.5" title={`Assigned to ${assigneeName}`}>
                      <Avatar name={assigneeName} size="sm" />
                    </div>

                    <RowActions
                      primaryAction={{
                        label: 'Edit',
                        onClick: () => openEditTask(task),
                        variant: 'ghost',
                      }}
                      secondaryActions={[
                        {
                          label: 'Delete',
                          destructive: true,
                          onClick: () => setTaskToDelete(task),
                        },
                      ]}
                      moreAriaLabel={`Actions for task ${task.title}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* New Task Modal */}
      <Modal
        isOpen={newTaskOpen}
        onClose={() => setNewTaskOpen(false)}
        title="Add Follow-up Task"
        description="Assign a reminder or administrative checklist item."
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createTaskMutation.mutate();
          }}
          className="flex flex-col gap-4 py-2"
        >
          {formError && (
            <p className="text-xs text-error bg-error-container/20 p-2.5 rounded-lg">{formError}</p>
          )}

          <FormField label="Task Title" htmlFor="new-task-title" required>
            <Input
              id="new-task-title"
              placeholder="e.g. Call patient to confirm blood test report collection"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              required
            />
          </FormField>

          <FormField label="Description (Optional)" htmlFor="new-task-desc">
            <Textarea
              id="new-task-desc"
              rows={3}
              placeholder="Provide background context or specific instructions for this callback."
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <FormField label="Due Date" htmlFor="new-task-due" required>
              <Input
                id="new-task-due"
                type="date"
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
                required
              />
            </FormField>

            <FormField label="Priority" htmlFor="new-task-priority">
              <Select
                id="new-task-priority"
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </Select>
            </FormField>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button variant="ghost" onClick={() => setNewTaskOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={createTaskMutation.isPending}
              disabled={!newTitle.trim() || !newDueDate}
            >
              Create Task
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Task Modal */}
      {selectedTask && (
        <Modal
          isOpen={Boolean(selectedTask)}
          onClose={() => setSelectedTask(null)}
          title="Edit Task"
          description="Update task details, due date, or priority."
          size="md"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              editTaskMutation.mutate();
            }}
            className="flex flex-col gap-4 py-2"
          >
            {editError && (
              <p className="text-xs text-error bg-error-container/20 p-2.5 rounded-lg">{editError}</p>
            )}

            <FormField label="Task Title" htmlFor="edit-task-title" required>
              <Input
                id="edit-task-title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                required
              />
            </FormField>

            <FormField label="Description" htmlFor="edit-task-desc">
              <Textarea
                id="edit-task-desc"
                rows={3}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
              />
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <FormField label="Due Date" htmlFor="edit-task-due" required>
                <Input
                  id="edit-task-due"
                  type="date"
                  value={editDueDate}
                  onChange={(e) => setEditDueDate(e.target.value)}
                  required
                />
              </FormField>

              <FormField label="Priority" htmlFor="edit-task-priority">
                <Select
                  id="edit-task-priority"
                  value={editPriority}
                  onChange={(e) => setEditPriority(e.target.value as TaskPriority)}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </Select>
              </FormField>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => {
                  const taskToDel = selectedTask;
                  setSelectedTask(null);
                  setTaskToDelete(taskToDel);
                }}
                leftIcon={<span className="material-symbols-outlined text-[16px]">delete</span>}
              >
                Delete Task
              </Button>

              <div className="flex items-center gap-2">
                <Button variant="ghost" onClick={() => setSelectedTask(null)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  isLoading={editTaskMutation.isPending}
                  disabled={!editTitle.trim()}
                >
                  Save Changes
                </Button>
              </div>
            </div>
          </form>
        </Modal>
      )}

      {/* Delete Task Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(taskToDelete)}
        onClose={() => setTaskToDelete(null)}
        onConfirm={() => {
          if (taskToDelete) deleteTaskMutation.mutate(taskToDelete._id);
        }}
        title="Delete Task"
        description={`Are you sure you want to delete this task: "${taskToDelete?.title}"? This action will remove it from all task lists.`}
        confirmLabel="Delete Task"
        confirmVariant="danger"
        isLoading={deleteTaskMutation.isPending}
      />
    </div>
  );
}
