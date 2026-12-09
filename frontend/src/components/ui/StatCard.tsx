import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Card } from './Card';
import { Icon } from './Icon';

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
  to?: string;
  className?: string;
  onClick?: () => void;
  isActive?: boolean;
}

export function StatCard({
  title,
  value,
  change,
  icon,
  to,
  className = '',
  onClick,
  isActive = false,
}: StatCardProps) {
  const isInteractive = Boolean(to || onClick);

  const cardContent = (
    <Card
      padding="md"
      className={`flex flex-col gap-2 transition-all duration-200 ${
        isActive
          ? 'border-secondary ring-2 ring-secondary/25 bg-teal-50/40 shadow-xs'
          : isInteractive
          ? 'cursor-pointer hover:border-teal-300 hover:shadow-md hover:-translate-y-0.5 group'
          : ''
      } ${className}`}
    >
      <div className="flex items-center justify-between">
        <span
          className={`text-xs font-semibold uppercase tracking-wider transition-colors ${
            isActive
              ? 'text-primary font-bold'
              : isInteractive
              ? 'text-on-surface-variant group-hover:text-primary'
              : 'text-on-surface-variant'
          }`}
        >
          {title}
        </span>
        {icon && (
          <div
            className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors ${
              isActive
                ? 'bg-primary text-white border-primary'
                : isInteractive
                ? 'bg-teal-50 border border-teal-100 text-secondary group-hover:bg-primary group-hover:text-white group-hover:border-primary'
                : 'bg-teal-50 border border-teal-100 text-secondary'
            }`}
          >
            <Icon name={icon} size="md" />
          </div>
        )}
      </div>

      <div className="flex items-baseline gap-2">
        <span
          className={`text-2xl font-bold font-headline transition-colors ${
            isActive
              ? 'text-primary'
              : isInteractive
              ? 'text-on-surface group-hover:text-primary'
              : 'text-on-surface'
          }`}
        >
          {value}
        </span>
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
            <Icon
              name={
                change.trend === 'up'
                  ? 'arrow_upward'
                  : change.trend === 'down'
                  ? 'arrow_downward'
                  : 'remove'
              }
              size="xs"
            />
            {Math.abs(change.value)}{change.isPercentage !== false ? '%' : ''}
          </span>
          <span className="text-on-surface-variant">{change.label || 'vs last period'}</span>
        </div>
      )}
    </Card>
  );

  if (to) {
    return (
      <Link
        to={to}
        className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary rounded-2xl"
      >
        {cardContent}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={isActive}
        className="block w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary rounded-2xl select-none"
      >
        {cardContent}
      </button>
    );
  }

  return cardContent;
}
