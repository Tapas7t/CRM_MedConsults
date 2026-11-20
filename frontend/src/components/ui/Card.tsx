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
      'bg-surface-container-lowest border border-outline-variant/30 rounded-2xl shadow-[0_4px_6px_-1px_rgba(11,31,58,0.03),0_12px_24px_-4px_rgba(11,31,58,0.06)]',
    elevated:
      'bg-surface-container-lowest border border-outline-variant/40 rounded-3xl shadow-[0_12px_48px_rgba(11,31,58,0.08)]',
    glass:
      'bg-surface-container-lowest/90 backdrop-blur-xl border border-white/40 rounded-3xl shadow-[0_12px_36px_-6px_rgba(11,31,58,0.08)]',
    subtle:
      'bg-surface-container-low border border-surface-container-high rounded-2xl shadow-inner',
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
