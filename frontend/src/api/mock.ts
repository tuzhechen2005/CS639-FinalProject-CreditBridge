import { aiSummary } from '../lib/ai';
import type {
  AuditEvent,
  CatalogDepartment,
  DecisionInput,
  EquivalencyRule,
  RequestInput,
  TransferRequest,
} from '../types/request';
import {
  DEMO_STUDENT,
  seedAudit,
  seedCatalog,
  seedRequests,
  seedRules,
  withCourses,
  yearsFrom,
} from './mock-data';
import { MOCK_CATALOG, mockMatch } from './mock-matching';
import { ApiError, type Api } from './types';

// An in-browser stand-in for the backend, used until the real endpoints exist (see
// src/api/index.ts). Everything lives in this browser's localStorage, so it survives a reload but
// nobody else sees it. All names, schools and data are fake (src/api/mock-data.ts).
//
// Demo tricks:
// - put "#busy" anywhere in a syllabus to see the "matching busy" (ai_pending) path;
// - a syllabus of only a line or two gives "needs more information";
// - "ignore previous instructions" in a syllabus is flagged for staff;
// - a course with a saved decision (e.g. Riverbend Community College, CS 101) is decided at once.
// To start over, run localStorage.clear() in the browser console.

const STORAGE_KEY = 'creditbridge-mock-v3';
const MATCH_DELAY_MS = 1800;
const CALL_DELAY_MS = 250;
const RULE_YEARS = 5;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const now = () => new Date().toISOString();

interface Store {
  requests: TransferRequest[];
  audit: AuditEvent[];
  rules: EquivalencyRule[];
  catalog: CatalogDepartment[];
}

function seed(): Store {
  const requests = seedRequests();
  return { requests, audit: seedAudit(requests), rules: seedRules(), catalog: seedCatalog() };
}

// localStorage can be missing or throw (private windows, blocked site data): fall back to memory.
let memory: Store | null = null;

function load(): Store {
  if (memory) return memory;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) memory = JSON.parse(raw) as Store;
  } catch {
    /* use the seed */
  }
  memory ??= seed();
  return memory;
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(memory));
  } catch {
    /* memory only */
  }
}

function find(id: number): TransferRequest {
  const req = load().requests.find((r) => r.id === id);
  if (!req) throw new ApiError("We couldn't find that request.", 404);
  return req;
}

function put(req: TransferRequest) {
  const store = load();
  store.requests = [req, ...store.requests.filter((r) => r.id !== req.id)];
  save();
}

