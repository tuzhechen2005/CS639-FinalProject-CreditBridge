import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../lib/theme';
import { cn } from '../../lib/utils';

/**
 * Light/dark switch: a pill with both icons and a sliding knob, so the current state is
 * visible without reading the label. Exposed to assistive tech as a switch ("Dark theme",
 * on/off).
 */
export function ThemeToggle({ className, size = 'md' }: { className?: string; size?: 'sm' | 'md' }) {
  const { theme, toggle } = useTheme();
  const dark = theme === 'dark';
  const small = size === 'sm';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark theme"
      title={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      onClick={toggle}
      className={cn(
        'relative inline-flex shrink-0 items-center rounded-full border border-line bg-surface-2 p-0.5 transition-colors hover:border-line-strong',
        small ? 'h-8 w-[3.75rem]' : 'h-9 w-[4.25rem]',
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          'absolute left-0.5 top-0.5 rounded-full bg-surface shadow-raised transition-transform duration-200 ease-out',
          small ? 'h-[1.625rem] w-[1.625rem]' : 'h-[1.875rem] w-[1.875rem]',
          dark && (small ? 'translate-x-[1.75rem]' : 'translate-x-[2rem]'),
        )}
      />
      <span aria-hidden className={cn('relative z-10 flex flex-1 justify-center', dark ? 'text-fg-subtle' : 'text-warning-text')}>
        <Sun size={small ? 14 : 16} strokeWidth={2.25} />
      </span>
      <span aria-hidden className={cn('relative z-10 flex flex-1 justify-center', dark ? 'text-info-text' : 'text-fg-subtle')}>
        <Moon size={small ? 14 : 16} strokeWidth={2.25} />
      </span>
    </button>
  );
}
