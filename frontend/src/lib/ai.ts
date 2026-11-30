import type { MatchResult, Outcome } from '../types/match';
import type { AuditEvent } from '../types/request';

/** The AI's estimate as an outcome, or null when it has none to show (too little info, or its
 * output failed a guardrail check). */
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

/** What the AI said, in the short form the audit log keeps. */
export function aiSummary(match: MatchResult | null): AuditEvent['ai'] {
  if (!match) return null;
  const top = match.candidates[0];
  return {
    outcome: aiOutcome(match),
    uw_course_id: aiOutcome(match) === 'equivalent' && top ? top.uw_course_id : null,
    confidence: top ? top.confidence : null,
  };
}
