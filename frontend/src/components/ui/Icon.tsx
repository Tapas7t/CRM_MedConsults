import React from 'react';

export interface IconProps extends React.HTMLAttributes<HTMLSpanElement> {
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

export function Icon({
  name,
  size = 'md',
  className = '',
  'aria-hidden': ariaHidden = true,
  ...props
}: IconProps) {
  const sizeClasses = {
    xs: 'text-[14px]',
    sm: 'text-[16px]',
    md: 'text-[18px]',
    lg: 'text-[22px]',
    xl: 'text-[26px]',
  }[size];

  return (
    <span
      className={`material-symbols-outlined select-none inline-flex items-center justify-center leading-none ${sizeClasses} ${className}`}
      aria-hidden={ariaHidden}
      {...props}
    >
      {name}
    </span>
  );
}
