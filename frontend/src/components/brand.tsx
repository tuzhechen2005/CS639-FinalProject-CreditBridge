import { cn } from '../lib/utils';

/**
 * The CreditBridge mark: a simple bridge (deck, arch and three hangers) on a Badger-red tile.
 * An original geometric mark; no university crest or Bucky artwork.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn('h-8 w-8 shrink-0', className)}>
      <rect width="32" height="32" rx="8" className="fill-accent" />
      <path
        d="M5 22.5h22M8 22.5v-3.2a8 8 0 0 1 16 0v3.2M12 22.5v-3.5M16 22.5v-5M20 22.5v-3.5"
        fill="none"
        className="stroke-accent-fg"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Mark + "CreditBridge" wordmark. */
export function Brand({ className, size = 'md' }: { className?: string; size?: 'sm' | 'md' | 'lg' }) {
  const markSize = { sm: 'h-7 w-7', md: 'h-8 w-8', lg: 'h-11 w-11' }[size];
  const textSize = { sm: 'text-base', md: 'text-lg', lg: 'text-2xl' }[size];
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <BrandMark className={markSize} />
      <span className={cn('whitespace-nowrap font-display font-extrabold leading-none text-fg', textSize)}>
        Credit<span className="text-accent-text">Bridge</span>
      </span>
    </span>
  );
}
