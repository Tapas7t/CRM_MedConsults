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
      'inline-flex items-center justify-center font-semibold rounded-xl transition-all duration-200 outline-none select-none disabled:opacity-50 disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-offset-2';

    const sizeStyles = {
      sm: 'text-xs px-3 py-1.5 gap-1.5',
      md: 'text-sm px-4 py-2.5 gap-2',
      lg: 'text-base px-6 py-3.5 gap-2.5',
    }[size];

    const variantStyles = {
      primary:
        'bg-gradient-to-r from-[#0050FF] to-[#00D6FF] text-white shadow-[0_4px_14px_rgba(0,80,255,0.25)] hover:shadow-[0_6px_20px_rgba(0,80,255,0.4)] hover:brightness-105 active:scale-[0.99] focus-visible:ring-[#0050FF]',
      secondary:
        'bg-secondary text-on-secondary hover:bg-secondary/90 active:scale-[0.99] shadow-sm focus-visible:ring-secondary',
      outline:
        'border border-outline-variant/60 bg-surface-container-lowest text-on-surface hover:bg-surface-container-low active:bg-surface-container focus-visible:ring-[#0050FF]',
      ghost:
        'text-on-surface hover:bg-surface-container-high/60 active:bg-surface-container-highest focus-visible:ring-[#0050FF]',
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
