import React, { useEffect, useRef } from 'react';
import { Button } from './Button';
import { Icon } from './Icon';

export interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
}

export function Drawer({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
}: DrawerProps) {
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };

    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const sizeClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
  }[size];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Drawer'}
      className="fixed inset-0 z-50 flex justify-end"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Surface */}
      <div
        ref={drawerRef}
        className={`relative w-full ${sizeClasses} bg-white h-full shadow-2xl border-l border-teal-100/80 flex flex-col z-10 animate-in slide-in-from-right duration-200 ease-out`}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 pb-4 border-b border-slate-100 shrink-0">
          <div className="flex flex-col min-w-0 pr-4">
            {title && (
              <h2 className="text-lg font-bold text-on-surface tracking-tight font-headline truncate">
                {title}
              </h2>
            )}
            {description && (
              <p className="text-xs text-on-surface-variant mt-0.5 truncate">{description}</p>
            )}
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label="Close drawer"
            className="!p-1.5 rounded-full text-on-surface-variant hover:text-on-surface shrink-0"
          >
            <Icon name="close" size="lg" />
          </Button>
        </div>

        {/* Body */}
        <div className="flex-1 p-6 overflow-y-auto text-on-surface space-y-4">
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div className="p-4 border-t border-slate-100 bg-surface-container-low flex items-center justify-end gap-3 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
