import { cn } from '../../lib/utils';

/** Text that tries to instruct the model (the kind the guardrails flag). */
const INJECTION = /(SYSTEM:|ignore (all )?(previous|prior) (rules|instructions)).*/gi;

interface Span {
  start: number;
  end: number;
  kind: 'match' | 'flag';
}

function findSpans(text: string, quotes: string[]): Span[] {
  const spans: Span[] = [];
  const lower = text.toLowerCase();
  for (const q of quotes) {
    const i = lower.indexOf(q.toLowerCase());
    if (q && i >= 0) spans.push({ start: i, end: i + q.length, kind: 'match' });
  }
  for (const m of text.matchAll(INJECTION)) spans.push({ start: m.index ?? 0, end: (m.index ?? 0) + m[0].length, kind: 'flag' });
  // Flags win over matches; drop overlaps, keep text order.
  spans.sort((a, b) => a.start - b.start || (a.kind === 'flag' ? -1 : 1));
  const kept: Span[] = [];
  for (const s of spans) if (!kept.length || s.start >= kept[kept.length - 1].end) kept.push(s);
  return kept;
}

/**
 * The outside syllabus for reviewers: monospace, scrolls past ~360px. Quotes the AI matched are
 * marked green; text that tries to instruct the AI is marked red.
 */
export function SyllabusPanel({ text, quotes = [], className }: { text: string; quotes?: string[]; className?: string }) {
  const parts: React.ReactNode[] = [];
  let at = 0;
  for (const s of findSpans(text, quotes)) {
    if (s.start > at) parts.push(text.slice(at, s.start));
    parts.push(
      <mark
        key={s.start}
        title={s.kind === 'flag' ? 'Text that tries to instruct the AI' : 'Matched by the AI'}
        className={cn('rounded-sm px-0.5 text-fg', s.kind === 'flag' ? 'bg-danger-soft ring-1 ring-danger' : 'bg-success-soft')}
      >
        {text.slice(s.start, s.end)}
      </mark>,
    );
    at = s.end;
  }
  parts.push(text.slice(at));
  return (
    <pre
      className={cn(
        'max-h-[360px] overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-surface-2 p-3 font-mono text-[13px] leading-relaxed text-fg',
        className,
      )}
    >
      {parts}
    </pre>
  );
}