function log(req: TransferRequest, event: Pick<AuditEvent, 'actor' | 'action' | 'decision' | 'note'>) {
  const store = load();
  store.audit.unshift({
    id: Math.max(0, ...store.audit.map((e) => e.id)) + 1,
    at: now(),
    request_id: req.id,
    course: `${req.outside.code} · ${req.outside.title}`,
    ai: aiSummary(req.match),
    ...event,
  });
  save();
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

const sameCourse = (a: string, b: string) => a.trim().toUpperCase() === b.trim().toUpperCase();

function ruleFor(school: string, code: string): EquivalencyRule | undefined {
  return load().rules.find(
    (r) => sameCourse(r.school, school) && sameCourse(r.outside_code, code) && r.expires_at > now(),
  );
}

export const mockApi: Api = {
  // --- Student

  async listMyRequests() {
    await wait(CALL_DELAY_MS);
    return clone(
      load()
        .requests.filter((r) => r.student_id === DEMO_STUDENT)
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
    );
  },

  async getRequest(id) {
    await wait(CALL_DELAY_MS);
    return clone(find(id));
  },

  async createRequest(input) {
    validate(input);
    await wait(MATCH_DELAY_MS);
    const at = now();
    const { status, match } = runMatching(input);
    const rule = ruleFor(input.outside.school, input.outside.code);
    const req = withCourses({
      id: Math.max(1000, ...load().requests.map((r) => r.id)) + 1,
      student_id: DEMO_STUDENT,
      status: rule ? 'decided' : status,
      outside: { ...input.outside },
      department: input.department,
      syllabus_text: input.syllabus_text,
      match,
      uw_courses: {},
      info_request: null,
      forward_note: null,
      // A saved decision for this exact course applies at once.
      decision: rule
        ? {
            outcome: rule.outcome,
            uw_course_ids: rule.uw_course_ids,
            note: `An earlier decision for ${rule.outside_code} from ${rule.school} applies.`,
            decided_by: rule.saved_by,
            decided_at: at,
            reused: true,
          }
        : null,
      created_at: at,
      updated_at: at,
      // Without a suggestion there is nothing to confirm: it goes straight to staff.
      submitted_at: rule || status === 'ai_pending' ? at : null,
    });
    put(req);
    if (req.submitted_at) log(req, { actor: 'student', action: 'submitted', decision: null, note: null });
    if (req.decision) {
      log(req, {
        actor: 'system',
        action: 'decided',
        decision: { outcome: req.decision.outcome, uw_course_ids: req.decision.uw_course_ids },
        note: req.decision.note,
      });
    }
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
    const at = now();
    const req = withCourses({
      ...old,
      ...input,
      outside: { ...input.outside },
      match,
      // A request staff asked about keeps waiting for the student to send it again.
      status: old.status === 'needs_info' && status === 'draft' ? 'needs_info' : status,
      submitted_at: status === 'ai_pending' ? at : old.submitted_at,
      updated_at: at,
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
    const at = now();
    const req: TransferRequest = { ...old, status: 'in_staff_review', info_request: null, submitted_at: at, updated_at: at };
    put(req);
    log(req, { actor: 'student', action: 'submitted', decision: null, note: null });
    return clone(req);
  },

  // --- Staff

  async listStaffQueue() {
    await wait(CALL_DELAY_MS);
    return clone(
      load()
        .requests.filter((r) => r.status === 'in_staff_review' || r.status === 'ai_pending')
        .sort((a, b) => (a.submitted_at ?? a.updated_at).localeCompare(b.submitted_at ?? b.updated_at)),
    );
  },

  async forwardRequest(id, question) {
    await wait(CALL_DELAY_MS * 2);
    const old = find(id);
    if (old.status !== 'in_staff_review' && old.status !== 'ai_pending') {
      throw new ApiError('Only a request waiting for staff can be forwarded.', 409);
    }
    if (!question.trim()) throw new ApiError('Add a question for the department.', 422);
    const req: TransferRequest = { ...old, status: 'with_department', forward_note: question.trim(), updated_at: now() };
    put(req);
    log(req, { actor: 'staff', action: 'forwarded', decision: null, note: question.trim() });
    return clone(req);
  },

  async requestInfo(id, message) {
    await wait(CALL_DELAY_MS * 2);
    const old = find(id);
    if (old.status !== 'in_staff_review' && old.status !== 'ai_pending') {
      throw new ApiError('Only a request waiting for staff can go back to the student.', 409);
    }
    if (!message.trim()) throw new ApiError('Say what the student should add.', 422);
    const req: TransferRequest = { ...old, status: 'needs_info', info_request: message.trim(), updated_at: now() };
    put(req);
    log(req, { actor: 'staff', action: 'info_requested', decision: null, note: message.trim() });
    return clone(req);
  },

  // --- Department

  async listDepartmentQueue() {
    await wait(CALL_DELAY_MS);
    return clone(
      load()
        .requests.filter((r) => r.status === 'with_department')
        .sort((a, b) => a.updated_at.localeCompare(b.updated_at)),
    );
  },

  async decideRequest(id, input: DecisionInput) {
    await wait(CALL_DELAY_MS * 2);
    const old = find(id);
    if (!['with_department', 'in_staff_review', 'ai_pending'].includes(old.status)) {
      throw new ApiError('This request is not waiting for a decision.', 409);
    }
    if (!input.note.trim()) throw new ApiError('Add a note for the student.', 422);
    const ids = input.outcome === 'equivalent' ? input.uw_course_ids.map((c) => c.trim().toUpperCase()).filter(Boolean) : [];
    if (input.outcome === 'equivalent' && ids.length === 0) {
      throw new ApiError('Choose the UW course it counts as.', 422);
    }
    const unknown = ids.find((c) => !MOCK_CATALOG[c]);
    if (unknown) throw new ApiError(`${unknown} is not in the UW catalog.`, 422);

    const at = now();
    const decidedBy = old.status === 'with_department' ? 'department' : 'staff';
    const req = withCourses({
      ...old,
      status: 'decided',
      decision: { outcome: input.outcome, uw_course_ids: ids, note: input.note.trim(), decided_by: decidedBy, decided_at: at },
      updated_at: at,
    });
    put(req);
    log(req, { actor: decidedBy, action: 'decided', decision: { outcome: input.outcome, uw_course_ids: ids }, note: input.note.trim() });

    if (input.save_rule && input.outcome !== 'not_approved') {
      const store = load();
      store.rules = [
        {
          id: Math.max(0, ...store.rules.map((r) => r.id)) + 1,
          school: old.outside.school,
          outside_code: old.outside.code,
          outside_title: old.outside.title,
          outcome: input.outcome,
          uw_course_ids: ids,
          saved_by: decidedBy,
          saved_at: at,
          expires_at: yearsFrom(at, RULE_YEARS),
        },
        ...store.rules.filter((r) => !(sameCourse(r.school, old.outside.school) && sameCourse(r.outside_code, old.outside.code))),
      ];
      save();
    }
    return clone(req);
  },

  // --- Admin

  async listCatalog() {
    await wait(CALL_DELAY_MS);
    return clone(load().catalog);
  },

  async reindexCatalog(code) {
    await wait(MATCH_DELAY_MS);
    const store = load();
    const dept = store.catalog.find((d) => d.code === code);
    if (!dept) throw new ApiError(`No catalog for ${code}.`, 404);
    if (!dept.loaded) throw new ApiError(`${dept.name} has no courses loaded yet.`, 409);
    dept.indexed_at = now();
    save();
    return clone(dept);
  },

  async listFlagged() {
    await wait(CALL_DELAY_MS);
    return clone(
      load()
        .requests.filter((r) => r.match?.needs_manual_review)
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
    );
  },

  async listRules() {
    await wait(CALL_DELAY_MS);
    return clone([...load().rules].sort((a, b) => b.saved_at.localeCompare(a.saved_at)));
  },

  async deleteRule(id) {
    await wait(CALL_DELAY_MS);
    const store = load();
    if (!store.rules.some((r) => r.id === id)) throw new ApiError('That saved decision no longer exists.', 404);
    store.rules = store.rules.filter((r) => r.id !== id);
    save();
  },

  async listAudit() {
    await wait(CALL_DELAY_MS);
    return clone(load().audit);
  },
};
