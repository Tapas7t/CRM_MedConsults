import React from 'react';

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
      className={`flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-2xl border border-dashed border-outline-variant/60 bg-surface-container-low/40 ${className}`}
    >
      <div className="w-14 h-14 rounded-2xl bg-secondary-container/40 flex items-center justify-center text-secondary mb-4 shadow-sm">
        <span className="material-symbols-outlined text-[28px]">{icon}</span>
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
