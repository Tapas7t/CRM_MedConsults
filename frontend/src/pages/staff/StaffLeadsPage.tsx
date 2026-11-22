import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { getRelativeTime } from '../../lib/date';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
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

const STAGES: Array<{ id: LeadStage; title: string; color: string }> = [
  { id: 'new', title: 'New', color: 'border-blue-300 bg-blue-50/40 text-blue-900' },
  { id: 'contacted', title: 'Contacted', color: 'border-teal-300 bg-teal-50/40 text-teal-900' },
  { id: 'consultation_booked', title: 'Consultation Booked', color: 'border-emerald-300 bg-emerald-50/40 text-emerald-900' },
  { id: 'consulted', title: 'Consulted', color: 'border-purple-300 bg-purple-50/40 text-purple-900' },
  { id: 'follow_up', title: 'Follow-up', color: 'border-amber-300 bg-amber-50/40 text-amber-900' },
  { id: 'closed', title: 'Closed', color: 'border-emerald-400 bg-emerald-100/50 text-emerald-950' },
  { id: 'lost', title: 'Lost', color: 'border-red-300 bg-red-50/40 text-red-900' },
];

export function StaffLeadsPage() {
  useDocumentMeta(
    'Leads Pipeline',
    'Track patient inquiries, intake sources, and consultation conversion stages.'
  );

  const queryClient = useQueryClient();
  const navigate = useNavigate();

  // View state: 'board' or 'list'
  const [viewMode, setViewMode] = useState<'board' | 'list'>('board');
  const [newLeadModalOpen, setNewLeadModalOpen] = useState(false);

  // List view filters & pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSource, setFilterSource] = useState<string>('');
  const [currentPage, setCurrentPage] = useState(1);

  // Drag and drop state
  const [draggingLeadId, setDraggingLeadId] = useState<string | null>(null);

  // Lost Reason Modal state
  const [lostModalOpen, setLostModalOpen] = useState(false);
  const [leadToLose, setLeadToLose] = useState<Lead | null>(null);
  const [lostReason, setLostReason] = useState('');
  const [lostError, setLostError] = useState<string | null>(null);

  // Lead Detail Drawer / Modal state
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [leadTimeline, setLeadTimeline] = useState<ActivityItem[]>([]);
  const [isTimelineLoading, setIsTimelineLoading] = useState(false);
  const [convertError, setConvertError] = useState<string | null>(null);

  // Create Task Modal for selected lead
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [taskPriority, setTaskPriority] = useState<'low' | 'medium' | 'high'>('medium');

  // 1. Fetch Board Data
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
    enabled: viewMode === 'board',
  });

  // 2. Fetch List Data (when viewMode === 'list')
  const {
    data: listData,
    isLoading: isListLoading,
  } = useQuery({
    queryKey: ['leads-list', currentPage, searchQuery, filterSource],
    queryFn: async () => {
      const params: Record<string, any> = { page: currentPage, limit: 15 };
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

  // 3. Stage Change Mutation with Optimistic Updates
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
      const payload: Record<string, any> = { stage: newStage };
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
          const idx = col.leads.findIndex((l) => l._id === leadId);
          if (idx !== -1) {
            foundLead = col.leads.splice(idx, 1)[0];
            col.count = col.leads.length;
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
          nextBoard[newStage].leads.unshift(foundLead);
          nextBoard[newStage].count = nextBoard[newStage].leads.length;
          nextBoard[newStage].total += 1;
        }

        queryClient.setQueryData<LeadBoard>(['leads-board'], nextBoard);
      }

      return { previousBoard };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousBoard) {
        queryClient.setQueryData(['leads-board'], context.previousBoard);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['leads-board'] });
      queryClient.invalidateQueries({ queryKey: ['leads-list'] });
      queryClient.invalidateQueries({ queryKey: ['reports-summary'] });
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

  // 6. Convert to Patient Mutation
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
      navigate(`/staff/patients/${patient._id}`);
    },
    onError: (err: any) => {
      const apiErr = getApiError(err);
      setConvertError(apiErr.message);
    },
  });

  // 7. Create Task for Lead Mutation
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
    },
  });

  return (
    <div className="flex flex-col gap-6 pb-12">
      <PageHeader
        title="Leads Pipeline"
        subtitle="Manage prospective patient inquiries, follow-up calls, and conversion stages."
        actions={
          <div className="flex items-center gap-3">
            {/* View Mode Toggle */}
            <div className="flex items-center p-1 bg-surface-container rounded-xl border border-teal-100/60">
              <button
                type="button"
                onClick={() => setViewMode('board')}
                aria-label="Kanban board view"
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                  viewMode === 'board'
                    ? 'bg-white text-[#0D3B3E] shadow-xs'
                    : 'text-[#4A6062] hover:text-[#0F292B]'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">view_kanban</span>
                <span>Board</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-label="Table list view"
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                  viewMode === 'list'
                    ? 'bg-white text-[#0D3B3E] shadow-xs'
                    : 'text-[#4A6062] hover:text-[#0F292B]'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">view_list</span>
                <span>List</span>
              </button>
            </div>

            <Button
              variant="primary"
              onClick={() => setNewLeadModalOpen(true)}
              leftIcon={<span className="material-symbols-outlined text-[18px]">add</span>}
            >
              New Lead
            </Button>
          </div>
        }
      />

      {/* Kanban Board View */}
      {viewMode === 'board' && (
        <div className="w-full">
          {isBoardLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3.5">
              {[1, 2, 3, 4, 5, 6, 7].map((i) => (
                <div key={i} className="flex flex-col gap-3 p-3 rounded-2xl bg-teal-50/30 border border-teal-100/50 min-h-[300px]">
                  <Skeleton variant="text" width="60%" />
                  <Skeleton variant="rectangular" height="80px" className="rounded-xl" />
                  <Skeleton variant="rectangular" height="80px" className="rounded-xl" />
                </div>
              ))}
            </div>
          ) : isBoardError ? (
            <div className="p-8 text-center flex flex-col items-center gap-3 bg-error-container/10 border border-error/20 rounded-2xl">
              <span className="material-symbols-outlined text-error text-3xl">error</span>
              <p className="text-xs text-[#4A6062]">Unable to load leads pipeline board.</p>
              <Button variant="outline" size="sm" onClick={() => refetchBoard()}>
                Retry
              </Button>
            </div>
          ) : (
            <div className="flex gap-3.5 overflow-x-auto pb-4 items-start min-h-[600px]">
              {STAGES.map((col) => {
                const stageData = boardData?.[col.id] || { total: 0, count: 0, leads: [], cards: [] };
                const leadsList = stageData.leads || stageData.cards || [];

                return (
                  <div
                    key={col.id}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (draggingLeadId) {
                        const allLeads = Object.values(boardData || {}).flatMap((s) => s.leads || []);
                        const lead = allLeads.find((l) => l._id === draggingLeadId);
                        if (lead) {
                          handleStageChange(lead, col.id);
                        }
                        setDraggingLeadId(null);
                      }
                    }}
                    className={`flex flex-col gap-2.5 w-72 shrink-0 p-3 rounded-2xl border transition-colors ${col.color}`}
                  >
                    {/* Column Header */}
                    <div className="flex items-center justify-between pb-1">
                      <span className="font-headline text-xs font-bold uppercase tracking-wider">
                        {col.title}
                      </span>
                      <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-white/80 text-[#0D3B3E] shadow-2xs">
                        {stageData.count ?? leadsList.length}
                      </span>
                    </div>

                    {/* Cards Container */}
                    <div className="flex flex-col gap-2.5 min-h-[120px]">
                      {leadsList.length === 0 ? (
                        <div className="py-8 text-center text-[11px] text-[#4A6062]/60 border-2 border-dashed border-teal-200/50 rounded-xl">
                          No leads
                        </div>
                      ) : (
                        leadsList.map((lead) => (
                          <div
                            key={lead._id}
                            draggable
                            onDragStart={(e) => {
                              setDraggingLeadId(lead._id);
                              e.dataTransfer.setData('text/plain', lead._id);
                            }}
                            onDragEnd={() => setDraggingLeadId(null)}
                            onClick={() => openLeadDrawer(lead)}
                            className="p-3 rounded-xl bg-white border border-teal-100 shadow-xs hover:shadow-md hover:border-teal-300 transition-all cursor-pointer flex flex-col gap-2 select-none"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-xs text-[#0F292B] truncate">
                                {lead.name}
                              </span>
                              <Badge variant="teal" size="sm">
                                {lead.source}
                              </Badge>
                            </div>

                            <p className="text-[11px] text-[#4A6062]">{lead.phone}</p>

                            {lead.interest && (
                              <p className="text-[11px] text-[#0D3B3E] bg-teal-50/50 px-2 py-1 rounded-md line-clamp-2">
                                {lead.interest}
                              </p>
                            )}

                            <div className="flex items-center justify-between pt-1 border-t border-teal-50 text-[10px] text-[#4A6062]">
                              <span>{getRelativeTime(lead.createdAt)}</span>

                              {/* Accessible 'Move To' dropdown for Touch & Screen Readers */}
                              <select
                                aria-label={`Move ${lead.name} to stage`}
                                value={lead.stage}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) => {
                                  e.stopPropagation();
                                  handleStageChange(lead, e.target.value as LeadStage);
                                }}
                                className="bg-teal-50/60 border border-teal-200/80 rounded px-1.5 py-0.5 text-[10px] text-[#0D3B3E] font-semibold cursor-pointer"
                              >
                                {STAGES.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    Move: {s.title}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Table List View */}
      {viewMode === 'list' && (
        <div className="flex flex-col gap-4">
          {/* Search & Source Filters */}
          <div className="p-4 rounded-2xl bg-white border border-teal-100 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="flex-1">
              <Input
                placeholder="Search leads by name, phone, or interest..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                leftIcon={<span className="material-symbols-outlined text-[18px]">search</span>}
              />
            </div>
            <div className="w-full sm:w-48">
              <Select
                value={filterSource}
                onChange={(e) => {
                  setFilterSource(e.target.value);
                  setCurrentPage(1);
                }}
              >
                <option value="">All Sources</option>
                <option value="website">Website Form</option>
                <option value="phone">Phone Inquiries</option>
                <option value="walk_in">Reception Walk-in</option>
                <option value="referral">Referrals</option>
              </Select>
            </div>
          </div>

          <Card padding="none" className="overflow-hidden">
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
                  <thead className="bg-teal-50/50 border-b border-teal-100 text-[#4A6062] uppercase tracking-wider font-semibold">
                    <tr>
                      <th className="py-3 px-4">Lead Name</th>
                      <th className="py-3 px-4">Phone</th>
                      <th className="py-3 px-4">Source</th>
                      <th className="py-3 px-4">Current Stage</th>
                      <th className="py-3 px-4">Created</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-teal-50">
                    {listData.leads.map((lead) => (
                      <tr key={lead._id} className="hover:bg-teal-50/30 transition-colors">
                        <td className="py-3 px-4 font-bold text-[#0F292B]">{lead.name}</td>
                        <td className="py-3 px-4 text-[#4A6062]">{lead.phone}</td>
                        <td className="py-3 px-4">
                          <Badge variant="teal" size="sm">
                            {lead.source}
                          </Badge>
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant="neutral" size="sm">
                            {lead.stage.replace('_', ' ')}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-[#4A6062]">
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

      {/* Lead Detail Drawer / Modal */}
      {selectedLead && (
        <Modal
          isOpen={Boolean(selectedLead)}
          onClose={() => setSelectedLead(null)}
          title={`Lead: ${selectedLead.name}`}
          description={`Created ${getRelativeTime(selectedLead.createdAt)} • Source: ${selectedLead.source}`}
          size="lg"
        >
          <div className="flex flex-col gap-6 py-2">
            {convertError && (
              <div className="p-3 rounded-xl bg-error-container/20 border border-error/30 text-error text-xs">
                {convertError}
              </div>
            )}

            {/* Quick Summary Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-teal-50/50 border border-teal-100">
                <span className="text-[10px] uppercase font-bold text-[#4A6062]">Phone</span>
                <p className="font-bold text-xs text-[#0F292B] mt-0.5">{selectedLead.phone}</p>
              </div>
              <div className="p-3 rounded-xl bg-teal-50/50 border border-teal-100">
                <span className="text-[10px] uppercase font-bold text-[#4A6062]">Email</span>
                <p className="font-bold text-xs text-[#0F292B] mt-0.5">{selectedLead.email || '—'}</p>
              </div>
              <div className="p-3 rounded-xl bg-teal-50/50 border border-teal-100">
                <span className="text-[10px] uppercase font-bold text-[#4A6062]">Source</span>
                <p className="font-bold text-xs text-[#0F292B] mt-0.5 capitalize">{selectedLead.source}</p>
              </div>
              <div className="p-3 rounded-xl bg-teal-50/50 border border-teal-100">
                <span className="text-[10px] uppercase font-bold text-[#4A6062]">Stage</span>
                <p className="font-bold text-xs text-[#0F292B] mt-0.5 capitalize">{selectedLead.stage.replace('_', ' ')}</p>
              </div>
            </div>

            {selectedLead.interest && (
              <div className="p-3.5 rounded-xl bg-teal-50/40 border border-teal-100">
                <span className="text-xs font-bold text-[#0D3B3E]">Consultation Interest:</span>
                <p className="text-xs text-[#4A6062] mt-1">{selectedLead.interest}</p>
              </div>
            )}

            {selectedLead.lostReason && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-900">
                <span className="text-xs font-bold">Lost Reason:</span>
                <p className="text-xs mt-1">{selectedLead.lostReason}</p>
              </div>
            )}

            {/* Actions Toolbar */}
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
              <span className="font-headline text-xs font-bold text-[#0F292B] uppercase tracking-wider">
                Activity Timeline
              </span>
              {isTimelineLoading ? (
                <div className="flex flex-col gap-2">
                  <Skeleton variant="text" width="60%" />
                  <Skeleton variant="text" width="40%" />
                </div>
              ) : leadTimeline.length === 0 ? (
                <p className="text-xs text-[#4A6062] italic">No activity recorded for this lead yet.</p>
              ) : (
                <div className="border-l-2 border-teal-200 ml-2 pl-4 flex flex-col gap-3">
                  {leadTimeline.map((item) => (
                    <div key={item._id} className="flex flex-col gap-0.5">
                      <span className="text-xs font-bold text-[#0F292B]">{item.type.replace(/_/g, ' ')}</span>
                      <span className="text-[10px] text-[#4A6062]">{getRelativeTime(item.at)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Modal>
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
              onChange={(e) => setTaskPriority(e.target.value as any)}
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

      {/* Add Lead Modal */}
      <NewLeadModal
        isOpen={newLeadModalOpen}
        onClose={() => setNewLeadModalOpen(false)}
      />
    </div>
  );
}
