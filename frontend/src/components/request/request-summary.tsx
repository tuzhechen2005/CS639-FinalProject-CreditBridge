import { aiOutcome } from '../../lib/ai';
import type { TransferRequest } from '../../types/request';
import { outsideRef, uwRef } from '../../lib/format';
import { cn } from '../../lib/utils';
import { CoursePair, type CourseRef } from '../match/course';
import { OutcomeBadge, StatusBadge } from '../match/status';

// How a request reads in a list or a page header: what it counts as, and where it is. A staff
// decision always wins over the AI estimate, and the two never look the same.

export { aiOutcome };

/** The UW side of the course pair: the decision's courses, else the AI's best match. */
/**
 * The UW side of the course pair: the decision's courses, else the AI's best match. Without a UW
 * course, `emptyLabel` says what happens instead: `kind: 'target'` when it is still what the course
 * transfers as (elective credit, shown like a course), `'problem'` when the student must act.
 */
function uwSide(req: TransferRequest): { uw: CourseRef[]; emptyLabel: string; kind?: 'target' | 'problem' } {
  const elective = `${req.department} elective`;
  if (req.decision) {
    const { outcome, uw_course_ids } = req.decision;
    return {
      uw: uw_course_ids.map((id) => uwRef(id, req.uw_courses)),
      emptyLabel: outcome === 'elective_credit' ? elective : outcome === 'not_approved' ? 'Does not transfer' : 'No UW equivalent',
      kind: outcome === 'elective_credit' ? 'target' : undefined,
    };
  }
  const outcome = aiOutcome(req.match);
  const top = req.match?.candidates[0];
  if (outcome === 'equivalent' && top) return { uw: [uwRef(top.uw_course_id, req.uw_courses)], emptyLabel: '' };
  if (outcome === 'elective_credit') return { uw: [], emptyLabel: elective, kind: 'target' };
  if (outcome === 'no_match') return { uw: [], emptyLabel: 'No UW equivalent' };
  if (req.match?.recommendation === 'insufficient_info' && !req.match.needs_manual_review) {
    // What's missing is on the request page; the list only flags the problem, in red.
    return { uw: [], emptyLabel: 'Requires More Info', kind: 'problem' };
  }
  return { uw: [], emptyLabel: 'Staff will match it by hand' };
}

export function RequestPair({ req, className }: { req: TransferRequest; className?: string }) {
  const { uw, emptyLabel } = uwSide(req);
  return <CoursePair outside={outsideRef(req.outside)} uw={uw} emptyLabel={emptyLabel} className={className} />;
}

/** The outside course on one line: `CSC 211 Data Structures in Java`. */
export function OutsideLine({ req }: { req: TransferRequest }) {
  return (
    <span className="block min-w-0 truncate text-sm text-fg" title={`${req.outside.code} · ${req.outside.title}`}>
      <span className="font-mono font-semibold">{req.outside.code}</span>
      <span className="ml-2">{req.outside.title}</span>
    </span>
  );
}

/** The UW side on one line: `COMP SCI 300 Programming II`, or what it transfers as instead. */
export function UwLine({ req }: { req: TransferRequest }) {
  const { uw, emptyLabel, kind } = uwSide(req);
  if (kind === 'target') {
    // Elective credit reads like a course: the subject in bold, like a code, then "elective" like a title.
    return (
      <span className="block min-w-0 truncate text-sm text-fg" title={emptyLabel}>
        <span className="font-semibold">{req.department}</span>
        <span className="ml-2 text-fg-muted">elective</span>
      </span>
    );
  }
  if (uw.length === 0) {
    return (
      <span
        className={cn(
          'block min-w-0 truncate text-sm',
          kind === 'problem' ? 'font-semibold text-danger-text' : 'text-fg-muted',
        )}
        title={emptyLabel}
      >
        {emptyLabel}
      </span>
    );
  }
  const codes = uw.map((c) => c.code).join(' + ');
  const title = uw.length === 1 ? uw[0].title : undefined;
  return (
    <span className="block min-w-0 truncate text-sm text-fg" title={title ? `${codes} · ${title}` : codes}>
      <span className="font-semibold">{codes}</span>
      {title && <span className="ml-2 text-fg-muted">{title}</span>}
    </span>
  );
}

/** What the course counts as: the decision (solid) or the AI estimate (dashed, sparkles). Who
 * decided and when is on the request page, not here. */
export function RequestOutcome({ req }: { req: TransferRequest }) {
  if (req.decision) return <OutcomeBadge outcome={req.decision.outcome} />;
  const outcome = aiOutcome(req.match);
  return outcome ? <OutcomeBadge outcome={outcome} ai /> : null;
}

/** Where the request is, or nothing once it's decided (the outcome says it all). */
export function RequestProgress({ req }: { req: TransferRequest }) {
  return req.status === 'decided' ? null : <StatusBadge status={req.status} />;
}
