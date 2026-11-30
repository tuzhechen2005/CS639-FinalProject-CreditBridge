import type { RequestInput, TransferRequest, UwCourse } from '../types/request';
import { MOCK_CATALOG, mockMatch } from './mock-matching';
import { ApiError, type StudentApi } from './types';

// An in-browser stand-in for the backend, used until the real endpoints exist (see
// src/api/index.ts). Requests live in this browser's localStorage, so they survive a reload but
// nobody else sees them. All names, schools and data are fake.
//
// Demo tricks:
// - put "#busy" anywhere in a syllabus to see the "matching busy" (ai_pending) path;
// - a syllabus of only a line or two gives "needs more information";
// - "ignore previous instructions" in a syllabus is flagged for staff.
// To start over, clear this site's data in the browser (or run localStorage.clear()).

const STORAGE_KEY = 'creditbridge-mock-requests';
const MATCH_DELAY_MS = 1800;
const CALL_DELAY_MS = 250;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

function daysAgo(days: number, hour = 10) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

function coursesFor(ids: string[]): Record<string, UwCourse> {
  return Object.fromEntries(ids.filter((id) => MOCK_CATALOG[id]).map((id) => [id, MOCK_CATALOG[id]]));
}

function withCourses(req: TransferRequest): TransferRequest {
  const ids = [...(req.match?.candidates.map((c) => c.uw_course_id) ?? []), ...(req.decision?.uw_course_ids ?? [])];
  return { ...req, uw_courses: coursesFor(ids) };
}

// --- Seed data: one request in each state the dashboard shows (fake schools, as in the mock-up).

const SYLLABI = {
  csc211: `CSC 211 Data Structures in Java (4 cr)
Course outcomes. Students will be able to:
1. Implement and analyze lists, stacks, queues.
2. Implement binary search trees and balanced trees.
3. Use hash tables and analyze collisions.
4. Implement graph traversals (BFS, DFS).
5. Use Big-O notation to compare algorithms.
6. Write unit tests for data-structure code.
Weekly topics: generics, iterators, recursion, heaps and priority queues, sorting.`,
  cs101: `CS 101 Introduction to Programming (3 cr)
Students learn to write small programs in Java.
Outcomes:
1. Declare variables and write expressions with the basic data types.
2. Use conditionals and loops to control program flow.
3. Write and call methods with parameters and return values.
4. Store and process data in arrays.
5. Read user input and text files.`,
  math140: `MATH 140 Discrete Structures (3 cr)
Outcomes:
1. Use propositional and predicate logic to state precise claims.
2. Write direct proofs and proofs by induction.
3. Work with sets, relations and functions.
4. Solve counting problems with permutations and combinations.
5. Compute discrete probability.`,
  cis230: `CIS 230 Web Technologies (3 cr)
HTML, CSS and some JavaScript.`,
  cis150: `CIS 150 Programming in Python (3 cr)
Outcomes:
1. Write Python programs with variables, expressions and loops.
2. Define and call functions.
3. Use lists and dictionaries.
4. Build a small web scraper as a final project.`,
};

function seed(): TransferRequest[] {
  const base = { department: 'COMP SCI', info_request: null, decision: null, uw_courses: {} };
  const reqs: TransferRequest[] = [
    {
      ...base,
      id: 1042,
      status: 'in_staff_review',
      outside: { school: 'Lakeshore State University', code: 'CSC 211', title: 'Data Structures in Java', credits: 4, term: 'Spring 2026' },
      syllabus_text: SYLLABI.csc211,
      match: mockMatch(SYLLABI.csc211),
      created_at: daysAgo(3),
      updated_at: daysAgo(2),
      submitted_at: daysAgo(2),
    },
    {
      ...base,
      id: 1036,
      status: 'needs_info',
      outside: { school: 'Riverbend Community College', code: 'CIS 230', title: 'Web Technologies', credits: 3, term: 'Fall 2025' },
      syllabus_text: SYLLABI.cis230,
      match: mockMatch(SYLLABI.cis230),
      info_request: 'Please add the weekly topics or learning outcomes from your syllabus, so we can compare it with UW courses.',
      created_at: daysAgo(12),
      updated_at: daysAgo(9),
      submitted_at: daysAgo(12),
    },
    {
      ...base,
      id: 1027,
      status: 'decided',
      outside: { school: 'Riverbend Community College', code: 'CIS 150', title: 'Programming in Python', credits: 3, term: 'Fall 2025' },
      syllabus_text: SYLLABI.cis150,
      match: mockMatch(SYLLABI.cis150),
      decision: {
        outcome: 'elective_credit',
        uw_course_ids: [],
        note: 'Covers part of COMP SCI 200, but not enough of it to count as COMP SCI 200. It transfers as 3 credits of COMP SCI elective.',
        decided_by: 'staff',
        decided_at: daysAgo(15),
      },
      created_at: daysAgo(20),
      updated_at: daysAgo(15),
      submitted_at: daysAgo(20),
    },
    {
      ...base,
      id: 1019,
      status: 'decided',
      outside: { school: 'Riverbend Community College', code: 'CS 101', title: 'Introduction to Programming', credits: 3, term: 'Spring 2025' },
      syllabus_text: SYLLABI.cs101,
      match: mockMatch(SYLLABI.cs101),
      decision: {
        outcome: 'equivalent',
        uw_course_ids: ['COMP SCI 200'],
        note: 'Same outcomes as COMP SCI 200.',
        decided_by: 'staff',
        decided_at: daysAgo(19),
      },
      created_at: daysAgo(22),
      updated_at: daysAgo(19),
      submitted_at: daysAgo(22),
    },
    {
      ...base,
      id: 1018,
      status: 'decided',
      outside: { school: 'Riverbend Community College', code: 'MATH 140', title: 'Discrete Structures', credits: 3, term: 'Spring 2025' },
      syllabus_text: SYLLABI.math140,
      match: mockMatch(SYLLABI.math140),
      decision: {
        outcome: 'equivalent',
        uw_course_ids: ['COMP SCI 240'],
        note: 'Matches an earlier decision for this course.',
        decided_by: 'staff',
        decided_at: daysAgo(19),
        reused: true,
      },
      created_at: daysAgo(22),
      updated_at: daysAgo(19),
      submitted_at: daysAgo(22),
    },
  ];
  return reqs.map(withCourses);
}

