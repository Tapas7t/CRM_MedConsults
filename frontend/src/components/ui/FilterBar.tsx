import type { ReactNode } from 'react';
import { Card } from './Card';

export interface FilterBarProps {
  children: ReactNode;
  actions?: ReactNode;
  className?: string;
  testId?: string;
}

export function FilterBar({
  children,
  actions,
  className = '',
  testId,
}: FilterBarProps) {
  return (
    <Card
      padding="sm"
      data-testid={testId}
      className={`flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${className}`}
    >
      <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
        {children}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {actions}
        </div>
      )}
    </Card>
  );
}
