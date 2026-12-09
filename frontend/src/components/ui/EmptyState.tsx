import React from 'react';
import { Icon } from './Icon';

export interface EmptyStateProps {
  icon?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon = 'inbox',
  title,
  description,
  action,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-2xl border border-dashed border-teal-200 bg-surface-container-low/60 ${className}`}
    >
      <div className="w-14 h-14 rounded-2xl bg-teal-50 border border-teal-200/80 flex items-center justify-center text-secondary mb-4 shadow-xs">
        <Icon name={icon} size="xl" />
      </div>
      <h3 className="text-base font-bold text-on-surface font-headline">{title}</h3>
      {description && (
        <p className="text-sm text-on-surface-variant max-w-sm mt-1 mb-6 leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
