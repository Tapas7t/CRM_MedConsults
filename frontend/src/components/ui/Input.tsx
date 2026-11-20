import React from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ error, leftIcon, rightIcon, className = '', disabled, id, ...props }, ref) => {
    return (
      <div className="relative flex items-center w-full">
        {leftIcon && (
          <div className="absolute left-3.5 flex items-center pointer-events-none text-on-surface-variant/70 shrink-0">
            {leftIcon}
          </div>
        )}
        <input
          ref={ref}
          id={id}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          className={`w-full bg-surface-container-low text-on-surface placeholder:text-outline/70 font-sans text-sm rounded-xl py-2.5 transition-all outline-none shadow-inner disabled:opacity-50 disabled:cursor-not-allowed ${
            leftIcon ? 'pl-11' : 'pl-3.5'
          } ${rightIcon ? 'pr-11' : 'pr-3.5'} ${
            error
              ? 'border border-error focus:ring-2 focus:ring-error/20 bg-error-container/10'
              : 'border border-outline-variant/50 focus:border-transparent focus:ring-2 focus:ring-[#0050FF]/25 focus:bg-surface-container-lowest'
          } ${className}`}
          {...props}
        />
        {rightIcon && (
          <div className="absolute right-3.5 flex items-center shrink-0">
            {rightIcon}
          </div>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
