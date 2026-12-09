import React from 'react';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: string;
  options?: Array<{ label: string; value: string | number; disabled?: boolean }>;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ error, options, children, className = '', disabled, id, ...props }, ref) => {
    return (
      <div className="relative flex items-center w-full">
        <select
          ref={ref}
          id={id}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          className={`w-full bg-white text-on-surface font-sans text-sm rounded-xl pl-3.5 pr-10 py-2 transition-all outline-none shadow-xs appearance-none disabled:opacity-50 disabled:bg-slate-50 disabled:cursor-not-allowed ${
            error
              ? 'border border-error focus:ring-2 focus:ring-error/20 bg-error-container/10'
              : 'border border-slate-200 focus:border-secondary focus:ring-2 focus:ring-secondary/20'
          } ${className}`}
          {...props}
        >
          {options
            ? options.map((opt) => (
                <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                  {opt.label}
                </option>
              ))
            : children}
        </select>
        <div className="absolute right-3.5 pointer-events-none flex items-center text-on-surface-variant">
          <span className="material-symbols-outlined text-[16px] text-on-surface-variant">expand_more</span>
        </div>
      </div>
    );
  }
);

Select.displayName = 'Select';