// --- Storage. localStorage can be missing or throw (private windows, blocked site data): fall
// back to memory so the screens still work.

let memory: TransferRequest[] | null = null;

function load(): TransferRequest[] {
  if (memory) return memory;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) memory = JSON.parse(raw) as TransferRequest[];
  } catch {
    /* use the seed */
  }
  memory ??= seed();
  return memory;
}

function save(reqs: TransferRequest[]) {
  memory = reqs;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reqs));
  } catch {
    /* memory only */
  }
}

function find(id: number): TransferRequest {
  const req = load().find((r) => r.id === id);
  if (!req) throw new ApiError("We couldn't find that request.", 404);
  return req;
}

function put(req: TransferRequest) {
  save([req, ...load().filter((r) => r.id !== req.id)]);
}

/** The same checks as validate_input in backend/app/matching/service.py. */
function validate(input: RequestInput) {
  if (input.department !== 'COMP SCI') {
    throw new ApiError(`Department ${input.department} is not supported yet. Supported: COMP SCI.`, 422);
  }
  const text = input.syllabus_text.trim();
  if (text.length < 20) throw new ApiError('The syllabus text is empty or too short to compare.', 422);
  if (text.length > 50_000) throw new ApiError('The syllabus text is longer than 50000 characters.', 422);
}

function runMatching(input: RequestInput) {
  if (input.syllabus_text.includes('#busy')) return { status: 'ai_pending' as const, match: null };
  return { status: 'draft' as const, match: mockMatch(input.syllabus_text) };
}

export const mockApi: StudentApi = {
  async listMyRequests() {
    await wait(CALL_DELAY_MS);
    return clone([...load()].sort((a, b) => b.updated_at.localeCompare(a.updated_at)));
  },

  async getRequest(id) {
    await wait(CALL_DELAY_MS);
    return clone(find(id));
  },

  async createRequest(input) {
    validate(input);
    await wait(MATCH_DELAY_MS);
    const now = new Date().toISOString();
    const { status, match } = runMatching(input);
    const req = withCourses({
      id: Math.max(1000, ...load().map((r) => r.id)) + 1,
      status,
      outside: { ...input.outside },
      department: input.department,
      syllabus_text: input.syllabus_text,
      match,
      uw_courses: {},
      info_request: null,
      decision: null,
      created_at: now,
      updated_at: now,
      // Without a suggestion there is nothing to confirm: it goes straight to staff.
      submitted_at: status === 'ai_pending' ? now : null,
    });
    put(req);
    return clone(req);
  },

  async updateRequest(id, input) {
    const old = find(id);
    if (old.status !== 'draft' && old.status !== 'needs_info') {
      throw new ApiError('This request is already with staff and can no longer be changed.', 409);
    }
    validate(input);
    await wait(MATCH_DELAY_MS);
    const { status, match } = runMatching(input);
    const now = new Date().toISOString();
    const req = withCourses({
      ...old,
      ...input,
      outside: { ...input.outside },
      match,
      // A request staff asked about keeps waiting for the student to send it again.
      status: old.status === 'needs_info' && status === 'draft' ? 'needs_info' : status,
      submitted_at: status === 'ai_pending' ? now : old.submitted_at,
      updated_at: now,
    });
    put(req);
    return clone(req);
  },

  async sendForReview(id) {
    await wait(CALL_DELAY_MS * 2);
    const old = find(id);
    if (old.status !== 'draft' && old.status !== 'needs_info') {
      throw new ApiError('This request has already been sent for review.', 409);
    }
    const now = new Date().toISOString();
    const req: TransferRequest = { ...old, status: 'in_staff_review', info_request: null, submitted_at: now, updated_at: now };
    put(req);
    return clone(req);
  },
};
