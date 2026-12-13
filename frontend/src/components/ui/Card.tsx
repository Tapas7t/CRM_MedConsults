import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'elevated' | 'glass' | 'subtle';
  padding?: 'none' | 'sm' | 'md' | 'lg' | 'xl';
}

export function Card({
  children,
  variant = 'default',
  padding = 'lg',
  className = '',
  ...props
}: CardProps) {
  const variantStyles = {
    default:
      'bg-white border border-teal-100/80 rounded-2xl shadow-clinical-card',
    elevated:
      'bg-white border border-teal-100/90 rounded-3xl shadow-clinical-elevated',
    glass:
      'bg-white/90 backdrop-blur-xl border border-teal-100/80 rounded-3xl shadow-clinical-elevated',
    subtle:
      'bg-surface-container-low border border-teal-100/60 rounded-2xl shadow-inner',
  }[variant];

  const paddingStyles = {
    none: 'p-0',
    sm: 'p-3 sm:p-4',
    md: 'p-4 sm:p-6',
    lg: 'p-6 sm:p-8',
    xl: 'p-8 sm:p-10',
  }[padding];

  return (
    <div className={`${variantStyles} ${paddingStyles} ${className}`} {...props}>
      {children}
    </div>
  );
}
