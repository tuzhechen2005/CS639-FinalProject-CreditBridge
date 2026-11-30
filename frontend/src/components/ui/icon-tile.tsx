import { cn } from '../../lib/utils';

/**
 * An icon on a rounded tile: red on pale red (`accent`), as on Madgrades, or grey (`neutral`).
 * For empty states, stat tiles and feature lists. Decorative: give the meaning in nearby text.
 */
export function IconTile({
  children,
  tone = 'accent',
  size = 'md',
  className,
}: {
  children: React.ReactNode;
  tone?: 'accent' | 'neutral' | 'warning' | 'danger';
  size?: 'sm' | 'md';
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-xl',
        tone === 'accent' && 'bg-accent-soft text-accent-text',
        tone === 'neutral' && 'bg-surface-2 text-fg-muted',
        tone === 'warning' && 'bg-warning text-warning-fg',
        tone === 'danger' && 'bg-danger text-danger-fg',
        size === 'md' ? 'h-11 w-11' : 'h-8 w-8 rounded-lg',
        className,
      )}
    >
      {children}
    </span>
  );
}
