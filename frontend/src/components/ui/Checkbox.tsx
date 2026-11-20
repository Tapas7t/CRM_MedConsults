import React from 'react';

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: React.ReactNode;
  description?: React.ReactNode;
  error?: string;
}

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ label, description, error, className = '', id, disabled, checked, ...props }, ref) => {
    const generatedId = React.useId();
    const checkboxId = id || generatedId;

    return (
      <div className={`flex items-start gap-2.5 select-none ${className}`}>
        <div className="relative flex items-center justify-center pt-0.5">
          <input
            ref={ref}
            type="checkbox"
            id={checkboxId}
            disabled={disabled}
            checked={checked}
            aria-invalid={Boolean(error)}
            className="peer sr-only"
            {...props}
          />
          <div className="w-5 h-5 rounded-md border border-slate-300 bg-white peer-checked:bg-[#0D3B3E] peer-checked:border-[#0D3B3E] transition-all flex items-center justify-center peer-focus-visible:ring-2 peer-focus-visible:ring-[#3FA396]/40 peer-disabled:opacity-50 peer-disabled:cursor-not-allowed">
            <span className="material-symbols-outlined text-white text-[16px] opacity-0 peer-checked:opacity-100 font-bold transition-opacity">
              check
            </span>
          </div>
        </div>
        {(label || description) && (
          <div className="flex flex-col text-sm">
            {label && (
              <label
                htmlFor={checkboxId}
                className="font-medium text-[#0F292B] cursor-pointer"
              >
                {label}
              </label>
            )}
            {description && (
              <p className="text-xs text-[#4A6062] mt-0.5">{description}</p>
            )}
            {error && <span className="text-xs text-error mt-1">{error}</span>}
          </div>
        )}
      </div>
    );
  }
);

Checkbox.displayName = 'Checkbox';
