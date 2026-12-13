import { useState, useEffect, useRef, useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { formatKolkataDate, getTodayKolkataString } from '../../lib/date';
import { NOTE_VISIBILITY_LABELS, NOTE_VISIBILITY_DESCRIPTIONS } from '../../lib/labels';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StatusChip } from '../../components/ui/StatusChip';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { FormField } from '../../components/ui/FormField';
import { Icon } from '../../components/ui/Icon';
import { useToast } from '../../components/ui/Toast';
import type { ConsultationNote, ApiSuccessResponse, TaskPriority } from '../../types';

export interface DoctorNotesEditorProps {
  patientId: string;
  patientName: string;
  existingNote?: ConsultationNote | null;
  appointmentId?: string;
  amendsNoteId?: string;
  amendsNoteDate?: string;
  onSaved?: (note: ConsultationNote) => void;
  onDeleted?: (noteId: string) => void;
  onClose?: () => void;
  allPatientNotes?: ConsultationNote[];
}

const TEMPLATE_HEADINGS = [
  'Complaint',
  'Findings',
  'Diagnosis',
  'Plan',
  'Follow-up',
] as const;

export function DoctorNotesEditor({
  patientId,
  patientName,
  existingNote,
  appointmentId,
  amendsNoteId,
  amendsNoteDate,
  onSaved,
  onDeleted,
  onClose,
  allPatientNotes = [],
}: DoctorNotesEditorProps) {
  const queryClient = useQueryClient();
  const { success: showToastSuccess, error: showToastError } = useToast();

  const [activeNoteId, setActiveNoteId] = useState<string | undefined>(existingNote?._id);
  const [body, setBody] = useState<string>(existingNote?.body || '');
  const [visibility, setVisibility] = useState<'clinical' | 'shared' | 'internal'>(
    existingNote?.visibility || 'clinical'
  );
  const [isDraft, setIsDraft] = useState<boolean>(existingNote?.isDraft ?? true);
  const [finalisedAt, setFinalisedAt] = useState<string | undefined>(existingNote?.finalisedAt);
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [lastAutosavedAt, setLastAutosavedAt] = useState<string | null>(null);

  // Modals state
  const [finaliseModalOpen, setFinaliseModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);

  // Follow-up task form state
  const todayKolkata = getTodayKolkataString();
  const [taskTitle, setTaskTitle] = useState(`Review consultation findings: ${patientName}`);
  const [taskDesc, setTaskDesc] = useState('');
  const [taskDueDate, setTaskDueDate] = useState(todayKolkata);
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('medium');

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const autosaveTimerRef = useRef<NodeJS.Timeout | null>(null);

  const isFinalised = !isDraft && Boolean(finalisedAt || existingNote?.finalisedAt);

  // Check if any note in the patient history amends THIS note
  const amendedByNote = allPatientNotes.find(
    (n) =>
      typeof n.amends === 'object' && n.amends?._id === activeNoteId
  ) || allPatientNotes.find(
    (n) => typeof n.amends === 'string' && n.amends === activeNoteId
  );

  // Unsaved changes browser guard
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty && !isFinalised) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty, isFinalised]);

  // 1. Save or Update Draft Mutation
  const saveDraftMutation = useMutation({
    mutationFn: async (payload: { body: string; visibility: 'clinical' | 'shared' | 'internal' }) => {
      if (activeNoteId) {
        const res = await api.patch<ApiSuccessResponse<{ note: ConsultationNote }>>(
          `/notes/${activeNoteId}`,
          { body: payload.body, visibility: payload.visibility }
        );
        return res.data.data.note;
      } else {
        const res = await api.post<ApiSuccessResponse<{ note: ConsultationNote }>>('/notes', {
          patientId,
          appointmentId: appointmentId || undefined,
          body: payload.body,
          visibility: payload.visibility,
          isDraft: true,
          amends: amendsNoteId || undefined,
        });
        return res.data.data.note;
      }
    },
    onSuccess: (savedNote) => {
      setActiveNoteId(savedNote._id);
      setIsDirty(false);
      setIsDraft(savedNote.isDraft);
      setLastAutosavedAt(new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' }));
      queryClient.invalidateQueries({ queryKey: ['notes', patientId] });
      queryClient.invalidateQueries({ queryKey: ['doctor-authored-notes'] });
      if (onSaved) onSaved(savedNote);
    },
    onError: (err) => {
      showToastError(getApiError(err).message);
    },
  });

  // 2. Finalise Mutation
  const finaliseMutation = useMutation({
    mutationFn: async () => {
      // If there are unsaved edits, save them first
      if (isDirty && activeNoteId) {
        await api.patch(`/notes/${activeNoteId}`, { body, visibility });
      } else if (!activeNoteId) {
        const createRes = await api.post<ApiSuccessResponse<{ note: ConsultationNote }>>('/notes', {
          patientId,
          appointmentId: appointmentId || undefined,
          body,
          visibility,
          isDraft: true,
          amends: amendsNoteId || undefined,
        });
        const created = createRes.data.data.note;
        setActiveNoteId(created._id);
        const finaliseRes = await api.post<ApiSuccessResponse<{ note: ConsultationNote }>>(
          `/notes/${created._id}/finalise`
        );
        return finaliseRes.data.data.note;
      }

      const res = await api.post<ApiSuccessResponse<{ note: ConsultationNote }>>(
        `/notes/${activeNoteId}/finalise`
      );
      return res.data.data.note;
    },
    onSuccess: (finalised) => {
      setIsDraft(false);
      setFinalisedAt(finalised.finalisedAt || new Date().toISOString());
      setIsDirty(false);
      setFinaliseModalOpen(false);
      showToastSuccess('Consultation note finalised and locked permanently.');
      queryClient.invalidateQueries({ queryKey: ['notes', patientId] });
      queryClient.invalidateQueries({ queryKey: ['doctor-authored-notes'] });
      if (onSaved) onSaved(finalised);
    },
    onError: (err) => {
      showToastError(getApiError(err).message);
    },
  });

  // 3. Delete Draft Mutation
  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!activeNoteId) return;
      await api.delete(`/notes/${activeNoteId}`);
    },
    onSuccess: () => {
      setDeleteModalOpen(false);
      showToastSuccess('Draft note deleted successfully.');
      queryClient.invalidateQueries({ queryKey: ['notes', patientId] });
      queryClient.invalidateQueries({ queryKey: ['doctor-authored-notes'] });
      if (onDeleted && activeNoteId) onDeleted(activeNoteId);
      if (onClose) onClose();
    },
    onError: (err) => {
      showToastError(getApiError(err).message);
    },
  });

  // 4. Create Follow-Up Task Mutation
  const createTaskMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<ApiSuccessResponse<{ task: Record<string, unknown> }>>('/tasks', {
        title: taskTitle.trim(),
        description: taskDesc.trim(),
        patientId,
        dueDate: taskDueDate,
        priority: taskPriority,
      });
      return res.data.data.task;
    },
    onSuccess: () => {
      setTaskModalOpen(false);
      showToastSuccess('Follow-up task created successfully.');
      queryClient.invalidateQueries({ queryKey: ['tasks', patientId] });
      queryClient.invalidateQueries({ queryKey: ['doctor-tasks'] });
    },
    onError: (err) => {
      showToastError(getApiError(err).message);
    },
  });

  // 5. Autosave Trigger: 5 seconds of inactivity once a draft exists
  const triggerAutosave = useCallback(
    (currentBody: string, currentVis: 'clinical' | 'shared' | 'internal') => {
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
      }
      // Autosave only if note already exists as a draft, has content, and is dirty
      if (activeNoteId && isDraft && !isFinalised && currentBody.trim().length > 0) {
        autosaveTimerRef.current = setTimeout(() => {
          saveDraftMutation.mutate({ body: currentBody, visibility: currentVis });
        }, 5000);
      }
    },
    [activeNoteId, isDraft, isFinalised, saveDraftMutation]
  );

  const handleBodyChange = (newText: string) => {
    if (newText.length > 5000) return;
    setBody(newText);
    setIsDirty(true);
    triggerAutosave(newText, visibility);
  };

  const handleInsertTemplate = (heading: string) => {
    if (isFinalised) return;
    const insertion = body.trim().length === 0 ? `${heading}:\n` : `\n\n${heading}:\n`;
    if (body.length + insertion.length <= 5000) {
      const updated = body + insertion;
      setBody(updated);
      setIsDirty(true);
      triggerAutosave(updated, visibility);
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.focus();
          textareaRef.current.scrollTop = textareaRef.current.scrollHeight;
        }
      }, 50);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Bidirectional Amendment Links */}
      {amendsNoteId && (
        <div className="p-3.5 rounded-xl bg-teal-50/80 border border-teal-200/90 text-xs text-primary flex items-center gap-2">
          <Icon name="link" size="sm" className="text-secondary" />
          <span>
            Amends consultation note from{' '}
            <strong className="font-semibold">
              {amendsNoteDate ? formatKolkataDate(amendsNoteDate) : 'previous visit'}
            </strong>
          </span>
        </div>
      )}

      {amendedByNote && (
        <div className="p-3.5 rounded-xl bg-amber-50/90 border border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Icon name="history_edu" size="sm" className="text-amber-700" />
            <span>
              This note was amended by a correction note on{' '}
              <strong className="font-semibold">{formatKolkataDate(amendedByNote.createdAt)}</strong>.
            </span>
          </div>
          <span className="text-[11px] font-mono font-bold bg-amber-100 px-2 py-0.5 rounded text-amber-800">
            Amended
          </span>
        </div>
      )}

      {/* Editor Header Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-teal-100/80 shadow-xs">
        <div className="flex items-center gap-3">
          <StatusChip
            label={isFinalised ? 'Finalised' : 'Draft'}
            variant={isFinalised ? 'success' : 'warning'}
          />
          {isDirty && !isFinalised && (
            <span className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
              Unsaved changes
            </span>
          )}
          {lastAutosavedAt && !isDirty && (
            <span className="text-xs text-on-surface-variant flex items-center gap-1">
              <Icon name="check" size="xs" className="text-secondary" />
              Autosaved at {lastAutosavedAt}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          {onClose && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (isDirty && !isFinalised) {
                  if (confirm('You have unsaved edits. Are you sure you want to close?')) {
                    onClose();
                  }
                } else {
                  onClose();
                }
              }}
            >
              Close
            </Button>
          )}

          {activeNoteId && isDraft && !isFinalised && (
            <Button
              variant="danger"
              size="sm"
              onClick={() => setDeleteModalOpen(true)}
              title="Delete draft consultation note"
            >
              <Icon name="delete" size="sm" />
              <span className="hidden sm:inline">Delete</span>
            </Button>
          )}

          {!isFinalised && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => saveDraftMutation.mutate({ body, visibility })}
                isLoading={saveDraftMutation.isPending}
                disabled={body.trim().length === 0}
              >
                <Icon name="save" size="sm" />
                <span>Save Draft</span>
              </Button>

              <Button
                variant="primary"
                size="sm"
                onClick={() => setFinaliseModalOpen(true)}
                disabled={body.trim().length === 0}
              >
                <Icon name="lock" size="sm" />
                <span>Finalise</span>
              </Button>
            </>
          )}

          {isFinalised && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setTaskModalOpen(true)}
              className="flex items-center gap-1.5"
            >
              <Icon name="add_task" size="sm" />
              <span>Create Follow-up Task</span>
            </Button>
          )}
        </div>
      </div>

      {/* Visibility Selector */}
      <Card className="p-4 bg-teal-50/40 border border-teal-100/80 rounded-2xl flex flex-col gap-2.5">
        <label className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
          <Icon name="visibility" size="sm" className="text-secondary" />
          <span>Note Visibility</span>
        </label>

        {isFinalised ? (
          <div className="flex flex-col gap-1">
            <span className="text-xs font-bold text-on-surface">
              {NOTE_VISIBILITY_LABELS[visibility]}
            </span>
            <span className="text-xs text-on-surface-variant">
              {NOTE_VISIBILITY_DESCRIPTIONS[visibility]}
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(['clinical', 'shared', 'internal'] as const).map((visKey) => {
              const isSelected = visibility === visKey;
              return (
                <button
                  key={visKey}
                  type="button"
                  onClick={() => {
                    setVisibility(visKey);
                    setIsDirty(true);
                    triggerAutosave(body, visKey);
                  }}
                  className={`p-3 text-left rounded-xl border transition-all cursor-pointer flex flex-col gap-1 ${
                    isSelected
                      ? 'bg-white border-secondary ring-2 ring-secondary/20 shadow-xs'
                      : 'bg-white/70 border-teal-100/60 hover:bg-white text-on-surface-variant'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-bold ${isSelected ? 'text-primary' : 'text-on-surface'}`}>
                      {NOTE_VISIBILITY_LABELS[visKey]}
                    </span>
                    {isSelected && <Icon name="check_circle" size="xs" className="text-secondary" />}
                  </div>
                  <span className="text-[11px] text-on-surface-variant leading-tight">
                    {NOTE_VISIBILITY_DESCRIPTIONS[visKey]}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </Card>

      {/* Clinical Template Quick Buttons (Complaint, Findings, Diagnosis, Plan, Follow-up) */}
      {!isFinalised && (
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold text-on-surface-variant">Insert Section:</span>
          {TEMPLATE_HEADINGS.map((heading) => (
            <button
              key={heading}
              type="button"
              onClick={() => handleInsertTemplate(heading)}
              className="px-2.5 py-1 text-xs font-medium rounded-lg bg-teal-50 hover:bg-teal-100/70 border border-teal-200/80 text-primary transition-colors cursor-pointer flex items-center gap-1"
            >
              <Icon name="add" size="xs" />
              <span>{heading}</span>
            </button>
          ))}
        </div>
      )}

      {/* Main Text Editor (Plain Text Only, 5000 character limit) */}
      <div className="flex flex-col gap-1.5">
        <div className="relative">
          <textarea
            ref={textareaRef}
            rows={12}
            value={body}
            readOnly={isFinalised}
            disabled={isFinalised}
            onChange={(e) => handleBodyChange(e.target.value)}
            placeholder={
              isFinalised
                ? 'Finalised consultation record.'
                : 'Write clinical observations, examination findings, differential diagnosis, and management plan...'
            }
            className={`w-full p-4 rounded-2xl text-xs sm:text-sm font-sans leading-relaxed border transition-all resize-y outline-none ${
              isFinalised
                ? 'bg-slate-50 text-on-surface border-slate-200 cursor-not-allowed select-text'
                : 'bg-white text-on-surface border-teal-100/80 focus:border-secondary focus:ring-2 focus:ring-secondary/20'
            }`}
          />
        </div>

        {/* Character Count & Security Assurance */}
        <div className="flex items-center justify-between text-xs text-on-surface-variant px-1">
          <span className="flex items-center gap-1.5">
            <Icon name="security" size="xs" className="text-secondary" />
            <span>Strict plain text • Stored securely with audit logging</span>
          </span>
          <span
            className={`font-mono font-semibold ${
              body.length > 4800 ? 'text-amber-700' : 'text-on-surface-variant'
            }`}
          >
            {body.length} / 5000 characters
          </span>
        </div>
      </div>

      {/* Finalise Confirmation Modal */}
      <ConfirmModal
        isOpen={finaliseModalOpen}
        onClose={() => setFinaliseModalOpen(false)}
        onConfirm={() => finaliseMutation.mutate()}
        title="Finalise Consultation Note"
        confirmLabel="Finalise & Lock Note"
        confirmVariant="primary"
        isLoading={finaliseMutation.isPending}
      >
        <div className="space-y-2">
          <p className="text-xs text-on-surface font-semibold leading-relaxed">
            Finalising this consultation note will lock it permanently.
          </p>
          <p className="text-xs text-on-surface-variant leading-relaxed">
            Once finalised, the note cannot be edited or deleted. If medical details need amendment in the future, you can add an official correction note linked to this record.
          </p>
        </div>
      </ConfirmModal>

      {/* Delete Confirmation Modal (Drafts Only) */}
      <ConfirmModal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
        title="Delete Draft Note"
        confirmLabel="Delete Draft"
        confirmVariant="danger"
        isLoading={deleteMutation.isPending}
      >
        <p className="text-xs text-on-surface-variant leading-relaxed">
          Are you sure you want to permanently delete this unfinalised draft? This action cannot be undone.
        </p>
      </ConfirmModal>

      {/* Create Follow-Up Task Modal */}
      <Modal
        isOpen={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        title="Create Follow-up Task"
        description={`Follow-up clinical task linked to ${patientName}.`}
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
              placeholder="e.g. Call patient to check blood pressure response"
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
