import type { MatchResult, Outcome, RequestStatus } from './match';

// The transfer request as the student screens use it. PROPOSED shape: agree it with the backend
// owner, then keep it in step with the API (see frontend/README.md, "API").

/** The course the student took at another school, as they typed it. */
export interface OutsideCourse {
  school: string;
  code: string;
  title: string;
  credits: number;
  /** e.g. "Spring 2026". */
  term: string;
}

/** A UW–Madison course from the catalog, for showing a candidate's title and credits. */
export interface UwCourse {
  id: string;
  title: string;
  cross_listed_ids: string[];
  min_credits: number;
  max_credits: number;
}

/** A person's decision. Only staff or a department approver can make one. */
export interface Decision {
  outcome: Outcome;
  /** The UW course(s) it transfers as. Empty for elective credit, no equivalent and not approved. */
  uw_course_ids: string[];
  note: string;
  decided_by: 'staff' | 'department';
  decided_at: string;
  /** True when an earlier decision for the same course was reused. */
  reused?: boolean;
}

export interface TransferRequest {
  id: number;
  status: RequestStatus;
  outside: OutsideCourse;
  /** UW department compared against, e.g. "COMP SCI". */
  department: string;
  syllabus_text: string;
  /** Null when matching was unavailable (`ai_pending`). */
  match: MatchResult | null;
  /** Catalog details for every UW course id in `match` and `decision`. */
  uw_courses: Record<string, UwCourse>;
  /** What staff asked for, when `status` is `needs_info`. */
  info_request: string | null;
  decision: Decision | null;
  created_at: string;
  updated_at: string;
  /** When the student sent it for official review. */
  submitted_at: string | null;
}

/** What the student fills in on the submit form. */
export interface RequestInput {
  outside: OutsideCourse;
  department: string;
  syllabus_text: string;
}
