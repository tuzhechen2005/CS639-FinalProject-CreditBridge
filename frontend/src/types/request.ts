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
  /** Fake student id, e.g. "S-20931". Staff and department screens show it; no names. */
  student_id: string;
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
  /** Staff's question for the department, when `status` is `with_department`. */
  forward_note: string | null;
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

/** A department approver's (or staff member's) decision on a request. */
export interface DecisionInput {
  outcome: Outcome;
  /** Required for `equivalent`; empty otherwise. */
  uw_course_ids: string[];
  /** Shown to the student. Required. */
  note: string;
  /** Reuse this decision for future requests for the same school and course. */
  save_rule: boolean;
}

/** A saved decision, reused for later requests for the same outside course (proposal: 5 years). */
export interface EquivalencyRule {
  id: number;
  school: string;
  outside_code: string;
  outside_title: string;
  outcome: Outcome;
  uw_course_ids: string[];
  saved_by: 'staff' | 'department';
  saved_at: string;
  expires_at: string;
}

/** One UW department's catalog, as retrieval uses it. */
export interface CatalogDepartment {
  /** UW subject code, e.g. "COMP SCI". */
  code: string;
  name: string;
  loaded: boolean;
  course_count: number;
  /** When the course list was scraped from guide.wisc.edu. */
  retrieved_at: string | null;
  /** When the embeddings index was last rebuilt. */
  indexed_at: string | null;
}

export type AuditAction = 'submitted' | 'forwarded' | 'info_requested' | 'decided';

/** One line of the audit log: who did what to a request, next to what the AI said. */
export interface AuditEvent {
  id: number;
  at: string;
  request_id: number;
  /** `CSC 211 · Data Structures in Java`, so the log reads without opening the request. */
  course: string;
  actor: 'student' | 'staff' | 'department' | 'system';
  action: AuditAction;
  /** The AI's suggestion at the time, or null when there was none. */
  ai: { outcome: Outcome | null; uw_course_id: string | null; confidence: number | null } | null;
  /** The human decision, for `decided`. */
  decision: { outcome: Outcome; uw_course_ids: string[] } | null;
  note: string | null;
}
