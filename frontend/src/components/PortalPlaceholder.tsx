import { PageHeader } from './ui/PageHeader';
import { Card } from './ui/Card';

interface PortalPlaceholderProps {
  title: string;
  subtitle: string;
  icon?: string;
  badgeText?: string;
}

export function PortalPlaceholder({
  title,
  subtitle,
  icon = 'construction',
  badgeText = 'Phase 7 Module',
}: PortalPlaceholderProps) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={title}
        subtitle={subtitle}
        badge={
          <span className="px-3 py-1 rounded-full bg-teal-50 border border-teal-200/80 text-xs font-semibold text-primary">
            {badgeText}
          </span>
        }
      />

      <Card variant="default" padding="xl" className="flex flex-col items-center justify-center text-center py-16">
        <div className="w-14 h-14 rounded-2xl bg-teal-50 border border-teal-200/80 flex items-center justify-center text-secondary mb-4 shadow-xs">
          <span className="material-symbols-outlined text-[28px]">{icon}</span>
        </div>
        <h2 className="text-lg font-bold text-on-surface font-headline">{title}</h2>
        <p className="text-sm text-on-surface-variant max-w-md mt-1 mb-4 leading-relaxed">
          {subtitle}. This view foundation is ready and will be connected to domain API services in Phase 7.
        </p>
        <span className="text-xs text-primary font-mono bg-teal-50 border border-teal-100 px-3 py-1 rounded-full">
          MedConsults Single-Clinic Platform
        </span>
      </Card>
    </div>
  );
}
