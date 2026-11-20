import React from 'react';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'success' | 'warning' | 'error' | 'info' | 'neutral' | 'teal' | 'primary';
  size?: 'sm' | 'md';
  pulse?: boolean;
}

export function Badge({
  children,
  variant = 'neutral',
  size = 'md',
  pulse = false,
  className = '',
  ...props
}: BadgeProps) {
  const variantStyles = {
    success: 'bg-emerald-50 text-emerald-700 border-emerald-200/60',
    warning: 'bg-amber-50 text-amber-700 border-amber-200/60',
    error: 'bg-error-container/30 text-error border-error/20',
    info: 'bg-blue-50 text-blue-700 border-blue-200/60',
    teal: 'bg-secondary-container/40 text-on-secondary-container border-secondary/20',
    primary: 'bg-primary-container text-on-primary border-primary-container',
    neutral: 'bg-surface-container text-on-surface-variant border-surface-container-high',
  }[variant];

  const pulseColor = {
    success: 'bg-emerald-500',
    warning: 'bg-amber-500',
    error: 'bg-error',
    info: 'bg-blue-500',
    teal: 'bg-secondary',
    primary: 'bg-secondary-fixed',
    neutral: 'bg-outline',
  }[variant];

  const sizeStyles = {
    sm: 'text-[11px] px-2 py-0.5 gap-1',
    md: 'text-xs px-2.5 py-1 gap-1.5',
  }[size];

  return (
    <span
      className={`inline-flex items-center font-semibold rounded-full border ${variantStyles} ${sizeStyles} ${className}`}
      {...props}
    >
      {pulse && (
        <span className="relative flex h-2 w-2">
          <span
            className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${pulseColor}`}
          />
          <span className={`relative inline-flex rounded-full h-2 w-2 ${pulseColor}`} />
        </span>
      )}
      {children}
    </span>
  );
}
