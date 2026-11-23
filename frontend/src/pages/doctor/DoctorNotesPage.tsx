import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { formatKolkataDate } from '../../lib/date';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusChip } from '../../components/ui/StatusChip';
import type { ConsultationNote, ApiSuccessResponse } from '../../types';

export function DoctorNotesPage() {
  useDocumentMeta(
    'Clinical Consultation Notes',
    'Draft, review, and finalize patient clinical and shared consultation notes.'
  );

  const {
    data: notes = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['doctor-notes'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ notes: ConsultationNote[] }>>('/notes');
      return res.data.data.notes || [];
    },
  });

  return (
    <div className="flex flex-col gap-6 pb-12">
      {/* Page Header */}
      <PageHeader
        title="Notes"
        subtitle="Draft, review, and finalize patient clinical records and shared consult notes."
        breadcrumbs={[
          { label: 'Doctor', href: '/doctor' },
          { label: 'Notes' },
        ]}
      />

      {/* Notes List */}
      {isLoading ? (
        <Card className="p-6 space-y-4">
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
        </Card>
      ) : isError ? (
        <Card className="p-6 text-center text-rose-700 bg-rose-50 border border-rose-200">
          <p className="text-sm font-semibold">Failed to load consultation notes.</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-3 text-xs underline font-bold"
          >
            Retry
          </button>
        </Card>
      ) : notes.length === 0 ? (
        <EmptyState
          title="No clinical notes recorded yet"
          description="Clinical consultation records drafted or finalised during patient visits will appear here."
          icon="description"
        />
      ) : (
        <div className="flex flex-col gap-4">
          {notes.map((note) => (
            <Card key={note._id} className="p-5 flex flex-col gap-3 border border-teal-100">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#0D3B3E]">
                    {note.visibility === 'clinical'
                      ? 'Confidential Clinical Note'
                      : note.visibility === 'shared'
                      ? 'Shared Patient Note'
                      : 'Internal Clinic Note'}
                  </span>
                  <StatusChip
                    label={note.isDraft ? 'Draft' : 'Finalised'}
                    variant={note.isDraft ? 'warning' : 'success'}
                  />
                </div>
                <span className="text-xs text-[#4A6062]">
                  {formatKolkataDate(note.createdAt)}
                </span>
              </div>
              <p className="text-xs text-[#0F292B] leading-relaxed whitespace-pre-wrap">
                {note.body}
              </p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
