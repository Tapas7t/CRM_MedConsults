import { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { getRelativeTime } from '../../lib/date';
import { useToast } from '../../components/ui/Toast';
import { useAuth } from '../../auth/AuthContext';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';
import { Modal } from '../../components/ui/Modal';
import { FormField } from '../../components/ui/FormField';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { Pagination } from '../../components/ui/Pagination';
import { NewLeadModal } from './NewLeadModal';
import type {
  Lead,
  LeadStage,
  LeadBoard,
  ActivityItem,
  ApiSuccessResponse,
} from '../../types';

export const STAGES: Array<{
  id: LeadStage;
  title: string;
  color: string;
  dotColor: string;
  isSystem?: boolean;
  _id?: string;
}> = [
  { id: 'new', title: 'New', color: 'border-blue-200 bg-blue-50/20 text-blue-900', dotColor: 'var(--color-primary)', isSystem: true },
  { id: 'contacted', title: 'Contacted', color: 'border-teal-200 bg-teal-50/20 text-teal-900', dotColor: 'var(--color-secondary)', isSystem: true },
  { id: 'consultation_booked', title: 'Consultation Booked', color: 'border-emerald-200 bg-emerald-50/20 text-emerald-900', dotColor: 'var(--color-secondary)', isSystem: true },
  { id: 'consulted', title: 'Consulted', color: 'border-purple-200 bg-purple-50/20 text-purple-900', dotColor: 'var(--color-tertiary)', isSystem: true },
  { id: 'follow_up', title: 'Follow-up', color: 'border-amber-200 bg-amber-50/20 text-amber-900', dotColor: 'var(--color-secondary-fixed-dim)', isSystem: true },
  { id: 'closed', title: 'Closed', color: 'border-emerald-300 bg-emerald-100/30 text-emerald-950', dotColor: 'var(--color-primary)', isSystem: true },
  { id: 'lost', title: 'Lost', color: 'border-red-200 bg-red-50/20 text-red-900', dotColor: 'var(--color-error)', isSystem: true },
];

const STAGE_COLOR_PRESETS = [
  { cssColor: 'var(--color-secondary)', name: 'Mint' },
  { cssColor: 'var(--color-tertiary)', name: 'Teal' },
  { cssColor: 'var(--color-primary)', name: 'Deep Teal' },
  { cssColor: 'var(--color-secondary-fixed-dim)', name: 'Soft Mint' },
  { cssColor: 'var(--color-on-surface-variant)', name: 'Slate' },
  { cssColor: 'var(--color-outline)', name: 'Muted' },
  { cssColor: 'var(--color-error)', name: 'Alert' },
] as const;

function resolveColorToHex(cssColor: string): string | undefined {
  if (typeof window === 'undefined' || typeof document === 'undefined') return undefined;
  const el = document.createElement('span');
  el.style.color = cssColor;
  document.body.appendChild(el);
  const computed = window.getComputedStyle(el).color;
  document.body.removeChild(el);
  const match = computed.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
  if (!match) return undefined;
  return (
    '#' +
    [match[1], match[2], match[3]]
      .map((n) => Number(n).toString(16).padStart(2, '0'))
      .join('')
  );
}

export function StaffLeadsPage() {
  useDocumentMeta(
    'Leads Pipeline',
    'Track patient inquiries, intake sources, and consultation conversion stages.'
  );

  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  // View state synced with URL: 'board' or 'list'
  const urlView = searchParams.get('view');
  const viewMode: 'board' | 'list' = urlView === 'list' ? 'list' : 'board';

  // Dynamic Pipeline Stages
  const { data: dynamicStages } = useQuery({
    queryKey: ['leads-stages'],
    queryFn: async () => {
      try {
        const res = await api.get<ApiSuccessResponse<{ stages: Array<{ _id?: string; key: string; title: string; dotColor: string; order: number; isSystem?: boolean }> }>>('/leads/stages');
        return res.data?.data?.stages || [];
      } catch {
        return [];
      }
    },
    staleTime: 60000,
  });

  const stagesList = useMemo(() => {
    if (dynamicStages && dynamicStages.length > 0) {
      return dynamicStages.map((s) => ({
        id: s.key,
        title: s.title,
        color: 'border-teal-200 bg-teal-50/20 text-teal-900',
        dotColor: s.dotColor || 'var(--color-secondary)',
        isSystem: s.isSystem,
        _id: s._id,
      }));
    }
    return STAGES;
  }, [dynamicStages]);

  const [orderedStages, setOrderedStages] = useState(stagesList);
  const [prevStagesList, setPrevStagesList] = useState(stagesList);
  if (stagesList !== prevStagesList) {
    setPrevStagesList(stagesList);
    if (stagesList && stagesList.length > 0) {
      setOrderedStages(stagesList);
    }
  }

  // Reorder Stages Mutation
  const reorderStagesMutation = useMutation({
    mutationFn: async (stageKeys: string[]) => {
      const res = await api.put<ApiSuccessResponse<{ stages: Array<{ _id: string; key: string; title: string; dotColor: string; order: number }> }>>('/leads/stages/reorder', {
        stageKeys,
      });
      return res.data.data.stages;
    },
    onSuccess: () => {
      toast.success('Pipeline Updated', 'Stage sequence saved.');
      queryClient.invalidateQueries({ queryKey: ['leads-stages'] });
      queryClient.invalidateQueries({ queryKey: ['leads-board'] });
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      toast.error('Reorder Failed', apiErr.message || 'Could not save stage sequence.');
      queryClient.invalidateQueries({ queryKey: ['leads-stages'] });
    },
  });

  const [draggingStageKey, setDraggingStageKey] = useState<string | null>(null);
  const [dragOverStageKey, setDragOverStageKey] = useState<string | null>(null);

  const handleStageDragStart = (e: React.DragEvent, stageKey: string) => {
    e.dataTransfer.setData('text/plain', `stage:${stageKey}`);
    e.dataTransfer.effectAllowed = 'move';
    setDraggingStageKey(stageKey);
  };

  const handleStageDragOver = (e: React.DragEvent, targetKey: string) => {
    e.preventDefault();
    if (draggingStageKey && draggingStageKey !== targetKey) {
      setDragOverStageKey(targetKey);
    }
  };

  const handleStageDrop = (e: React.DragEvent, targetKey: string) => {
    e.preventDefault();
    const data = e.dataTransfer.getData('text/plain');
    if (!data.startsWith('stage:') || !draggingStageKey || draggingStageKey === targetKey) {
      setDraggingStageKey(null);
      setDragOverStageKey(null);
      return;
    }

    const currentList = [...orderedStages];
    const sourceIdx = currentList.findIndex((s) => s.id === draggingStageKey);
    const targetIdx = currentList.findIndex((s) => s.id === targetKey);

    if (sourceIdx !== -1 && targetIdx !== -1) {
      const [moved] = currentList.splice(sourceIdx, 1);
      currentList.splice(targetIdx, 0, moved);
      setOrderedStages(currentList);
      reorderStagesMutation.mutate(currentList.map((s) => s.id));
    }

    setDraggingStageKey(null);
    setDragOverStageKey(null);
  };

  // Selected stage filter: 'all' or one of orderedStages
  const urlStage = searchParams.get('stage');
  const selectedStage: string =
    urlStage && (urlStage === 'all' || orderedStages.some((s) => s.id === urlStage)) ? urlStage : 'all';

  const [newLeadModalOpen, setNewLeadModalOpen] = useState(false);
  const [createStageOpen, setCreateStageOpen] = useState(false);
  const [newStageTitle, setNewStageTitle] = useState('');
  const [newStageColor, setNewStageColor] = useState<string>(STAGE_COLOR_PRESETS[0].cssColor);
  const [createStageError, setCreateStageError] = useState<string | null>(null);

  const createStageMutation = useMutation({
    mutationFn: async ({ title, dotColor }: { title: string; dotColor: string }) => {
      const hexColor = resolveColorToHex(dotColor);
      const res = await api.post<ApiSuccessResponse<{ stage: { _id: string; key: string; title: string; dotColor: string } }>>('/leads/stages', {
        title,
        ...(hexColor ? { dotColor: hexColor } : {}),
      });
      return res.data.data.stage;
    },
    onSuccess: (newStage) => {
      toast.success('Stage Created', `Added "${newStage.title}" to pipeline.`);
      queryClient.invalidateQueries({ queryKey: ['leads-stages'] });
      queryClient.invalidateQueries({ queryKey: ['leads-board'] });
      setCreateStageOpen(false);
      setNewStageTitle('');
      setNewStageColor(STAGE_COLOR_PRESETS[0].cssColor);
      setCreateStageError(null);
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setCreateStageError(apiErr.message || 'Failed to create stage.');
    },
  });

  const [stageToDelete, setStageToDelete] = useState<{ id: string; key: string; title: string; count: number } | null>(null);
  const [deleteStageError, setDeleteStageError] = useState<string | null>(null);

  const deleteStageMutation = useMutation({
    mutationFn: async (stageId: string) => {
      const res = await api.delete<ApiSuccessResponse<{ message: string }>>(`/leads/stages/${stageId}`);
      return res.data;
    },
    onSuccess: () => {
      toast.success('Stage Deleted', `Stage "${stageToDelete?.title}" was removed.`);
      queryClient.invalidateQueries({ queryKey: ['leads-stages'] });
      queryClient.invalidateQueries({ queryKey: ['leads-board'] });
      queryClient.invalidateQueries({ queryKey: ['leads-list'] });
      if (stageToDelete && selectedStage === stageToDelete.key) {
        handleSelectStage('all');
      }
      setStageToDelete(null);
      setDeleteStageError(null);
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setDeleteStageError(apiErr.message || 'Failed to delete stage.');
    },
  });

  // Search & Filter state
  const urlSearch = searchParams.get('q') || '';
  const [searchQuery, setSearchQuery] = useState(urlSearch);

  const urlSource = searchParams.get('source') || '';
  const [filterSource, setFilterSource] = useState(urlSource);
  const [currentPage, setCurrentPage] = useState(1);

  // Keep state in sync with URL changes
  const [prevUrlSearch, setPrevUrlSearch] = useState(urlSearch);
  if (urlSearch !== prevUrlSearch) {
    setPrevUrlSearch(urlSearch);
    setSearchQuery(urlSearch);
  }

  const [prevUrlSource, setPrevUrlSource] = useState(urlSource);
  if (urlSource !== prevUrlSource) {
    setPrevUrlSource(urlSource);
    setFilterSource(urlSource);
  }

  // View & Filter Handlers updating URL
  const handleSelectViewMode = (mode: 'board' | 'list') => {
    const next = new URLSearchParams(searchParams);
    next.set('view', mode);
    setSearchParams(next);
  };

  const handleSelectStage = (stageId: string) => {
    setCurrentPage(1);
    const next = new URLSearchParams(searchParams);
    if (stageId === 'all') {
      next.delete('stage');
    } else {
      next.set('stage', stageId);
    }
    setSearchParams(next);
  };

  const handleSearchChange = (q: string) => {
    setSearchQuery(q);
    setCurrentPage(1);
    const next = new URLSearchParams(searchParams);
    if (q.trim()) {
      next.set('q', q.trim());
    } else {
      next.delete('q');
    }
    setSearchParams(next);
  };

  const handleSourceChange = (src: string) => {
    setFilterSource(src);
    setCurrentPage(1);
    const next = new URLSearchParams(searchParams);
    if (src) {
      next.set('source', src);
    } else {
      next.delete('source');
    }
    setSearchParams(next);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setFilterSource('');
    setCurrentPage(1);
    const next = new URLSearchParams(searchParams);
    next.delete('stage');
    next.delete('q');
    next.delete('source');
    setSearchParams(next);
  };

  // Drag and drop & Move menu state
  const [draggingLeadId, setDraggingLeadId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<LeadStage | null>(null);
  const [activeMoveMenuLeadId, setActiveMoveMenuLeadId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState<string>('');

  // Lost Reason Modal state
  const [lostModalOpen, setLostModalOpen] = useState(false);
  const [leadToLose, setLeadToLose] = useState<Lead | null>(null);
  const [lostReason, setLostReason] = useState('');
  const [lostError, setLostError] = useState<string | null>(null);

  // Lead Detail Drawer state
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [leadTimeline, setLeadTimeline] = useState<ActivityItem[]>([]);
  const [isTimelineLoading, setIsTimelineLoading] = useState(false);
  const [convertError, setConvertError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<'phone' | 'email' | null>(null);

  // Create Task Modal for selected lead
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [taskPriority, setTaskPriority] = useState<'low' | 'medium' | 'high'>('medium');

  // Close move menu on outside click
  useEffect(() => {
    const handleOutsideClick = () => {
      setActiveMoveMenuLeadId(null);
    };
    if (activeMoveMenuLeadId) {
      document.addEventListener('click', handleOutsideClick);
      return () => document.removeEventListener('click', handleOutsideClick);
    }
  }, [activeMoveMenuLeadId]);

  // Drawer escape listener and body overflow lock
  const drawerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedLead) setSelectedLead(null);
        if (activeMoveMenuLeadId) setActiveMoveMenuLeadId(null);
      }
    };
    if (selectedLead) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedLead, activeMoveMenuLeadId]);

  // 1. Fetch Board Data (fetched always so stage tabs have live counts)
  const {
    data: boardData,
    isLoading: isBoardLoading,
    isError: isBoardError,
    refetch: refetchBoard,
  } = useQuery({
    queryKey: ['leads-board'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ board: LeadBoard }>>('/leads/board');
      return res.data.data.board;
    },
    staleTime: 30000,
  });

  // Total lead count across all stages
  const totalLeadsCount = Object.values(boardData || {}).reduce(
    (acc: number, col: { count?: number; total?: number; leads?: Lead[] }) =>
      acc + (col.count ?? col.total ?? col.leads?.length ?? 0),
    0
  );

  // 2. Fetch List Data (when viewMode === 'list')
  const {
    data: listData,
    isLoading: isListLoading,
  } = useQuery({
    queryKey: ['leads-list', currentPage, searchQuery, filterSource, selectedStage],
    queryFn: async () => {
      const params: Record<string, string | number> = { page: currentPage, limit: 15 };
      if (selectedStage !== 'all') params.stage = selectedStage;
      if (searchQuery.trim()) params.q = searchQuery.trim();
      if (filterSource) params.source = filterSource;
      const res = await api.get<ApiSuccessResponse<{ leads: Lead[]; total: number; page: number; totalPages: number }>>(
        '/leads',
        { params }
      );
      return res.data.data;
    },
    enabled: viewMode === 'list',
  });

  // 3. Stage Change Mutation with Optimistic Updates & Toast Rollback
  const stageMutation = useMutation({
    mutationFn: async ({
      leadId,
      newStage,
      reason,
    }: {
      leadId: string;
      newStage: LeadStage;
      reason?: string;
    }) => {
      const payload: Record<string, string> = { stage: newStage };
      if (reason) payload.lostReason = reason;
      const res = await api.post<ApiSuccessResponse<{ lead: Lead }>>(`/leads/${leadId}/stage`, payload);
      return res.data.data.lead;
    },
    onMutate: async ({ leadId, newStage }) => {
      await queryClient.cancelQueries({ queryKey: ['leads-board'] });
      const previousBoard = queryClient.getQueryData<LeadBoard>(['leads-board']);

      if (previousBoard) {
        const nextBoard: LeadBoard = JSON.parse(JSON.stringify(previousBoard));
        let foundLead: Lead | null = null;

        // Remove from current stage
        for (const stage of Object.keys(nextBoard) as LeadStage[]) {
          const col = nextBoard[stage];
          if (!col) continue;
          const leads = col.leads || col.cards || [];
          const idx = leads.findIndex((l) => l._id === leadId);
          if (idx !== -1) {
            foundLead = leads.splice(idx, 1)[0];
            col.count = leads.length;
            col.total = Math.max(0, col.total - 1);
            break;
          }
        }

        // Add to new stage
        if (foundLead) {
          foundLead.stage = newStage;
          if (!nextBoard[newStage]) {
            nextBoard[newStage] = { total: 0, count: 0, leads: [], cards: [] };
          }
          const targetLeads = nextBoard[newStage].leads || nextBoard[newStage].cards || [];
          targetLeads.unshift(foundLead);
          nextBoard[newStage].leads = targetLeads;
          nextBoard[newStage].count = targetLeads.length;
          nextBoard[newStage].total += 1;
        }

        queryClient.setQueryData<LeadBoard>(['leads-board'], nextBoard);
      }

      // If drawer is currently open with this lead, update it
      if (selectedLead && selectedLead._id === leadId) {
        setSelectedLead((prev) => (prev ? { ...prev, stage: newStage } : null));
      }

      const stageObj = stagesList.find((s) => s.id === newStage);
      setAnnouncement(`Moving lead to ${stageObj?.title || newStage} stage.`);

      return { previousBoard };
    },
    onSuccess: (updatedLead) => {
      const stageObj = stagesList.find((s) => s.id === updatedLead.stage);
      setAnnouncement(`Lead ${updatedLead.name} successfully moved to ${stageObj?.title || updatedLead.stage}.`);
      toast.success('Stage updated', `Moved to ${stageObj?.title || updatedLead.stage}`);
    },
    onError: (err: unknown, _vars, context) => {
      if (context?.previousBoard) {
        queryClient.setQueryData(['leads-board'], context.previousBoard);
      }
      const apiErr = getApiError(err);
      toast.error('Failed to move lead', apiErr.message || 'Changes reverted.');
      setAnnouncement('Failed to update stage. Changes have been reverted.');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['leads-board'] });
      queryClient.invalidateQueries({ queryKey: ['leads-list'] });
      queryClient.invalidateQueries({ queryKey: ['reports-summary'] });
      queryClient.invalidateQueries({ queryKey: ['leads-stages'] });
    },
  });

  // 4. Move Lead handler (opens modal for 'lost' or executes mutation)
  const handleStageChange = (lead: Lead, newStage: LeadStage) => {
    if (lead.stage === newStage) return;
    if (newStage === 'lost') {
      setLeadToLose(lead);
      setLostReason('');
      setLostError(null);
      setLostModalOpen(true);
      return;
    }
    stageMutation.mutate({ leadId: lead._id, newStage });
  };

  const handleConfirmLost = () => {
    if (!lostReason.trim() || lostReason.trim().length < 2) {
      setLostError('Please provide a reason for marking this lead as lost (min 2 characters).');
      return;
    }
    if (leadToLose) {
      stageMutation.mutate({
        leadId: leadToLose._id,
        newStage: 'lost',
        reason: lostReason.trim(),
      });
      setLostModalOpen(false);
      setLeadToLose(null);
    }
  };

  // 5. Open Lead Detail & Timeline
  const openLeadDrawer = async (lead: Lead) => {
    setSelectedLead(lead);
    setConvertError(null);
    setCopiedField(null);
    setIsTimelineLoading(true);
    try {
      const res = await api.get<ApiSuccessResponse<{ timeline?: ActivityItem[]; activities?: ActivityItem[] }>>(
        `/leads/${lead._id}/timeline`
      );
      setLeadTimeline(res.data.data.timeline || res.data.data.activities || []);
    } catch {
      setLeadTimeline([]);
    } finally {
      setIsTimelineLoading(false);
    }
  };

  // Auto-open lead drawer if leadId is passed in searchParams (e.g. from notification clicks)
  const urlLeadId = searchParams.get('leadId');
  const openedLeadIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!urlLeadId || openedLeadIdRef.current === urlLeadId) return;
    openedLeadIdRef.current = urlLeadId;

    api
      .get<ApiSuccessResponse<{ lead: Lead }>>(`/leads/${urlLeadId}`)
      .then((res) => {
        const lead = res.data?.data?.lead;
        if (lead) {
          openLeadDrawer(lead);
        }
      })
      .catch(() => {
        // Silently ignore if lead not found or inaccessible
      });
  }, [urlLeadId]);

  // 6. Copy text to clipboard with feedback
  const handleCopy = (text: string, field: 'phone' | 'email') => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    toast.success('Copied to clipboard', text);
    setTimeout(() => {
      setCopiedField((curr) => (curr === field ? null : curr));
    }, 2000);
  };

  // 7. Assign Owner Mutation
  const assignOwnerMutation = useMutation({
    mutationFn: async ({ leadId, ownerId }: { leadId: string; ownerId: string | null }) => {
      const res = await api.patch<ApiSuccessResponse<{ lead: Lead }>>(`/leads/${leadId}`, {
        ownerId,
      });
      return res.data.data.lead;
    },
    onSuccess: (updatedLead) => {
      setSelectedLead((prev) => (prev ? { ...prev, ownerId: updatedLead.ownerId } : null));
      queryClient.invalidateQueries({ queryKey: ['leads-board'] });
      queryClient.invalidateQueries({ queryKey: ['leads-list'] });
      toast.success('Owner updated', 'Lead assignment updated successfully.');
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      toast.error('Assignment failed', apiErr.message);
    },
  });

  // 8. Convert to Patient Mutation
  const convertMutation = useMutation({
    mutationFn: async (leadId: string) => {
      setConvertError(null);
      const res = await api.post<ApiSuccessResponse<{ patient: { _id: string; patientCode: string; name: string } }>>(
        `/leads/${leadId}/convert`
      );
      return res.data.data.patient;
    },
    onSuccess: (patient) => {
      queryClient.invalidateQueries({ queryKey: ['leads-board'] });
      queryClient.invalidateQueries({ queryKey: ['leads-list'] });
      queryClient.invalidateQueries({ queryKey: ['patients'] });
      setSelectedLead(null);
      toast.success('Lead Converted', `${patient.name} has been enrolled as a patient.`);
      navigate(`/staff/patients/${patient._id}`);
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setConvertError(apiErr.message);
    },
  });

  // 9. Create Task for Lead Mutation
  const createTaskMutation = useMutation({
    mutationFn: async () => {
      if (!selectedLead || !taskTitle.trim() || !taskDueDate) return;
      await api.post('/tasks', {
        title: taskTitle.trim(),
        dueDate: taskDueDate,
        priority: taskPriority,
        leadId: selectedLead._id,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      setCreateTaskOpen(false);
      setTaskTitle('');
      setTaskDueDate('');
      toast.success('Task Created', 'Follow-up task scheduled.');
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      toast.error('Failed to create task', apiErr.message);
    },
  });

  // Reusable lead card renderer
  const renderLeadCard = (lead: Lead) => {
    const isDragging = draggingLeadId === lead._id;
    return (
      <div
        key={lead._id}
        data-testid={`lead-card-${lead._id}`}
        draggable
        onDragStart={(e) => {
          setDraggingLeadId(lead._id);
          e.dataTransfer.setData('text/plain', lead._id);
          e.dataTransfer.effectAllowed = 'move';
        }}
        onDragEnd={() => {
          setDraggingLeadId(null);
          setDragOverStage(null);
        }}
        onClick={() => openLeadDrawer(lead)}
        className={`p-3.5 rounded-xl bg-white border border-teal-100 shadow-xs hover:shadow-md hover:border-teal-300 transition-all cursor-pointer flex flex-col gap-2 select-none relative ${
          isDragging
            ? 'opacity-40 border-dashed border-primary ring-2 ring-teal-400 scale-[0.98]'
            : ''
        }`}
      >
        {/* Lead Name & Source */}
        <div className="flex items-start justify-between gap-2">
          <span
            className="font-bold text-xs text-on-surface truncate flex-1 min-w-0"
            title={lead.name}
          >
            {lead.name}
          </span>
          <Badge variant="teal" size="sm" className="shrink-0 capitalize">
            {lead.source}
          </Badge>
        </div>

        {/* Phone & Email */}
        <div className="flex flex-col gap-0.5">
          <p className="text-[11px] font-mono text-on-surface-variant">{lead.phone}</p>
          {lead.email && (
            <p
              className="text-[11px] text-on-surface-variant truncate"
              title={lead.email}
            >
              {lead.email}
            </p>
          )}
        </div>

        {/* Interest */}
        {lead.interest && (
          <p
            className="text-[11px] text-primary bg-teal-50/70 px-2 py-1 rounded-md line-clamp-2 break-words"
            title={lead.interest}
          >
            {lead.interest}
          </p>
        )}

        {/* Footer: Relative Time & Move Menu Button */}
        <div className="flex items-center justify-between pt-1.5 border-t border-teal-50 text-[10px] text-on-surface-variant">
          <span>{getRelativeTime(lead.createdAt)}</span>

          {/* Accessible 'Move' Action Button with Menu */}
          <div className="relative">
            <button
              type="button"
              aria-label={`Move ${lead.name} to another stage`}
              aria-haspopup="menu"
              aria-expanded={activeMoveMenuLeadId === lead._id}
              onClick={(e) => {
                e.stopPropagation();
                setActiveMoveMenuLeadId((curr) =>
                  curr === lead._id ? null : lead._id
                );
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-primary bg-teal-50 hover:bg-teal-100 border border-teal-200/80 transition-colors focus-visible:ring-2 focus-visible:ring-secondary cursor-pointer"
            >
              <span className="material-symbols-outlined text-[13px]">
                swap_horiz
              </span>
              <span>Move</span>
            </button>

            {activeMoveMenuLeadId === lead._id && (
              <div
                role="menu"
                aria-label={`Select stage for ${lead.name}`}
                className="absolute right-0 bottom-full mb-1 w-48 bg-white rounded-xl shadow-lg border border-teal-100 py-1.5 z-30 animate-fadeIn"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-on-surface-variant border-b border-teal-50">
                  Move to stage
                </div>
                {orderedStages.filter((s) => s.id !== lead.stage).map((s) => (
                  <button
                    key={s.id}
                    role="menuitem"
                    type="button"
                    onClick={() => {
                      setActiveMoveMenuLeadId(null);
                      handleStageChange(lead, s.id);
                    }}
                    className="w-full text-left px-3 py-1.5 text-xs text-on-surface hover:bg-teal-50 hover:text-primary flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: s.dotColor }}
                    />
                    <span>{s.title}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-6 pb-12 w-full max-w-full">
      {/* Screen Reader Live Region */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <PageHeader
        title="Leads"
        subtitle="Manage prospective patient inquiries, follow-up calls, and conversion stages."
        actions={
          <div className="flex items-center gap-3">
            {/* View Mode Toggle */}
            <div className="flex items-center p-1 bg-teal-50/70 rounded-full border border-teal-100/80">
              <button
                type="button"
                onClick={() => handleSelectViewMode('board')}
                aria-label="Kanban board view"
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'board'
                    ? 'bg-white text-primary font-bold shadow-xs'
                    : 'text-on-surface-variant hover:text-primary'
                }`}
              >
                <span className="material-symbols-outlined text-[16px] text-secondary">view_kanban</span>
                <span>Board</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectViewMode('list')}
                aria-label="Table list view"
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-white text-primary font-bold shadow-xs'
                    : 'text-on-surface-variant hover:text-primary'
                }`}
              >
                <span className="material-symbols-outlined text-[16px] text-secondary">view_list</span>
                <span>List</span>
              </button>
            </div>

            <Button
              variant="primary"
              onClick={() => setNewLeadModalOpen(true)}
              leftIcon={<span className="material-symbols-outlined text-[16px]">add</span>}
            >
              New Lead
            </Button>
          </div>
        }
      />

      {/* Stage Filter Tags Track (Visible horizontal scrollbar with drag-and-drop) */}
      <div
        data-testid="stage-filter-tags"
        className="p-1.5 pb-2.5 bg-teal-50/70 border border-teal-100/80 rounded-2xl shadow-inner flex items-center gap-1.5 overflow-x-auto max-w-full custom-horizontal-scrollbar"
      >
        <button
          type="button"
          data-testid="stage-tag-all"
          onClick={() => handleSelectStage('all')}
          aria-pressed={selectedStage === 'all'}
          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
            selectedStage === 'all'
              ? 'bg-primary text-white font-bold shadow-xs'
              : 'text-on-surface-variant hover:text-primary hover:bg-white'
          }`}
        >
          <span>All</span>
          <span
            className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
              selectedStage === 'all'
                ? 'bg-white/20 text-white'
                : 'bg-teal-100/70 text-primary'
            }`}
          >
            {totalLeadsCount}
          </span>
        </button>

        {orderedStages.map((s) => {
          const count =
            boardData?.[s.id]?.count ??
            boardData?.[s.id]?.total ??
            boardData?.[s.id]?.leads?.length ??
            0;
          const isSelected = selectedStage === s.id;
          const isDragging = draggingStageKey === s.id;
          const isDragOver = dragOverStageKey === s.id;

          return (
            <button
              key={s.id}
              type="button"
              data-testid={`stage-tag-${s.id}`}
              draggable
              onDragStart={(e) => handleStageDragStart(e, s.id)}
              onDragOver={(e) => handleStageDragOver(e, s.id)}
              onDrop={(e) => handleStageDrop(e, s.id)}
              onDragEnd={() => {
                setDraggingStageKey(null);
                setDragOverStageKey(null);
              }}
              onClick={() => handleSelectStage(s.id)}
              aria-pressed={isSelected}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all flex items-center gap-2 shrink-0 cursor-grab active:cursor-grabbing select-none ${
                isSelected
                  ? 'bg-primary text-white font-bold shadow-xs'
                  : 'text-on-surface-variant hover:text-primary hover:bg-white'
              } ${
                isDragging ? 'opacity-40 scale-95 border border-dashed border-primary' : ''
              } ${
                isDragOver ? 'ring-2 ring-secondary scale-105 shadow-sm' : ''
              }`}
              title={`Drag to reorder "${s.title}" or click to filter`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: s.dotColor }}
              />
              <span>{s.title}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                  isSelected
                    ? 'bg-white/20 text-white'
                    : 'bg-teal-100/70 text-primary'
                }`}
              >
                {count}
              </span>
              {orderedStages.length > 1 && (
                <span
                  role="button"
                  tabIndex={0}
                  data-testid={`delete-stage-${s.id}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setDeleteStageError(null);
                    setStageToDelete({
                      id: s._id || s.id,
                      key: s.id,
                      title: s.title,
                      count,
                    });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.stopPropagation();
                      e.preventDefault();
                      setDeleteStageError(null);
                      setStageToDelete({
                        id: s._id || s.id,
                        key: s.id,
                        title: s.title,
                        count,
                      });
                    }
                  }}
                  className={`ml-0.5 -mr-1 p-0.5 rounded-full transition-colors flex items-center justify-center cursor-pointer ${
                    isSelected ? 'text-white/80 hover:text-white hover:bg-white/20' : 'text-on-surface-variant hover:text-red-600 hover:bg-red-50'
                  }`}
                  title={`Delete stage ${s.title}`}
                  aria-label={`Delete stage ${s.title}`}
                >
                  <span className="material-symbols-outlined text-[13px] leading-none">close</span>
                </span>
              )}
            </button>
          );
        })}

        {/* Add Stage Button */}
        <button
          type="button"
          data-testid="add-stage-button"
          onClick={() => setCreateStageOpen(true)}
          className="px-3 py-1.5 rounded-full text-xs font-semibold text-primary hover:text-white bg-teal-50 hover:bg-secondary border border-teal-200/80 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer shadow-2xs"
          title="Add pipeline stage"
        >
          <span className="material-symbols-outlined text-[16px] leading-none">add</span>
          <span>Add Stage</span>
        </button>
      </div>

      {/* Inquiry Search Box & Filter Bar */}
      <div className="p-4 rounded-2xl bg-white/90 backdrop-blur-sm border border-teal-100/80 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="flex-1">
          <Input
            placeholder="Search inquiries by patient name, phone, or condition..."
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            leftIcon={<span className="material-symbols-outlined text-[18px] text-secondary">search</span>}
          />
        </div>
        <div className="w-full sm:w-48">
          <Select
            value={filterSource}
            onChange={(e) => handleSourceChange(e.target.value)}
            aria-label="Filter by source"
          >
            <option value="">All Sources</option>
            <option value="website">Website Form</option>
            <option value="phone">Phone Inquiries</option>
            <option value="walk_in">Reception Walk-in</option>
            <option value="referral">Referrals</option>
          </Select>
        </div>
        {(searchQuery || filterSource || selectedStage !== 'all') && (
          <button
            type="button"
            onClick={handleResetFilters}
            className="px-3 py-1.5 text-xs font-semibold text-secondary hover:text-primary hover:underline transition-colors cursor-pointer shrink-0"
          >
            Reset Filters
          </button>
        )}
      </div>

      {/* Kanban Board View */}
      {viewMode === 'board' && (
        <div className="w-full flex flex-col">
          {/* If a single stage is selected: show clean responsive card grid directly without redundant column box or banner */}
          {selectedStage !== 'all' ? (
            (() => {
              const stageData = boardData?.[selectedStage] || { total: 0, count: 0, leads: [], cards: [] };
              const rawList = stageData.leads || stageData.cards || [];
              const leadsList = rawList.filter((lead: Lead) => {
                if (filterSource && lead.source !== filterSource) return false;
                if (searchQuery.trim()) {
                  const q = searchQuery.toLowerCase();
                  return (
                    lead.name?.toLowerCase().includes(q) ||
                    lead.phone?.includes(q) ||
                    lead.email?.toLowerCase().includes(q) ||
                    lead.interest?.toLowerCase().includes(q)
                  );
                }
                return true;
              });

              return isBoardLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="p-4 rounded-xl bg-teal-50/30 border border-teal-100/50 flex flex-col gap-2">
                      <Skeleton variant="text" width="60%" />
                      <Skeleton variant="rectangular" height="88px" className="rounded-xl" />
                    </div>
                  ))}
                </div>
              ) : isBoardError ? (
                <div className="p-8 text-center flex flex-col items-center gap-3 bg-error-container/10 border border-error/20 rounded-2xl">
                  <span className="material-symbols-outlined text-error text-3xl">error</span>
                  <p className="text-xs text-on-surface-variant">Unable to load leads pipeline board.</p>
                  <Button variant="outline" size="sm" onClick={() => refetchBoard()}>
                    Retry
                  </Button>
                </div>
              ) : leadsList.length === 0 ? (
                <div
                  data-testid={`stage-grid-${selectedStage}`}
                  className="p-12 text-center flex flex-col items-center justify-center gap-2 border-2 border-dashed border-teal-200/60 rounded-2xl bg-white/60"
                >
                  <span className="material-symbols-outlined text-teal-400 text-3xl">inbox</span>
                  <p className="text-sm font-medium text-on-surface">No inquiries in this stage</p>
                  <p className="text-xs text-on-surface-variant">
                    Move inquiries from another stage or register a new prospective patient inquiry.
                  </p>
                </div>
              ) : (
                <div
                  data-testid={`stage-grid-${selectedStage}`}
                  className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4"
                >
                  {leadsList.map((lead: Lead) => renderLeadCard(lead))}
                </div>
              );
            })()
          ) : (
            /* Multi-column Kanban Board View when 'All' is selected */
            <>
              {/* Mobile / Tablet Horizontal Scroll Hint */}
              <div className="flex items-center justify-between text-xs text-on-surface-variant px-3 py-2 mb-3 bg-teal-50/60 rounded-xl border border-teal-100/70 xl:hidden">
                <span className="flex items-center gap-1.5 font-medium">
                  <span className="material-symbols-outlined text-[16px] text-primary">swipe</span>
                  <span>Scroll horizontally to view all stages</span>
                </span>
                <span className="font-semibold text-primary font-mono text-[11px] px-2 py-0.5 rounded-full bg-white border border-teal-100">
                  {orderedStages.length} Columns
                </span>
              </div>

              {isBoardLoading ? (
                <div className="flex gap-4 overflow-x-auto pb-4 items-start">
                  {orderedStages.map((s) => (
                    <div
                      key={s.id}
                      className="w-[280px] shrink-0 flex flex-col gap-3 p-3 rounded-2xl bg-teal-50/30 border border-teal-100/50 min-h-[360px]"
                    >
                      <Skeleton variant="text" width="60%" />
                      <Skeleton variant="rectangular" height="88px" className="rounded-xl" />
                      <Skeleton variant="rectangular" height="88px" className="rounded-xl" />
                    </div>
                  ))}
                </div>
              ) : isBoardError ? (
                <div className="p-8 text-center flex flex-col items-center gap-3 bg-error-container/10 border border-error/20 rounded-2xl">
                  <span className="material-symbols-outlined text-error text-3xl">error</span>
                  <p className="text-xs text-on-surface-variant">Unable to load leads pipeline board.</p>
                  <Button variant="outline" size="sm" onClick={() => refetchBoard()}>
                    Retry
                  </Button>
                </div>
              ) : (
                <div className="w-full overflow-x-auto snap-x snap-mandatory scroll-smooth pb-6 rounded-2xl">
                  <div className="flex gap-4 items-start min-h-[620px] min-w-max pb-2">
                    {orderedStages.map((col) => {
                      const stageData = boardData?.[col.id] || { total: 0, count: 0, leads: [], cards: [] };
                      const rawList = stageData.leads || stageData.cards || [];
                      const leadsList = rawList.filter((lead: Lead) => {
                        if (filterSource && lead.source !== filterSource) return false;
                        if (searchQuery.trim()) {
                          const q = searchQuery.toLowerCase();
                          return (
                            lead.name?.toLowerCase().includes(q) ||
                            lead.phone?.includes(q) ||
                            lead.email?.toLowerCase().includes(q) ||
                            lead.interest?.toLowerCase().includes(q)
                          );
                        }
                        return true;
                      });
                      const isDragTarget = dragOverStage === col.id;

                      return (
                        <div
                          key={col.id}
                          data-testid={`kanban-column-${col.id}`}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.dataTransfer.dropEffect = 'move';
                            if (dragOverStage !== col.id) {
                              setDragOverStage(col.id);
                            }
                          }}
                          onDragLeave={() => {
                            setDragOverStage(null);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            setDragOverStage(null);
                            const leadId = e.dataTransfer.getData('text/plain') || draggingLeadId;
                            if (leadId) {
                              const allLeads = Object.values(boardData || {}).flatMap((s) => s.leads || s.cards || []);
                              const lead = allLeads.find((l) => l._id === leadId);
                              if (lead) {
                                handleStageChange(lead, col.id);
                              }
                              setDraggingLeadId(null);
                            }
                          }}
                          className={`w-[280px] shrink-0 snap-start flex flex-col gap-3 p-3.5 rounded-2xl border transition-all ${
                            isDragTarget
                              ? 'ring-2 ring-secondary bg-teal-100/60 scale-[1.01] border-teal-300'
                              : 'bg-white/70 backdrop-blur-sm border-teal-100/80 shadow-2xs'
                          }`}
                        >
                          {/* Sticky Column Header */}
                          <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-xs py-2 px-3 rounded-xl border border-teal-100/80 shadow-2xs flex items-center justify-between mb-1">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: col.dotColor }}
                              />
                              <span className="font-headline text-xs font-bold uppercase tracking-wider text-on-surface truncate">
                                {col.title}
                              </span>
                            </div>
                            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-teal-50 border border-teal-100 text-primary font-mono shrink-0 ml-1">
                              {stageData.count ?? leadsList.length}
                            </span>
                          </div>

                          {/* Cards Container */}
                          <div className="flex flex-col gap-2.5 min-h-[140px]">
                            {leadsList.length === 0 ? (
                              <div className="py-10 text-center text-xs text-on-surface-variant/70 border-2 border-dashed border-teal-200/50 rounded-xl bg-white/40">
                                No leads
                              </div>
                            ) : (
                              leadsList.map((lead) => renderLeadCard(lead))
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Table List View */}
      {viewMode === 'list' && (
        <div className="flex flex-col gap-4">
          <Card padding="none" className="overflow-hidden bg-white/90 backdrop-blur-sm border border-teal-100/80 rounded-2xl shadow-sm">
            {isListLoading ? (
              <div className="p-6 flex flex-col gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} variant="rectangular" height="40px" className="rounded-lg" />
                ))}
              </div>
            ) : !listData || listData.leads.length === 0 ? (
              <EmptyState
                icon="filter_alt"
                title="No leads match your search criteria"
                description="Try clearing search filters or add a new lead using the button above."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-teal-50/50 border-b border-teal-100 text-on-surface-variant uppercase tracking-wider font-semibold">
                    <tr>
                      <th className="py-3 px-4">Lead Name</th>
                      <th className="py-3 px-4">Contact</th>
                      <th className="py-3 px-4">Source</th>
                      <th className="py-3 px-4">Current Stage</th>
                      <th className="py-3 px-4">Created</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-teal-50">
                    {listData.leads.map((lead) => (
                      <tr
                        key={lead._id}
                        onClick={() => openLeadDrawer(lead)}
                        className="hover:bg-teal-50/40 transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-4">
                          <span
                            className="font-bold text-on-surface truncate max-w-[180px] inline-block"
                            title={lead.name}
                          >
                            {lead.name}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-col">
                            <span className="font-mono text-on-surface">{lead.phone}</span>
                            {lead.email && (
                              <span
                                className="text-[11px] text-on-surface-variant truncate max-w-[200px]"
                                title={lead.email}
                              >
                                {lead.email}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant="teal" size="sm" className="capitalize">
                            {lead.source}
                          </Badge>
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant="neutral" size="sm">
                            {lead.stage.replace(/_/g, ' ')}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-on-surface-variant">
                          {getRelativeTime(lead.createdAt)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openLeadDrawer(lead)}
                          >
                            Details
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {listData && listData.totalPages > 1 && (
            <div className="flex justify-center pt-2">
              <Pagination
                currentPage={listData.page}
                totalPages={listData.totalPages}
                onPageChange={(p) => setCurrentPage(p)}
              />
            </div>
          )}
        </div>
      )}

      {/* Lost Reason Modal (Required when moving to 'lost') */}
      <Modal
        isOpen={lostModalOpen}
        onClose={() => setLostModalOpen(false)}
        title="Reason for Marking Lead as Lost"
        description="A clear reason is required to maintain lead analytics and quality records."
        size="sm"
      >
        <div className="flex flex-col gap-4 py-2">
          {lostError && (
            <p className="text-xs text-error bg-error-container/20 p-2.5 rounded-lg">
              {lostError}
            </p>
          )}

          <FormField label="Loss Reason / Remarks" htmlFor="lost-reason-input" required>
            <Input
              id="lost-reason-input"
              placeholder="e.g. Patient moved to another city, decided on surgery elsewhere"
              value={lostReason}
              onChange={(e) => setLostReason(e.target.value)}
              required
            />
          </FormField>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button variant="ghost" onClick={() => setLostModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleConfirmLost}>
              Confirm Lost
            </Button>
          </div>
        </div>
      </Modal>

      {/* Lead Detail Right-Side Drawer (Full screen on mobile) */}
      {selectedLead && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Lead details for ${selectedLead.name}`}
          className="fixed inset-0 z-50 flex justify-end"
        >
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
            onClick={() => setSelectedLead(null)}
          />

          {/* Drawer Surface */}
          <div
            ref={drawerRef}
            className="relative w-full sm:w-[480px] md:w-[520px] bg-white h-full shadow-2xl border-l border-teal-100 flex flex-col z-10 animate-slideInRight overflow-hidden"
          >
            {/* Drawer Header */}
            <div className="p-6 pb-4 border-b border-teal-100/60 bg-surface-container-low/60 flex items-start justify-between gap-3 shrink-0">
              <div className="flex items-start gap-3 min-w-0">
                <Avatar name={selectedLead.name} size="md" />
                <div className="flex flex-col min-w-0">
                  <h2
                    className="font-headline text-lg font-bold text-on-surface break-words [overflow-wrap:anywhere]"
                    title={selectedLead.name}
                  >
                    {selectedLead.name}
                  </h2>
                  <p className="text-xs text-on-surface-variant mt-0.5">
                    Created {getRelativeTime(selectedLead.createdAt)} • Source:{' '}
                    <span className="capitalize font-semibold text-primary">{selectedLead.source}</span>
                  </p>
                </div>
              </div>

              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedLead(null)}
                aria-label="Close drawer"
                className="!p-1.5 rounded-full text-on-surface-variant hover:text-on-surface shrink-0"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </Button>
            </div>

            {/* Drawer Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-5">
              {convertError && (
                <div className="p-3.5 rounded-xl bg-error-container/20 border border-error/30 text-error text-xs flex items-center gap-2">
                  <span className="material-symbols-outlined text-base shrink-0">error</span>
                  <span>{convertError}</span>
                </div>
              )}

              {/* Stacked Lead Information Rows */}
              <div className="flex flex-col gap-3">
                {/* 1. Phone Stacked Row */}
                <div className="p-3.5 rounded-xl bg-teal-50/40 border border-teal-100/60 flex flex-col gap-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
                    Phone Number
                  </span>
                  <div className="flex items-center justify-between gap-2">
                    <a
                      href={`tel:${selectedLead.phone}`}
                      className="text-sm font-semibold text-primary hover:underline font-mono"
                    >
                      {selectedLead.phone}
                    </a>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleCopy(selectedLead.phone, 'phone')}
                      className="!px-2 !py-1 text-xs text-primary"
                    >
                      <span className="material-symbols-outlined text-[14px] mr-1">
                        {copiedField === 'phone' ? 'check' : 'content_copy'}
                      </span>
                      <span>{copiedField === 'phone' ? 'Copied' : 'Copy'}</span>
                    </Button>
                  </div>
                </div>

                {/* 2. Email Stacked Row (Long emails wrap cleanly) */}
                <div className="p-3.5 rounded-xl bg-teal-50/40 border border-teal-100/60 flex flex-col gap-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
                    Email Address
                  </span>
                  <div className="flex items-start justify-between gap-2">
                    {selectedLead.email ? (
                      <a
                        href={`mailto:${selectedLead.email}`}
                        className="text-sm font-semibold text-primary hover:underline break-words [overflow-wrap:anywhere] flex-1 min-w-0"
                      >
                        {selectedLead.email}
                      </a>
                    ) : (
                      <span className="text-sm text-on-surface-variant italic">—</span>
                    )}
                    {selectedLead.email && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleCopy(selectedLead.email!, 'email')}
                        className="!px-2 !py-1 text-xs text-primary shrink-0"
                      >
                        <span className="material-symbols-outlined text-[14px] mr-1">
                          {copiedField === 'email' ? 'check' : 'content_copy'}
                        </span>
                        <span>{copiedField === 'email' ? 'Copied' : 'Copy'}</span>
                      </Button>
                    )}
                  </div>
                </div>

                {/* 3. Pipeline Stage Stacked Row */}
                <div className="p-3.5 rounded-xl bg-teal-50/40 border border-teal-100/60 flex flex-col gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
                    Pipeline Stage
                  </span>
                  <div className="flex items-center gap-3">
                    <Select
                      value={selectedLead.stage}
                      onChange={(e) => handleStageChange(selectedLead, e.target.value as LeadStage)}
                      className="w-full text-xs font-semibold"
                    >
                      {stagesList.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                {/* 4. Assigned Owner Stacked Row */}
                <div className="p-3.5 rounded-xl bg-teal-50/40 border border-teal-100/60 flex flex-col gap-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
                    Assigned Owner
                  </span>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-on-surface">
                      {typeof selectedLead.ownerId === 'object' && selectedLead.ownerId
                        ? selectedLead.ownerId.name
                        : selectedLead.ownerId
                        ? 'Assigned Staff'
                        : 'Unassigned'}
                    </span>
                    {user && (
                      <Button
                        variant="ghost"
                        size="sm"
                        isLoading={assignOwnerMutation.isPending}
                        onClick={() => {
                          const isAssignedToMe =
                            typeof selectedLead.ownerId === 'object'
                              ? selectedLead.ownerId?._id === user._id
                              : selectedLead.ownerId === user._id;
                          assignOwnerMutation.mutate({
                            leadId: selectedLead._id,
                            ownerId: isAssignedToMe ? null : user._id,
                          });
                        }}
                        className="!px-2 !py-1 text-xs text-primary"
                      >
                        {typeof selectedLead.ownerId === 'object' && selectedLead.ownerId?._id === user._id
                          ? 'Unassign me'
                          : 'Assign to me'}
                      </Button>
                    )}
                  </div>
                </div>

                {/* 5. Consultation Interest Stacked Row */}
                {selectedLead.interest && (
                  <div className="p-3.5 rounded-xl bg-teal-50/40 border border-teal-100/60 flex flex-col gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
                      Consultation Interest
                    </span>
                    <p className="text-xs text-primary break-words [overflow-wrap:anywhere] leading-relaxed">
                      {selectedLead.interest}
                    </p>
                  </div>
                )}

                {/* 6. Lost Reason Stacked Row */}
                {selectedLead.stage === 'lost' && selectedLead.lostReason && (
                  <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-900 flex flex-col gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-red-700">
                      Lost Reason
                    </span>
                    <p className="text-xs break-words [overflow-wrap:anywhere]">
                      {selectedLead.lostReason}
                    </p>
                  </div>
                )}
              </div>

              {/* Action Toolbar */}
              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-teal-100">
                <Button
                  variant="primary"
                  onClick={() => convertMutation.mutate(selectedLead._id)}
                  isLoading={convertMutation.isPending}
                  leftIcon={<span className="material-symbols-outlined text-[18px]">person_check</span>}
                >
                  Convert to Patient
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setCreateTaskOpen(true)}
                  leftIcon={<span className="material-symbols-outlined text-[18px]">add_task</span>}
                >
                  Create Task
                </Button>
              </div>

              {/* Activity Timeline */}
              <div className="flex flex-col gap-3 pt-2">
                <span className="font-headline text-xs font-bold text-on-surface uppercase tracking-wider">
                  Activity Timeline
                </span>
                {isTimelineLoading ? (
                  <div className="flex flex-col gap-2">
                    <Skeleton variant="text" width="60%" />
                    <Skeleton variant="text" width="40%" />
                  </div>
                ) : leadTimeline.length === 0 ? (
                  <p className="text-xs text-on-surface-variant italic py-2">
                    No activity recorded for this lead yet.
                  </p>
                ) : (
                  <div className="border-l-2 border-teal-200 ml-2 pl-4 flex flex-col gap-3">
                    {leadTimeline.map((item) => (
                      <div key={item._id} className="flex flex-col gap-0.5">
                        <span className="text-xs font-bold text-on-surface capitalize">
                          {item.type.replace(/_/g, ' ')}
                        </span>
                        <span className="text-[10px] text-on-surface-variant">
                          {getRelativeTime(item.at)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Task Creation Modal */}
      <Modal
        isOpen={createTaskOpen}
        onClose={() => setCreateTaskOpen(false)}
        title="Create Follow-up Task"
        description={`Set a reminder or action item for ${selectedLead?.name}.`}
        size="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createTaskMutation.mutate();
          }}
          className="flex flex-col gap-4 py-2"
        >
          <FormField label="Task Title" htmlFor="task-title" required>
            <Input
              id="task-title"
              placeholder="e.g. Call patient to confirm slot preference"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              required
            />
          </FormField>

          <FormField label="Due Date" htmlFor="task-due-date" required>
            <Input
              id="task-due-date"
              type="date"
              value={taskDueDate}
              onChange={(e) => setTaskDueDate(e.target.value)}
              required
            />
          </FormField>

          <FormField label="Priority" htmlFor="task-priority">
            <Select
              id="task-priority"
              value={taskPriority}
              onChange={(e) => setTaskPriority(e.target.value as 'low' | 'medium' | 'high')}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </Select>
          </FormField>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button variant="ghost" onClick={() => setCreateTaskOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={createTaskMutation.isPending}
              disabled={!taskTitle.trim() || !taskDueDate}
            >
              Save Task
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Custom Stage Modal */}
      <Modal
        isOpen={createStageOpen}
        onClose={() => {
          setCreateStageOpen(false);
          setNewStageTitle('');
          setNewStageColor(STAGE_COLOR_PRESETS[0].cssColor);
          setCreateStageError(null);
        }}
        title="Add Pipeline Stage"
        size="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newStageTitle.trim()) {
              setCreateStageError('Stage title is required');
              return;
            }
            createStageMutation.mutate({
              title: newStageTitle.trim(),
              dotColor: newStageColor,
            });
          }}
          className="flex flex-col gap-4"
        >
          <p className="text-xs text-on-surface-variant">
            Create a custom stage for tracking inquiries across the intake and consultation pipeline.
          </p>

          {createStageError && (
            <div className="p-2.5 rounded-xl bg-error-container/20 border border-error/30 text-xs text-error font-medium">
              {createStageError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-on-surface mb-1">Stage Title</label>
            <Input
              placeholder="e.g. Insurance Verification"
              value={newStageTitle}
              onChange={(e) => {
                setNewStageTitle(e.target.value);
                if (createStageError) setCreateStageError(null);
              }}
              autoFocus
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-on-surface mb-2">Stage Color</label>
            <div className="flex items-center gap-2.5 flex-wrap">
              {STAGE_COLOR_PRESETS.map((c) => (
                <button
                  key={c.cssColor}
                  type="button"
                  onClick={() => setNewStageColor(c.cssColor)}
                  className={`w-7 h-7 rounded-full transition-transform cursor-pointer flex items-center justify-center ${
                    newStageColor === c.cssColor ? 'ring-2 ring-offset-2 ring-primary scale-110' : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: c.cssColor }}
                  title={c.name}
                >
                  {newStageColor === c.cssColor && (
                    <span className="material-symbols-outlined text-white text-[14px]">check</span>
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-teal-100">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setCreateStageOpen(false);
                setNewStageTitle('');
                setNewStageColor(STAGE_COLOR_PRESETS[0].cssColor);
                setCreateStageError(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={createStageMutation.isPending || !newStageTitle.trim()}
            >
              {createStageMutation.isPending ? 'Creating...' : 'Create Stage'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Lead Modal */}
      <NewLeadModal
        isOpen={newLeadModalOpen}
        onClose={() => setNewLeadModalOpen(false)}
      />

      {/* Delete Custom Stage Modal */}
      {stageToDelete && (
        <Modal
          isOpen={!!stageToDelete}
          onClose={() => {
            setStageToDelete(null);
            setDeleteStageError(null);
          }}
          title="Delete Pipeline Stage"
        >
          <div className="flex flex-col gap-4">
            <p className="text-sm text-on-surface leading-relaxed">
              Are you sure you want to delete the stage <strong>"{stageToDelete.title}"</strong>?
            </p>

            {stageToDelete.count > 0 ? (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
                <span className="material-symbols-outlined text-amber-600 text-lg shrink-0">warning</span>
                <div>
                  <p className="font-bold">Active leads in this stage</p>
                  <p className="mt-0.5">
                    This stage currently contains <strong>{stageToDelete.count} active lead(s)</strong>.
                    Please move or reassign these leads to another stage before deleting this stage.
                  </p>
                </div>
              </div>
            ) : orderedStages.length <= 1 ? (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
                <span className="material-symbols-outlined text-amber-600 text-lg shrink-0">warning</span>
                <div>
                  <p className="font-bold">Last remaining stage</p>
                  <p className="mt-0.5">
                    You cannot delete the only remaining stage in your pipeline.
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-on-surface-variant">
                This stage has no active leads and will be permanently removed from your pipeline.
              </p>
            )}

            {deleteStageError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <span className="material-symbols-outlined text-sm shrink-0">error</span>
                <span>{deleteStageError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-teal-100">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setStageToDelete(null);
                  setDeleteStageError(null);
                }}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={stageToDelete.count > 0 || orderedStages.length <= 1 || deleteStageMutation.isPending}
                isLoading={deleteStageMutation.isPending}
                onClick={() => deleteStageMutation.mutate(stageToDelete.id)}
                data-testid="confirm-delete-stage-button"
              >
                Delete Stage
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
