import type { Outcome } from '../../types/match';
import type { MatchResult } from '../../types/match';
import type { TransferRequest } from '../../types/request';
import { formatDate, outsideRef, uwRef } from '../../lib/format';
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
function uwSide(req: TransferRequest): { uw: CourseRef[]; emptyLabel: string } {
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
    return { uw: [], emptyLabel: 'Needs more detail to match' };
  }
  return { uw: [], emptyLabel: 'Staff will match it by hand' };
}

export function RequestPair({ req, className }: { req: TransferRequest; className?: string }) {
  const { uw, emptyLabel } = uwSide(req);
  return <CoursePair outside={outsideRef(req.outside)} uw={uw} emptyLabel={emptyLabel} className={className} />;
}

/** What the course counts as: the decision (solid, with who and when) or the AI estimate (dashed). */
export function RequestOutcome({ req }: { req: TransferRequest }) {
  if (req.decision) {
    const { outcome, decided_by, decided_at, reused } = req.decision;
    return (
      <span className="flex flex-col items-start gap-0.5">
        <OutcomeBadge outcome={outcome} />
        <span className="text-xs text-fg-muted">
          {reused ? 'Past decision reused' : `by ${decided_by === 'staff' ? 'Staff' : 'Department'}`} · {formatDate(decided_at)}
        </span>
      </span>
    );
  }
  const outcome = aiOutcome(req.match);
  return outcome ? <OutcomeBadge outcome={outcome} ai /> : <span className="hidden text-sm text-fg-subtle lg:inline">—</span>;
}

/** Where the request is, or nothing once it's decided (the outcome says it all). */
export function RequestProgress({ req }: { req: TransferRequest }) {
  return req.status === 'decided' ? null : <StatusBadge status={req.status} />;
}
