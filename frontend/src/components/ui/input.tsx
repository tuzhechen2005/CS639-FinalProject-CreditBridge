import { forwardRef } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';

const field =
  'w-full rounded-lg border border-line-strong bg-surface text-fg shadow-[inset_0_1px_1px_rgb(var(--shadow)/0.04)] ' +
  'transition-colors placeholder:text-fg-subtle hover:border-fg-subtle focus:border-focus ' +
  'disabled:cursor-not-allowed disabled:opacity-60';

type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ className, ...props }, ref) {
  return <input ref={ref} className={cn(field, 'h-10 px-3 text-sm', className)} {...props} />;
});

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(field, 'resize-none px-3 py-2 text-sm', className)} {...props} />;
}

/** Native <select> (keyboard and screen-reader behaviour for free) with a token-coloured chevron. */
export function Select({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className={cn('relative', className)}>
      <select className={cn(field, 'h-10 appearance-none pl-3 pr-9 text-sm')} {...props}>
        {children}
      </select>
      <ChevronDown aria-hidden size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-fg-subtle" />
    </div>
  );
}

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn('mb-1.5 block text-sm font-semibold text-fg-muted', className)} {...props} />;
}

export function Hint({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('mt-1.5 text-xs text-fg-subtle', className)} {...props} />;
}

/** Checkbox with the accent colour; pair with a <label> wrapper for the text. */
export function Checkbox({ className, ...props }: Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  return (
    <input
      type="checkbox"
      className={cn('h-4 w-4 shrink-0 cursor-pointer rounded border-line-strong accent-accent', className)}
      {...props}
    />
  );
}
