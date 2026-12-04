import { formatPresence } from '../../lib/labels';

/** Heartbeat window after which an online doctor is treated as offline (matches the API rule). */
export const PRESENCE_HEARTBEAT_WINDOW_MS = 2 * 60 * 1000;

/** True when the doctor toggled online and the last heartbeat is younger than 2 minutes. */
export function isPresenceOnline(
  isOnline: boolean | undefined | null,
  lastSeenAt: string | Date | undefined | null,
  now: number = Date.now()
): boolean {
  if (!isOnline || !lastSeenAt) return false;
  const seen = new Date(lastSeenAt).getTime();
  if (Number.isNaN(seen)) return false;
  return now - seen < PRESENCE_HEARTBEAT_WINDOW_MS;
}

export interface PresenceDotProps {
  online: boolean;
  /** Show the "Online" / "Offline" text next to the dot. */
  showLabel?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

/** Small accessible presence indicator used in doctor tables, drawers and lists. */
export function PresenceDot({ online, showLabel = false, size = 'sm', className = '' }: PresenceDotProps) {
  const label = formatPresence(online);
  const dotSize = size === 'md' ? 'w-2.5 h-2.5' : 'w-2 h-2';
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`} data-testid="presence-dot">
      <span
        className={`${dotSize} rounded-full shrink-0 ${online ? 'bg-emerald-500' : 'bg-slate-300'}`}
        role="img"
        aria-label={label}
        title={label}
      />
      {showLabel && <span className="text-xs font-medium text-on-surface-variant">{label}</span>}
    </span>
  );
}
