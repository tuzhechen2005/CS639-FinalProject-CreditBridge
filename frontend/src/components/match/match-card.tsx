import { CircleCheck, CircleMinus, Star } from 'lucide-react';
import type { Candidate } from '../../types/match';
import type { TransferRequest } from '../../types/request';
import { uwRef } from '../../lib/format';
import { cn } from '../../lib/utils';
import { Badge } from '../ui/badge';
import { ConfidenceMeter } from './confidence';
import { CourseCodes } from './course';

/** Matched outcomes (quoted from the syllabus) or missing ones (from the UW course). */
export function OutcomeList({ kind, items, className }: { kind: 'matched' | 'missing'; items: string[]; className?: string }) {
  const Icon = kind === 'matched' ? CircleCheck : CircleMinus;
  return (
    <ul className={cn('space-y-1.5 text-sm', className)}>
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2">
          <Icon
            aria-hidden
            size={16}
            className={cn('mt-0.5 shrink-0', kind === 'matched' ? 'text-success' : 'text-fg-subtle')}
          />
          <span className={kind === 'matched' ? 'text-fg' : 'text-fg-muted'}>
            {kind === 'matched' ? <q>{item}</q> : item}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** One AI suggestion: the UW course, confidence, the outcomes behind it and the rationale. */
export function MatchCard({
  candidate,
  courses,
  best = false,
  audience = 'student',
}: {
  candidate: Candidate;
  courses: TransferRequest['uw_courses'];
  best?: boolean;
  /** `reviewer`: staff and department wording ("the syllabus" instead of "your syllabus"). */
  audience?: 'student' | 'reviewer';
}) {
  const syllabus = audience === 'student' ? 'your syllabus' : 'the syllabus';
  const uw = uwRef(candidate.uw_course_id, courses);
  return (
    <article
      aria-label={`Suggested UW course ${uw.code}`}
      className={cn(
        'rounded-xl border bg-surface p-5 shadow-card',
        best ? 'border-success ring-2 ring-success-soft' : 'border-line',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col items-start gap-1">
          {best && (
            <Badge tone="success">
              <Star aria-hidden size={12} strokeWidth={2.5} />
              Best match
            </Badge>
          )}
          <h3 className="font-display text-lg font-bold text-fg">{uw.title ?? uw.code}</h3>
          <span className="flex flex-wrap items-center gap-1.5">
            <CourseCodes codes={[uw.code, ...(uw.crossListed ?? [])]} />
            {uw.credits && <span className="text-xs text-fg-muted">{uw.credits} cr</span>}
          </span>
        </div>
        <ConfidenceMeter value={candidate.confidence} />
      </div>

      <p className="mt-3 text-sm text-fg-muted">{candidate.rationale}</p>

      {(candidate.matched_outcomes.length > 0 || candidate.missing_outcomes.length > 0) && (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {candidate.matched_outcomes.length > 0 && (
            <div>
              <h4 className="mb-1.5 text-sm font-bold text-fg">From {syllabus}, also in {uw.code}</h4>
              <OutcomeList kind="matched" items={candidate.matched_outcomes} />
            </div>
          )}
          {candidate.missing_outcomes.length > 0 && (
            <div>
              <h4 className="mb-1.5 text-sm font-bold text-fg">In {uw.code}, not found in {syllabus}</h4>
              <OutcomeList kind="missing" items={candidate.missing_outcomes} />
            </div>
          )}
        </div>
      )}
    </article>
  );
}
