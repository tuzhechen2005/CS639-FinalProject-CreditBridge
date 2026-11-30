import { Link } from 'react-router-dom';
import { cn } from '../../lib/utils';
import { IconTile } from './icon-tile';

/**
 * A count with a label, for dashboard and queue headers. With `to`, the tile is a link (e.g. to
 * the list filtered to that count); `active` marks the filter that is on.
 */
export function StatTile({
  label,
  value,
  icon,
  hint,
  to,
  active = false,
  tone = 'default',
  className,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  icon?: React.ReactNode;
  hint?: React.ReactNode;
  to?: string;
  active?: boolean;
  /** `warning`: amber, for a count the user has to act on. `danger`: red, for something wrong. */
  tone?: 'default' | 'warning' | 'danger';
  className?: string;
}) {
  const classes = cn(
    'flex items-center gap-3 rounded-xl border bg-surface p-3 shadow-card sm:p-4',
    tone === 'warning' && 'border-warning bg-warning-soft',
    tone === 'danger' && 'border-danger bg-danger-soft',
    tone === 'default' && 'border-line',
    active && (tone === 'default' ? 'border-accent ring-2 ring-accent-soft' : tone === 'warning' ? 'ring-2 ring-warning' : 'ring-2 ring-danger'),
    to &&
      !active &&
      (tone === 'default'
        ? 'transition-colors hover:border-line-strong hover:bg-surface-2'
        : cn('transition-shadow hover:ring-1', tone === 'warning' ? 'hover:ring-warning' : 'hover:ring-danger')),
    className,
  );
  const body = (
    <>
      {/* The icon is decoration: dropped on phones to save room. */}
      {icon && (
        <IconTile tone={tone === 'default' ? 'accent' : tone} className="hidden sm:inline-flex">
          {icon}
        </IconTile>
      )}
      <div className="min-w-0">
        <p className="font-display text-2xl font-extrabold leading-tight text-fg">{value}</p>
        <p className={cn('text-sm font-semibold', tone === 'warning' ? 'text-warning-text' : tone === 'danger' ? 'text-danger-text' : 'text-fg-muted')}>{label}</p>
        {hint && <p className="text-xs text-fg-subtle">{hint}</p>}
      </div>
    </>
  );

  return to ? (
    <Link to={to} aria-current={active ? 'true' : undefined} className={classes}>
      {body}
    </Link>
  ) : (
    <div className={classes}>{body}</div>
  );
}
