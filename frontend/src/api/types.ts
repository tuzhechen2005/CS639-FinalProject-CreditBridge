import type { RequestInput, TransferRequest } from '../types/request';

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
