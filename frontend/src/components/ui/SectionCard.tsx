import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Card } from './Card';
import { Icon } from './Icon';

export interface SectionCardProps {
  title: string;
  subtitle?: string;
  action?: { label: string; to: string } | ReactNode;
  children: ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg' | 'xl';
}

function isLinkAction(action: { label: string; to: string } | ReactNode): action is { label: string; to: string } {
  return typeof action === 'object' && action !== null && 'label' in action && 'to' in action;
}

export function SectionCard({
  title,
  subtitle,
  action,
  children,
  className = '',
  padding = 'md',
}: SectionCardProps) {
  return (
    <Card padding={padding} className={`flex flex-col gap-4 min-w-0 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-headline font-bold text-base text-on-surface">{title}</h2>
          {subtitle && (
            <p className="text-xs text-on-surface-variant mt-0.5">{subtitle}</p>
          )}
        </div>
        {action && (
          <div className="shrink-0">
            {isLinkAction(action) ? (
              <Link
                to={action.to}
                className="inline-flex items-center gap-1 text-xs font-semibold text-secondary hover:text-primary rounded-md outline-none focus-visible:ring-2 focus-visible:ring-secondary"
              >
                {action.label}
                <Icon name="arrow_forward" size="xs" />
              </Link>
            ) : (
              action
            )}
          </div>
        )}
      </div>
      {children}
    </Card>
  );
}
