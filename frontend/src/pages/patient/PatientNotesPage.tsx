import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { formatKolkataDate, formatKolkataTime } from '../../lib/date';
import { Avatar } from '../../components/ui/Avatar';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import type { ConsultationNote, ApiSuccessResponse } from '../../types';

export function PatientNotesPage() {
  useDocumentMeta(
    'Consultation Notes',
    'Review clinical notes and physician advice shared with you following completed visits.'
  );

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['notes', 'mine'],
    queryFn: async () => {
      const res = await api.get<
        ApiSuccessResponse<{
          notes: ConsultationNote[];
        }>
      >('/notes/mine?limit=50');
      return res.data.data;
    },
  });

  const notes = data?.notes || [];

  return (
    <div className="flex flex-col gap-6 max-w-4xl mx-auto w-full">
      {/* Header */}
      <div>
        <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface tracking-tight">
          Consultation Notes
        </h1>
        <p className="text-xs sm:text-sm text-on-surface-variant mt-1">
          Read-only record of medical notes and care advice shared directly by your treating doctor.
        </p>
      </div>

      {/* Main Content */}
      {isLoading ? (
        <div className="flex flex-col gap-4">
          {[1, 2, 3].map((i) => (
            <Card key={i} variant="default" padding="md" className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Skeleton variant="circular" width="40px" height="40px" />
                  <div className="flex flex-col gap-1.5">
                    <Skeleton variant="text" width="160px" />
                    <Skeleton variant="text" width="100px" />
                  </div>
                </div>
                <Skeleton variant="rectangular" width="80px" height="24px" className="rounded-lg" />
              </div>
              <Skeleton variant="rectangular" height="60px" className="rounded-xl mt-2" />
            </Card>
          ))}
        </div>
      ) : isError ? (
        <div className="p-12 text-center flex flex-col items-center gap-3 bg-white rounded-2xl border border-teal-100">
          <span className="material-symbols-outlined text-3xl text-error">error</span>
          <span className="font-bold text-on-surface">Unable to load consultation notes</span>
          <Button variant="secondary" size="sm" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : notes.length === 0 ? (
        <Card variant="default" padding="lg">
          <EmptyState
            icon="description"
            title="No consultation notes yet"
            description="After your doctor concludes an in-clinic consultation and finalises the record, shared clinical notes and guidance will appear here."
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          {notes.map((note) => {
            const authorName =
              typeof note.authorId === 'object' && note.authorId !== null
                ? note.authorId.name
                : 'Treating Physician';

            const noteDate = note.finalisedAt || note.createdAt;

            return (
              <Card
                key={note._id}
                variant="default"
                padding="md"
                className="hover:border-teal-300 transition-colors flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-3 border-b border-teal-50 pb-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={authorName} size="md" />
                    <div className="flex flex-col">
                      <span className="font-headline font-bold text-sm text-on-surface">
                        {authorName}
                      </span>
                      <span className="text-[11px] text-on-surface-variant">
                        Consultation record •{' '}
                        {formatKolkataDate(noteDate, {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}{' '}
                        at {formatKolkataTime(noteDate)}
                      </span>
                    </div>
                  </div>

                  <Badge variant="success" size="sm" className="gap-1">
                    <span className="material-symbols-outlined text-xs">verified</span>
                    <span>Finalised & Shared</span>
                  </Badge>
                </div>

                {/* Note Content */}
                <div className="p-4 rounded-xl bg-surface-container-low border border-teal-100/70 text-xs sm:text-sm text-on-surface whitespace-pre-wrap leading-relaxed font-sans">
                  {note.body}
                </div>

                <div className="flex items-center justify-between text-[11px] text-on-surface-variant pt-1">
                  <span>Confidential medical summary</span>
                  <span>Patient personal copy</span>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
