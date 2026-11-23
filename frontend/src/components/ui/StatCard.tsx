import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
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
          ? 'border-[#3FA396] ring-2 ring-[#3FA396]/25 bg-teal-50/40 shadow-xs'
          : isInteractive
          ? 'cursor-pointer hover:border-teal-300 hover:shadow-md hover:-translate-y-0.5 group'
          : ''
      } ${className}`}
    >
      <div className="flex items-center justify-between">
        <span
          className={`text-xs font-semibold uppercase tracking-wider transition-colors ${
            isActive
              ? 'text-[#0D3B3E] font-bold'
              : isInteractive
              ? 'text-[#4A6062] group-hover:text-[#0D3B3E]'
              : 'text-[#4A6062]'
          }`}
        >
          {title}
        </span>
        {icon && (
          <div
            className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors ${
              isActive
                ? 'bg-[#0D3B3E] text-white border-[#0D3B3E]'
                : isInteractive
                ? 'bg-teal-50 border border-teal-100 text-[#3FA396] group-hover:bg-[#0D3B3E] group-hover:text-white group-hover:border-[#0D3B3E]'
                : 'bg-teal-50 border border-teal-100 text-[#3FA396]'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">{icon}</span>
          </div>
        )}
      </div>

      <div className="flex items-baseline gap-2">
        <span
          className={`text-2xl font-bold font-headline transition-colors ${
            isActive
              ? 'text-[#0D3B3E]'
              : isInteractive
              ? 'text-[#0F292B] group-hover:text-[#0D3B3E]'
              : 'text-[#0F292B]'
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

  if (to) {
    return (
      <Link
        to={to}
        className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3FA396] rounded-2xl"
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
        className="block w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3FA396] rounded-2xl select-none"
      >
        {cardContent}
      </button>
    );
  }

  return cardContent;
}
