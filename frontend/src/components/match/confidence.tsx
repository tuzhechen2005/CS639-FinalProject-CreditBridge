import { cn } from '../../lib/utils';

// Bands from backend/app/matching/prompt.py. Suggestions below 0.3 are never shown.
export type ConfidenceBand = 'High' | 'Medium' | 'Low';

export function confidenceBand(value: number): ConfidenceBand {
  if (value >= 0.8) return 'High';
  if (value >= 0.5) return 'Medium';
  return 'Low';
}

const fill: Record<ConfidenceBand, string> = {
  High: 'bg-success',
  Medium: 'bg-warning',
  Low: 'bg-danger',
};

/**
 * A bar plus "High · 0.86", always together: the word carries the meaning, the bar is a visual
 * aid. Confidence sorts the queue; it never approves anything.
 */
export function ConfidenceMeter({ value, className }: { value: number; className?: string }) {
  const band = confidenceBand(value);
  const pct = Math.round(Math.min(Math.max(value, 0), 1) * 100);
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <div
        role="meter"
        aria-label="AI confidence"
        aria-valuemin={0}
        aria-valuemax={1}
        aria-valuenow={value}
        aria-valuetext={`${band}, ${value.toFixed(2)}`}
        className="h-2 w-24 shrink-0 overflow-hidden rounded-full bg-surface-3"
      >
        <span className={cn('block h-full rounded-full', fill[band])} style={{ width: `${pct}%` }} />
      </div>
      <span className="whitespace-nowrap text-sm font-semibold text-fg">
        {band} <span className="font-normal text-fg-muted">· {value.toFixed(2)}</span>
      </span>
    </div>
  );
}
