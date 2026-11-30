import { ShieldAlert, type LucideIcon } from 'lucide-react';
import { aiOutcome } from '../../lib/ai';
import { formatDate } from '../../lib/format';
import { cn } from '../../lib/utils';
import type { TransferRequest } from '../../types/request';
import { MatchCard } from '../match/match-card';
import { OutcomeBadge } from '../match/status';
import { SyllabusPanel } from '../match/syllabus-panel';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { RequestPair } from './request-summary';

// Pieces shared by the staff review page and the department decision page.

/** `Northfield College · 4 cr · Fall 2025 · Student S-31877`. */
export function caseMeta(req: TransferRequest) {
  return [req.outside.school, `${req.outside.credits} cr`, req.outside.term, `Student ${req.student_id}`]
    .filter(Boolean)
    .join(' · ');
}

/** The evidence, side by side: the syllabus on the left, the AI's estimate and suggestions on the
 * right. A failed guardrail check replaces the suggestions with its reasons. */
export function CaseEvidence({ req }: { req: TransferRequest }) {
  const m = req.match;
  const top = m?.candidates[0];
  const outcome = aiOutcome(m);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Syllabus</CardTitle>
          <CardDescription>
            As the student pasted it. Green: text the AI matched. Red: text that tries to instruct the AI.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SyllabusPanel
            text={req.syllabus_text}
            quotes={m?.needs_manual_review ? [] : top?.matched_outcomes}
            className="max-h-[520px]"
          />
        </CardContent>
      </Card>

      <section aria-label="AI estimate" className="space-y-3">
        <div className="rounded-xl border border-dashed border-line-strong bg-surface p-4">
          <h2 className="text-sm font-bold text-fg-muted">AI estimate</h2>
          {m?.needs_manual_review ? (
            <div className="mt-2 flex items-start gap-2 text-sm text-danger-text">
              <ShieldAlert aria-hidden size={16} className="mt-0.5 shrink-0" />
              <div>
                <strong>The AI output failed a check and was not used. Review this one by hand.</strong>
                <ul className="mt-1 list-disc pl-5">
                  {m.review_reasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : outcome ? (
            <>
              <div className="mt-1.5">
                <OutcomeBadge outcome={outcome} ai />
              </div>
              <p className="mt-1.5 text-sm text-fg-muted">Confidence sorts the queue. It never decides anything: you do.</p>
            </>
          ) : (
            <p className="mt-1.5 text-sm text-fg-muted">
              {m
                ? `The AI had too little information to suggest a course. Missing: ${m.missing_information.join('; ') || 'details'}.`
                : 'Matching was unavailable when this was submitted. Compare the syllabus with UW courses by hand.'}
            </p>
          )}
        </div>
        {!m?.needs_manual_review &&
          m?.candidates.map((c, i) => (
            <MatchCard
              key={c.uw_course_id}
              candidate={c}
              courses={req.uw_courses}
              best={i === 0 && outcome === 'equivalent'}
              audience="reviewer"
            />
          ))}
      </section>
    </div>
  );
}

/** One choice in a decision form: a radio styled as a card, tinted when chosen. */
export function OptionCard({
  name,
  value,
  checked,
  onChange,
  Icon,
  label,
  help,
  chosenClass,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: () => void;
  Icon: LucideIcon;
  label: string;
  help: string;
  /** Border and background when chosen, e.g. 'border-success bg-success-soft'. */
  chosenClass: string;
}) {
  return (
    <label
      className={cn(
        'flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 transition-colors',
        checked ? chosenClass : 'border-line-strong hover:bg-surface-2',
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={onChange}
        className="mt-1 h-4 w-4 shrink-0 accent-accent"
      />
      <span>
        <span className="flex items-center gap-1.5 text-sm font-bold text-fg">
          <Icon aria-hidden size={16} />
          {label}
        </span>
        <span className="mt-0.5 block text-[13px] text-fg-muted">{help}</span>
      </span>
    </label>
  );
}

/** A request that is already decided: shown instead of the form. */
export function DecisionSummary({ req }: { req: TransferRequest }) {
  if (!req.decision) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Decision</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <OutcomeBadge outcome={req.decision.outcome} />
        <RequestPair req={req} />
        <p className="text-sm text-fg">{req.decision.note}</p>
        <p className="text-[13px] text-fg-muted">
          Decided by {req.decision.decided_by === 'staff' ? 'registrar staff' : 'the department'} on{' '}
          {formatDate(req.decision.decided_at)}
        </p>
      </CardContent>
    </Card>
  );
}
