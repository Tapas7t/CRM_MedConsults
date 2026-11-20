import React from 'react';

export interface FormFieldProps {
  label?: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function FormField({
  label,
  htmlFor,
  error,
  hint,
  required = false,
  children,
  className = '',
}: FormFieldProps) {
  return (
    <div className={`flex flex-col gap-1.5 w-full ${className}`}>
      {label && (
        <label
          htmlFor={htmlFor}
          className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-on-surface"
        >
          <span>
            {label}
            {required && <span className="text-error ml-1">*</span>}
          </span>
          {hint && !error && (
            <span className="text-[11px] font-normal lowercase tracking-normal text-on-surface-variant">
              {hint}
            </span>
          )}
        </label>
      )}
      {children}
      {error && (
        <div className="flex items-center gap-1 text-xs text-error mt-0.5 animate-fadeIn">
          <span className="material-symbols-outlined text-[14px]">error</span>
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
