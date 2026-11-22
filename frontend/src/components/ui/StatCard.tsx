import type { ReactNode } from 'react';
import { Card } from './Card';

export interface StatCardProps {
  title: string;
  value: ReactNode;
  change?: {
    value: number;
    trend: 'up' | 'down' | 'neutral';
    label?: string;
    isPercentage?: boolean;
  };
  icon?: string;
  className?: string;
}

export function StatCard({
  title,
  value,
  change,
  icon,
  className = '',
}: StatCardProps) {
  return (
    <Card padding="md" className={`flex flex-col gap-2 ${className}`}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-[#4A6062] uppercase tracking-wider">
          {title}
        </span>
        {icon && (
          <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-100 flex items-center justify-center text-[#3FA396]">
            <span className="material-symbols-outlined text-[18px]">{icon}</span>
          </div>
        )}
      </div>

      <div className="flex items-baseline gap-2">
        <span className="text-2xl font-bold text-[#0F292B] font-headline">{value}</span>
      </div>

      {change && typeof change.value === 'number' && !isNaN(change.value) && (
        <div className="flex items-center gap-1.5 text-xs">
          <span
            className={`font-semibold inline-flex items-center ${
              change.trend === 'up'
                ? 'text-emerald-600'
                : change.trend === 'down'
                ? 'text-red-600'
                : 'text-on-surface-variant'
            }`}
          >
            <span className="material-symbols-outlined text-[14px]">
              {change.trend === 'up'
                ? 'arrow_upward'
                : change.trend === 'down'
                ? 'arrow_downward'
                : 'remove'}
            </span>
            {Math.abs(change.value)}{change.isPercentage !== false ? '%' : ''}
          </span>
          <span className="text-on-surface-variant">{change.label || 'vs last period'}</span>
        </div>
      )}
    </Card>
  );
}
