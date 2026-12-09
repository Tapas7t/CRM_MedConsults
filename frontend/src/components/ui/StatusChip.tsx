import React from 'react';

export type StatusChipVariant =
  | 'success'
  | 'warning'
  | 'error'
  | 'info'
  | 'teal'
  | 'neutral'
  | 'primary';

export interface StatusChipProps extends React.HTMLAttributes<HTMLSpanElement> {
  label: string;
  variant?: StatusChipVariant;
  dotColor?: string;
  pulse?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

export function StatusChip({
  label,
  variant = 'neutral',
  dotColor,
  pulse = false,
  size = 'sm',
  className = '',
  ...props
}: StatusChipProps) {
  const variantStyles = {
    success: 'bg-emerald-50 text-emerald-800 border-emerald-200/70',
    warning: 'bg-amber-50 text-amber-800 border-amber-200/70',
    error: 'bg-red-50 text-red-800 border-red-200/70',
    info: 'bg-blue-50 text-blue-800 border-blue-200/70',
    teal: 'bg-teal-50 text-teal-800 border-teal-200/70',
    primary: 'bg-teal-900 text-white border-teal-950',
    neutral: 'bg-slate-50 text-slate-700 border-slate-200/80',
  }[variant];

  const defaultDotColor = {
    success: 'bg-emerald-500',
    warning: 'bg-amber-500',
    error: 'bg-red-500',
    info: 'bg-blue-500',
    teal: 'bg-secondary',
    primary: 'bg-teal-200',
    neutral: 'bg-slate-400',
  }[variant];

  const sizeStyles = {
    sm: 'text-[11px] px-2.5 py-0.5 gap-1.5',
    md: 'text-xs px-3 py-1 gap-2',
  }[size];

  return (
    <span
      className={`inline-flex items-center font-medium rounded-full border shrink-0 transition-colors ${variantStyles} ${sizeStyles} ${className}`}
      {...props}
    >
      <span className="relative flex h-2 w-2 shrink-0">
        {pulse && (
          <span
            style={dotColor ? { backgroundColor: dotColor } : undefined}
            className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
              dotColor ? '' : defaultDotColor
            }`}
          />
        )}
        <span
          style={dotColor ? { backgroundColor: dotColor } : undefined}
          className={`relative inline-flex rounded-full h-2 w-2 ${dotColor ? '' : defaultDotColor}`}
        />
      </span>
      <span className="leading-none">{label}</span>
    </span>
  );
}

/**
 * Convenience helper resolving appointment status into a StatusChip.
 */
export function getAppointmentStatusVariant(status: string): StatusChipVariant {
  switch (status) {
    case 'checked_in':
    case 'in_consultation':
      return 'success';
    case 'booked':
      return 'teal';
    case 'completed':
      return 'info';
    case 'cancelled':
    case 'no_show':
      return 'error';
    default:
      return 'neutral';
  }
}

/**
 * Convenience helper resolving task priority into a StatusChip.
 */
export function getTaskPriorityVariant(priority: string): StatusChipVariant {
  switch (priority?.toLowerCase()) {
    case 'high':
      return 'error';
    case 'medium':
      return 'warning';
    case 'low':
      return 'neutral';
    default:
      return 'neutral';
  }
}
