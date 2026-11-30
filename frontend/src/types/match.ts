// Mirrors backend/app/matching/schema.py (`MatchResult`). Change both together, after agreeing
// it with the backend and matching owners.

export type Recommendation = 'equivalent' | 'elective_credit' | 'no_match' | 'insufficient_info';

export interface Candidate {
  uw_course_id: string;
  confidence: number;
  matched_outcomes: string[];
  missing_outcomes: string[];
  rationale: string;
}

export interface MatchResult {
  extracted_outcomes: string[];
  candidates: Candidate[];
  recommendation: Recommendation;
  missing_information: string[];
  needs_manual_review: boolean;
  review_reasons: string[];
  retrieved_course_ids: string[];
  model: string;
}

/** Where a request is in the workflow. Provisional until the data model fixes the statuses
 * (docs/style-guide.md, "Status vocabulary").
 *
 * - `draft`: matched, but the student hasn't sent it for official review yet.
 * - `ai_pending`: matching was unavailable; saved and sent to staff without an AI suggestion.
 * - `needs_info`: staff asked the student for more information.
 */
export type RequestStatus = 'draft' | 'needs_info' | 'ai_pending' | 'in_staff_review' | 'with_department' | 'decided';

/** What a course counts as: the AI's suggestion, or the human decision. */
export type Outcome = 'equivalent' | 'elective_credit' | 'no_match' | 'not_approved';
