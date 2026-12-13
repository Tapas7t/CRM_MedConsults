import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { formatKolkataDate } from '../../lib/date';
import { NOTE_VISIBILITY_LABELS } from '../../lib/labels';
import { PageHeader } from '../../components/ui/PageHeader';
import { FilterBar } from '../../components/ui/FilterBar';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Button } from '../../components/ui/Button';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusChip } from '../../components/ui/StatusChip';
import { Pagination } from '../../components/ui/Pagination';
import { Icon } from '../../components/ui/Icon';
import { Drawer } from '../../components/ui/Drawer';
import { DoctorNotesEditor } from './DoctorNotesEditor';
import type { ConsultationNote, ApiSuccessResponse, PatientRecord } from '../../types';

export function DoctorNotesPage() {
  useDocumentMeta(
    'Clinical Consultation Notes',
    'Review, draft, and finalize consultation notes across all your assigned patients.'
  );

  const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'finalised'>('all');
  const [visibilityFilter, setVisibilityFilter] = useState<string>('all');
  const [patientFilter, setPatientFilter] = useState<string>('');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const limit = 15;

  // Drawer editor state
  const [editorOpen, setEditorOpen] = useState(false);
  const [selectedNote, setSelectedNote] = useState<ConsultationNote | null>(null);
  const [amendsNote, setAmendsNote] = useState<ConsultationNote | null>(null);

  // 1. Fetch Doctor's Assigned Patients for filtering dropdown
  const { data: patients = [] } = useQuery({
    queryKey: ['doctor-me-patients-lookup'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ patients: PatientRecord[] }>>(
        '/doctors/me/patients?limit=100'
      );
      return res.data.data.patients || [];
    },
  });

  // 2. Fetch Authored Notes from GET /notes?author=me
  const {
    data,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: [
      'doctor-authored-notes',
      statusFilter,
      visibilityFilter,
      patientFilter,
      fromDate,
      toDate,
      page,
    ],
    queryFn: async () => {
      const params: Record<string, string | number> = {
        author: 'me',
        page,
        limit,
      };

      if (statusFilter !== 'all') params.status = statusFilter;
      if (visibilityFilter !== 'all') params.visibility = visibilityFilter;
      if (patientFilter) params.patientId = patientFilter;
      if (fromDate) params.from = fromDate;
      if (toDate) params.to = toDate;

      const res = await api.get<
        ApiSuccessResponse<{
          notes: ConsultationNote[];
          pagination: { total: number; page: number; limit: number; totalPages: number };
        }>
      >('/notes', { params });
      return res.data.data;
    },
  });

  const notes = data?.notes || [];
  const pagination = data?.pagination || { total: 0, page: 1, limit, totalPages: 1 };

  const handleOpenEdit = (note: ConsultationNote) => {
    setSelectedNote(note);
    setAmendsNote(null);
    setEditorOpen(true);
  };

  const handleOpenCorrection = (note: ConsultationNote) => {
    setSelectedNote(null);
    setAmendsNote(note);
    setEditorOpen(true);
  };

  return (
    <div className="flex flex-col gap-6 pb-12">
      {/* Page Header */}
      <PageHeader
        title="Notes"
        subtitle="Consultation records, medical examination notes, and shared treatment plans."
        breadcrumbs={[
          { label: 'Doctor', href: '/doctor' },
          { label: 'Notes' },
        ]}
      />

      {/* Filter Toolbar */}
      <FilterBar>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 w-full">
          {/* Status Filter */}
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant mb-1 block">
              Status
            </label>
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | 'draft' | 'finalised');
                setPage(1);
              }}
              aria-label="Filter by note status"
            >
              <option value="all">All States</option>
              <option value="draft">Drafts Only</option>
              <option value="finalised">Finalised Only</option>
            </Select>
          </div>

          {/* Visibility Filter */}
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant mb-1 block">
              Visibility
            </label>
            <Select
              value={visibilityFilter}
              onChange={(e) => {
                setVisibilityFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by note visibility"
            >
              <option value="all">All Visibilities</option>
              <option value="clinical">Private to me</option>
              <option value="shared">Shared with patient</option>
              <option value="internal">Internal clinic staff</option>
            </Select>
          </div>

          {/* Patient Filter */}
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant mb-1 block">
              Patient
            </label>
            <Select
              value={patientFilter}
              onChange={(e) => {
                setPatientFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by patient"
            >
              <option value="">All Patients</option>
              {patients.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} ({p.patientCode})
                </option>
              ))}
            </Select>
          </div>

          {/* From Date */}
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant mb-1 block">
              From Date
            </label>
            <Input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              aria-label="From date filter"
            />
          </div>

          {/* To Date */}
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant mb-1 block">
              To Date
            </label>
            <Input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              aria-label="To date filter"
            />
          </div>
        </div>

        {/* Clear Filters Button */}
        {(statusFilter !== 'all' || visibilityFilter !== 'all' || patientFilter || fromDate || toDate) && (
          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => {
                setStatusFilter('all');
                setVisibilityFilter('all');
                setPatientFilter('');
                setFromDate('');
                setToDate('');
                setPage(1);
              }}
              className="text-xs text-primary font-bold hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Icon name="clear" size="xs" />
              <span>Reset Filters</span>
            </button>
          </div>
        )}
      </FilterBar>

      {/* Notes List Content */}
      {isLoading ? (
        <Card className="p-6 space-y-4">
          <Skeleton className="h-28 w-full rounded-2xl" />
          <Skeleton className="h-28 w-full rounded-2xl" />
          <Skeleton className="h-28 w-full rounded-2xl" />
        </Card>
      ) : isError ? (
        <Card className="p-8 text-center flex flex-col items-center gap-2">
          <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <Icon name="error" size="md" />
          </div>
          <p className="text-xs text-on-surface-variant font-semibold">Failed to load consultation notes.</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Retry
          </Button>
        </Card>
      ) : notes.length === 0 ? (
        <EmptyState
          icon="description"
          title="No consultation notes found"
          description={
            statusFilter !== 'all' || visibilityFilter !== 'all' || patientFilter
              ? 'Try adjusting your filters to find consultation records.'
              : 'Consultation notes you document for patients will appear here.'
          }
        />
      ) : (
        <div className="flex flex-col gap-4">
          {notes.map((note) => {
            const patObj = typeof note.patientId === 'object' ? note.patientId : null;
            const amendsObj = typeof note.amends === 'object' ? note.amends : null;

            return (
              <Card
                key={note._id}
                className="p-5 flex flex-col gap-3.5 border border-teal-100 hover:border-teal-200 transition-all shadow-xs"
              >
                {/* Header Row: Patient + Visibility + Status + Date */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    {patObj ? (
                      <Link
                        to={`/doctor/patients/${patObj._id}`}
                        className="font-bold text-sm text-primary hover:underline flex items-center gap-1.5"
                      >
                        <span>{patObj.name}</span>
                        {patObj.patientCode && (
                          <span className="text-xs font-mono font-semibold text-on-surface-variant">
                            ({patObj.patientCode})
                          </span>
                        )}
                      </Link>
                    ) : (
                      <span className="font-bold text-sm text-primary">Patient Consultation</span>
                    )}

                    <span className="text-xs font-bold uppercase tracking-wider text-primary ml-1">
                      • {NOTE_VISIBILITY_LABELS[note.visibility] || note.visibility}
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
                  </div>

                  <span className="text-xs text-on-surface-variant flex-shrink-0">
                    {formatKolkataDate(note.createdAt)}
                  </span>
                </div>

                {/* Note Body Text (STRICT PLAIN TEXT - NEVER RENDERED AS HTML!) */}
                <div className="text-xs sm:text-sm font-sans text-on-surface whitespace-pre-wrap leading-relaxed select-text">
                  {note.body}
                </div>

                {/* Actions Footer */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-100/80">
                  <div>
                    {patObj && (
                      <Link
                        to={`/doctor/patients/${patObj._id}`}
                        className="text-xs text-primary font-semibold hover:underline flex items-center gap-1"
                      >
                        <Icon name="folder_open" size="xs" />
                        <span>Open Workspace</span>
                      </Link>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {note.isDraft ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenEdit(note)}
                      >
                        <Icon name="edit" size="xs" />
                        <span>Edit Draft</span>
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenCorrection(note)}
                      >
                        <Icon name="rate_review" size="xs" />
                        <span>Add Correction</span>
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}

          {/* Pagination Controls */}
          {pagination.totalPages > 1 && (
            <div className="p-4 rounded-2xl bg-white border border-teal-100/80 shadow-xs flex items-center justify-between">
              <Pagination
                currentPage={page}
                totalPages={pagination.totalPages}
                onPageChange={(newPage) => setPage(newPage)}
              />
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
            : selectedNote
            ? 'Edit Consultation Draft'
            : 'Consultation Note'
        }
        description={
          selectedNote
            ? typeof selectedNote.patientId === 'object'
              ? `Note for ${selectedNote.patientId.name}`
              : 'Consultation Note'
            : amendsNote
            ? typeof amendsNote.patientId === 'object'
              ? `Correction for ${amendsNote.patientId.name}`
              : 'Correction Note'
            : 'Consultation Note'
        }
        size="lg"
      >
        {(selectedNote || amendsNote) && (
          <DoctorNotesEditor
            patientId={
              selectedNote
                ? typeof selectedNote.patientId === 'object'
                  ? selectedNote.patientId._id
                  : selectedNote.patientId
                : amendsNote
                ? typeof amendsNote.patientId === 'object'
                  ? amendsNote.patientId._id
                  : amendsNote.patientId
                : ''
            }
            patientName={
              selectedNote
                ? typeof selectedNote.patientId === 'object'
                  ? selectedNote.patientId.name
                  : 'Patient'
                : amendsNote
                ? typeof amendsNote.patientId === 'object'
                  ? amendsNote.patientId.name
                  : 'Patient'
                : 'Patient'
            }
            existingNote={selectedNote}
            amendsNoteId={amendsNote?._id}
            amendsNoteDate={amendsNote?.createdAt}
            allPatientNotes={notes}
            onSaved={() => {
              refetch();
            }}
            onDeleted={() => {
              setEditorOpen(false);
              refetch();
            }}
            onClose={() => setEditorOpen(false)}
          />
        )}
      </Drawer>
    </div>
  );
}
