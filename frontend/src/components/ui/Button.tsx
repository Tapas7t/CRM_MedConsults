import React from 'react';
import { Spinner } from './Spinner';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      disabled = false,
      leftIcon,
      rightIcon,
      className = '',
      type = 'button',
      ...props
    },
    ref
  ) => {
    const baseStyles =
      'inline-flex items-center justify-center font-semibold rounded-full transition-all duration-200 outline-none select-none disabled:opacity-50 disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-offset-2';

    const sizeStyles = {
      sm: 'text-xs px-3.5 py-1.5 gap-1.5',
      md: 'text-sm px-4 py-2 gap-2 font-medium',
      lg: 'text-base px-7 py-3.5 gap-2.5',
    }[size];

    const variantStyles = {
      primary:
        'bg-primary hover:bg-on-surface text-white shadow-sm hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] focus-visible:ring-secondary',
      secondary:
        'bg-white text-on-surface border border-slate-200 hover:border-secondary hover:bg-teal-50/50 shadow-xs active:translate-y-0 active:scale-[0.99] focus-visible:ring-secondary',
      outline:
        'border border-slate-200 bg-white text-on-surface hover:bg-teal-50/70 hover:border-secondary active:bg-teal-100/60 focus-visible:ring-secondary',
      ghost:
        'text-on-surface hover:bg-teal-50/80 active:bg-teal-100/80 focus-visible:ring-secondary',
      danger:
        'bg-error text-on-error hover:bg-error/90 active:scale-[0.99] shadow-sm focus-visible:ring-error',
    }[variant];

    const isDisabled = disabled || isLoading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={isLoading}
        className={`${baseStyles} ${sizeStyles} ${variantStyles} ${className}`}
        {...props}
      >
        {isLoading && <Spinner size={size === 'lg' ? 'md' : 'sm'} color="white" />}
        {!isLoading && leftIcon && <span className="inline-flex shrink-0">{leftIcon}</span>}
        <span>{children}</span>
        {!isLoading && rightIcon && <span className="inline-flex shrink-0">{rightIcon}</span>}
      </button>
    );
  }
);

Button.displayName = 'Button';
