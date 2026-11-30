import type {
  AuditEvent,
  CatalogDepartment,
  DecisionInput,
  EquivalencyRule,
  RequestInput,
  TransferRequest,
} from '../types/request';

/** Everything the student screens ask the backend. `http.ts` and `mock.ts` both implement it. */
export interface StudentApi {
  /** The signed-in student's requests, newest first. */
  listMyRequests(): Promise<TransferRequest[]>;
  getRequest(id: number): Promise<TransferRequest>;
  /** Saves the request and runs matching. Resolves with status `draft`, or `ai_pending` when
   * matching is unavailable. Rejects with `ApiError` when the input can't be matched. */
  createRequest(input: RequestInput): Promise<TransferRequest>;
  /** Changes a `draft` or `needs_info` request and runs matching again. */
  updateRequest(id: number, input: RequestInput): Promise<TransferRequest>;
  /** Sends a `draft` or `needs_info` request for official review (`in_staff_review`). */
  sendForReview(id: number): Promise<TransferRequest>;
}

/** What the registrar staff screens ask the backend. */
export interface StaffApi {
  /** Requests waiting for staff (`in_staff_review`, `ai_pending`), oldest first. */
  listStaffQueue(): Promise<TransferRequest[]>;
  /** Send a request to the department with a question (`with_department`). */
  forwardRequest(id: number, question: string): Promise<TransferRequest>;
  /** Ask the student for more information (`needs_info`). */
  requestInfo(id: number, message: string): Promise<TransferRequest>;
}

/** What the department approver screens ask the backend. */
export interface DepartmentApi {
  /** Requests staff forwarded to the approver's department (`with_department`), oldest first. */
  listDepartmentQueue(): Promise<TransferRequest[]>;
  /** Decide a request. Department approvers may decide only `with_department` requests. */
  decideRequest(id: number, input: DecisionInput): Promise<TransferRequest>;
}

/** What the admin screen asks the backend. */
export interface AdminApi {
  listCatalog(): Promise<CatalogDepartment[]>;
  /** Rebuild the embeddings index for one department's catalog. */
  reindexCatalog(code: string): Promise<CatalogDepartment>;
  /** Requests whose AI output failed a guardrail check (`needs_manual_review`). */
  listFlagged(): Promise<TransferRequest[]>;
  listRules(): Promise<EquivalencyRule[]>;
  deleteRule(id: number): Promise<void>;
  /** Newest first. */
  listAudit(): Promise<AuditEvent[]>;
}

export type Api = StudentApi & StaffApi & DepartmentApi & AdminApi;

/** A failed call. `message` is safe to show the user. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
