import { cn } from '../../lib/utils';

export type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info';

// Square-cornered labels with a hard 1px border in the tone colour, so a status reads like a
// stamp rather than a soft pill. 13px: never smaller than the text around it.
const tones: Record<Tone, string> = {
  neutral: 'border-line-strong bg-surface-3 text-fg-muted',
  accent: 'border-accent bg-accent-soft text-accent-text',
  success: 'border-success bg-success-soft text-success-text',
  warning: 'border-warning bg-warning-soft text-warning-text',
  danger: 'border-danger bg-danger-soft text-danger-text',
  info: 'border-info bg-info-soft text-info-text',
};

// Filled, for states that need attention now (the student must act, or the answer is no).
const solidTones: Record<Tone, string> = {
  neutral: 'border-line-strong bg-surface-3 text-fg', // no filled grey: grey is never urgent
  accent: 'border-accent bg-accent text-accent-fg',
  success: 'border-success bg-success text-success-fg',
  warning: 'border-warning bg-warning text-warning-fg',
  danger: 'border-danger bg-danger text-danger-fg',
  info: 'border-info bg-info text-info-fg',
};

export function Badge({
  tone = 'neutral',
  solid = false,
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: Tone; solid?: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm border px-2 py-0.5',
        'text-[13px] font-semibold leading-5',
        solid ? solidTones[tone] : tones[tone],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
