import { Link, type LinkProps } from 'react-router-dom';
import { cn } from '../../lib/utils';

type Variant = 'default' | 'success' | 'warning' | 'outline' | 'ghost' | 'destructive' | 'soft';
type Size = 'sm' | 'md' | 'lg' | 'xl' | 'icon';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

/** The button look, for a <button> or a link that should look like one. */
export function buttonClasses({
  variant = 'default',
  size = 'md',
  className,
}: { variant?: Variant; size?: Size; className?: string } = {}) {
  return cn(
    'inline-flex select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-semibold',
    'transition-[color,background-color,border-color,box-shadow,transform] duration-150 active:translate-y-px',
    'disabled:pointer-events-none disabled:opacity-45',
    variant === 'default' && 'bg-accent text-accent-fg shadow-card hover:bg-accent-hover',
    variant === 'success' && 'bg-success text-success-fg shadow-card hover:bg-success/90',
    variant === 'warning' && 'bg-warning text-warning-fg shadow-card hover:bg-warning/90',
    variant === 'outline' && 'border border-line-strong bg-surface text-fg hover:bg-surface-2',
    variant === 'ghost' && 'text-fg-muted hover:bg-surface-2 hover:text-fg',
    variant === 'soft' && 'bg-accent-soft text-accent-text hover:bg-accent/15',
    variant === 'destructive' &&
      'border border-danger/40 bg-danger-soft text-danger-text hover:border-danger hover:bg-danger hover:text-danger-fg',
    size === 'sm' && 'h-8 px-3 text-sm',
    size === 'md' && 'h-10 px-4 text-sm',
    size === 'lg' && 'h-12 px-6 text-base',
    size === 'xl' && 'h-16 rounded-xl px-10 font-display text-2xl font-bold',
    size === 'icon' && 'h-9 w-9 p-0',
    className,
  );
}

/** Focus styling comes from the global :focus-visible ring in theme/base.css. */
export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={buttonClasses({ variant, size, className })} {...props} />;
}

/** A router link that looks like a button (navigation stays a link for screen readers). */
export function ButtonLink({
  className,
  variant,
  size,
  ...props
}: LinkProps & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClasses({ variant, size, className })} {...props} />;
}
