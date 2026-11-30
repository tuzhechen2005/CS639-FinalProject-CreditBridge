import type { Outcome } from '../../types/match';
import type { MatchResult } from '../../types/match';
import type { TransferRequest } from '../../types/request';
import { outsideRef, uwRef } from '../../lib/format';
import { cn } from '../../lib/utils';
import { CoursePair, type CourseRef } from '../match/course';
import { OutcomeBadge, StatusBadge } from '../match/status';

// How a request reads in a list or a page header: what it counts as, and where it is. A staff
// decision always wins over the AI estimate, and the two never look the same.

/** The AI's estimate as an outcome, or null when it has none to show. */
export function aiOutcome(match: MatchResult | null): Outcome | null {
  if (!match || match.needs_manual_review) return null;
  switch (match.recommendation) {
    case 'equivalent':
      return 'equivalent';
    case 'elective_credit':
      return 'elective_credit';
    case 'no_match':
      return 'no_match';
    default:
      return null;
  }
}

/** The UW side of the course pair: the decision's courses, else the AI's best match. */
function uwSide(req: TransferRequest): { uw: CourseRef[]; emptyLabel: string; problem?: boolean } {
  const elective = `${req.department} elective`;
  if (req.decision) {
    const { outcome, uw_course_ids } = req.decision;
    return {
      uw: uw_course_ids.map((id) => uwRef(id, req.uw_courses)),
      emptyLabel: outcome === 'elective_credit' ? elective : outcome === 'not_approved' ? 'Does not transfer' : 'No UW equivalent',
    };
  }
  const outcome = aiOutcome(req.match);
  const top = req.match?.candidates[0];
  if (outcome === 'equivalent' && top) return { uw: [uwRef(top.uw_course_id, req.uw_courses)], emptyLabel: '' };
  if (outcome === 'elective_credit') return { uw: [], emptyLabel: elective };
  if (outcome === 'no_match') return { uw: [], emptyLabel: 'No UW equivalent' };
  if (req.match?.recommendation === 'insufficient_info' && !req.match.needs_manual_review) {
    // What's missing is on the request page; the list only flags the problem, in red.
    return { uw: [], emptyLabel: 'Requires More Info', problem: true };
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
  const { uw, emptyLabel, problem } = uwSide(req);
  if (uw.length === 0) {
    return (
      <span
        className={cn('block min-w-0 truncate text-sm', problem ? 'font-semibold text-danger-text' : 'text-fg-muted')}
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
