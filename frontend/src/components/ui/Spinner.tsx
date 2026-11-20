import React from 'react';

interface SpinnerProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  color?: 'current' | 'primary' | 'white';
}

export function Spinner({
  size = 'md',
  color = 'current',
  className = '',
  ...props
}: SpinnerProps) {
  const sizeClasses = {
    xs: 'w-3.5 h-3.5 border-[2px]',
    sm: 'w-4 h-4 border-[2px]',
    md: 'w-5 h-5 border-[2.5px]',
    lg: 'w-8 h-8 border-[3px]',
  }[size];

  const colorClasses = {
    current: 'border-current border-t-transparent',
    primary: 'border-secondary border-t-transparent',
    white: 'border-white border-t-transparent',
  }[color];

  return (
    <div
      role="status"
      aria-label="Loading"
      className={`inline-block rounded-full animate-spin shrink-0 ${sizeClasses} ${colorClasses} ${className}`}
      {...props}
    >
      <span className="sr-only">Loading...</span>
    </div>
  );
}
