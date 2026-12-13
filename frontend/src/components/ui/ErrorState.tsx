import { Card } from './Card';
import { Button } from './Button';
import { Icon } from './Icon';

export interface ErrorStateProps {
  title: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

/** Retryable inline error panel for failed page or section queries. */
export function ErrorState({ title, message, onRetry, retryLabel = 'Try again', className = '' }: ErrorStateProps) {
  return (
    <Card
      padding="lg"
      role="alert"
      className={`text-center py-10 flex flex-col items-center justify-center gap-3 ${className}`}
    >
      <Icon name="error" size="lg" className="text-error" />
      <h3 className="font-headline font-bold text-lg text-on-surface">{title}</h3>
      {message && <p className="text-xs text-on-surface-variant max-w-md">{message}</p>}
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="mt-1">
          {retryLabel}
        </Button>
      )}
    </Card>
  );
}
