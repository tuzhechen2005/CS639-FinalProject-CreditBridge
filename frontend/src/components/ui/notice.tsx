import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';
import { cn } from '../../lib/utils';

type NoticeTone = 'danger' | 'success' | 'warning' | 'info';

const styles: Record<NoticeTone, { box: string; Icon: typeof Info }> = {
  danger: { box: 'border-danger/30 bg-danger-soft text-danger-text', Icon: CircleAlert },
  success: { box: 'border-success/30 bg-success-soft text-success-text', Icon: CircleCheck },
  warning: { box: 'border-warning/30 bg-warning-soft text-warning-text', Icon: TriangleAlert },
  info: { box: 'border-info/30 bg-info-soft text-info-text', Icon: Info },
};

/** Inline status message (errors, confirmations). Errors are announced to screen readers. */
export function Notice({
  tone = 'danger',
  className,
  children,
}: {
  tone?: NoticeTone;
  className?: string;
  children: React.ReactNode;
}) {
  const { box, Icon } = styles[tone];
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn('flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm font-medium', box, className)}
    >
      <Icon aria-hidden size={16} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
