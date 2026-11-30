import { cn } from '../../lib/utils';
import { IconTile } from './icon-tile';

/** A count with a label, for dashboard and queue headers. */
export function StatTile({
  label,
  value,
  icon,
  hint,
  className,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  icon?: React.ReactNode;
  hint?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex items-center gap-3 rounded-xl border border-line bg-surface p-3 shadow-card sm:p-4', className)}>
      {/* The icon is decoration: dropped on phones to save room. */}
      {icon && <IconTile className="hidden sm:inline-flex">{icon}</IconTile>}
      <div className="min-w-0">
        <p className="font-display text-2xl font-extrabold leading-tight text-fg">{value}</p>
        <p className="text-sm font-semibold text-fg-muted">{label}</p>
        {hint && <p className="text-xs text-fg-subtle">{hint}</p>}
      </div>
    </div>
  );
}
