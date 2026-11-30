import { ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';

/** Extra detail that opens on click (a native <details>), never only on hover. */
export function DetailsDisclosure({
  summary,
  children,
  defaultOpen,
  className,
}: {
  summary: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
  className?: string;
}) {
  return (
    <details open={defaultOpen} className={cn('group', className)}>
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-md text-sm font-semibold text-fg-muted hover:text-fg [&::-webkit-details-marker]:hidden">
        <ChevronRight aria-hidden size={16} className="transition-transform group-open:rotate-90" />
        {summary}
      </summary>
      <div className="mt-2">{children}</div>
    </details>
  );
}
