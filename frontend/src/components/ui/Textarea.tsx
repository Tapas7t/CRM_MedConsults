import React from 'react';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ error, className = '', disabled, id, rows = 3, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        id={id}
        rows={rows}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        className={`w-full bg-white text-on-surface placeholder:text-on-surface-variant font-sans text-sm rounded-xl px-3.5 py-2.5 transition-all outline-none shadow-xs resize-y disabled:opacity-50 disabled:bg-slate-50 disabled:cursor-not-allowed ${
          error
            ? 'border border-error focus:ring-2 focus:ring-error/20 bg-error-container/10'
            : 'border border-slate-200 focus:border-secondary focus:ring-2 focus:ring-secondary/20'
        } ${className}`}
        {...props}
      />
    );
  }
);

Textarea.displayName = 'Textarea';
