import { useState, useRef, useEffect } from 'react';
import { Button } from './Button';
import { Icon } from './Icon';

export interface RowActionItem {
  label: string;
  onClick: () => void;
  icon?: string;
  destructive?: boolean;
  disabled?: boolean;
}

export interface RowActionsProps {
  primaryAction?: {
    label: string;
    onClick: () => void;
    icon?: string;
    disabled?: boolean;
    variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  };
  secondaryActions?: RowActionItem[];
  moreAriaLabel?: string;
  className?: string;
}

export function RowActions({
  primaryAction,
  secondaryActions = [],
  moreAriaLabel = 'More options',
  className = '',
}: RowActionsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target as Node) &&
        triggerRef.current &&
        !triggerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const hasSecondary = secondaryActions.length > 0;

  return (
    <div className={`inline-flex items-center gap-1.5 relative ${className}`}>
      {primaryAction && (
        <Button
          size="sm"
          variant={primaryAction.variant || 'outline'}
          onClick={primaryAction.onClick}
          disabled={primaryAction.disabled}
          leftIcon={primaryAction.icon ? <Icon name={primaryAction.icon} size="xs" /> : undefined}
        >
          {primaryAction.label}
        </Button>
      )}

      {hasSecondary && (
        <div className="relative">
          <button
            ref={triggerRef}
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-expanded={isOpen}
            aria-haspopup="menu"
            aria-label={moreAriaLabel}
            title={moreAriaLabel}
            className="p-1.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-teal-50 border border-transparent hover:border-teal-100 transition-colors cursor-pointer flex items-center justify-center focus-visible:ring-2 focus-visible:ring-secondary outline-none"
          >
            <Icon name="more_vert" size="sm" />
          </button>

          {isOpen && (
            <div
              ref={menuRef}
              role="menu"
              className="absolute right-0 top-full mt-1 w-44 rounded-xl bg-white border border-teal-100 shadow-lg py-1 z-30 animate-in fade-in zoom-in-95 duration-100 text-xs flex flex-col"
            >
              {secondaryActions.map((action, idx) => (
                <button
                  key={idx}
                  type="button"
                  role="menuitem"
                  disabled={action.disabled}
                  onClick={() => {
                    setIsOpen(false);
                    action.onClick();
                  }}
                  className={`w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-teal-50/60 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    action.destructive
                      ? 'text-red-600 hover:text-red-700 hover:bg-red-50/50'
                      : 'text-on-surface'
                  }`}
                >
                  {action.icon && (
                    <Icon
                      name={action.icon}
                      size="xs"
                      className={action.destructive ? 'text-red-500' : 'text-secondary'}
                    />
                  )}
                  <span>{action.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
