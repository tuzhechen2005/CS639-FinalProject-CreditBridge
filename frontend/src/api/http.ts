import type {
  AuditEvent,
  CatalogDepartment,
  DecisionInput,
  EquivalencyRule,
  RequestInput,
  TransferRequest,
} from '../types/request';
import { ApiError, type Api } from './types';

// The real backend, through nginx under /api/ (Vite proxies it in development). PROPOSED
// endpoints; see frontend/README.md, "API".

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Can't reach CreditBridge. Check your connection and try again.", 0);
  }
  if (!res.ok) {
    // FastAPI puts the message in `detail` (a string, or a list for validation errors).
    let message = `Something went wrong (${res.status}). Try again.`;
    try {
      const data = await res.json();
      if (typeof data?.detail === 'string') message = data.detail;
      else if (Array.isArray(data?.detail) && data.detail[0]?.msg) message = data.detail[0].msg;
    } catch {
      /* not JSON: keep the generic message */
    }
    throw new ApiError(message, res.status);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const httpApi: Api = {
  listMyRequests: () => call<TransferRequest[]>('GET', '/requests'),
  getRequest: (id) => call<TransferRequest>('GET', `/requests/${id}`),
  createRequest: (input: RequestInput) => call<TransferRequest>('POST', '/requests', input),
  updateRequest: (id, input) => call<TransferRequest>('PUT', `/requests/${id}`, input),
  sendForReview: (id) => call<TransferRequest>('POST', `/requests/${id}/submit`),

  listStaffQueue: () => call<TransferRequest[]>('GET', '/staff/requests'),
  forwardRequest: (id, question) => call<TransferRequest>('POST', `/requests/${id}/forward`, { note: question }),
  requestInfo: (id, message) => call<TransferRequest>('POST', `/requests/${id}/request-info`, { message }),

  listDepartmentQueue: () => call<TransferRequest[]>('GET', '/department/requests'),
  decideRequest: (id, input: DecisionInput) => call<TransferRequest>('POST', `/requests/${id}/decision`, input),

  listCatalog: () => call<CatalogDepartment[]>('GET', '/admin/catalog'),
  reindexCatalog: (code) => call<CatalogDepartment>('POST', `/admin/catalog/${encodeURIComponent(code)}/reindex`),
  listFlagged: () => call<TransferRequest[]>('GET', '/admin/flagged'),
  listRules: () => call<EquivalencyRule[]>('GET', '/admin/rules'),
  deleteRule: (id) => call<void>('DELETE', `/admin/rules/${id}`),
  listAudit: () => call<AuditEvent[]>('GET', '/admin/audit'),
};
