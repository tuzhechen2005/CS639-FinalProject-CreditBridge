import { httpApi } from './http';
import { mockApi } from './mock';
import type { StudentApi } from './types';

export { ApiError } from './types';
export type { StudentApi } from './types';

/** True while the screens use the in-browser mock instead of the backend. */
export const USING_MOCK_API = import.meta.env.VITE_USE_REAL_API !== 'true';

/** The API the screens call. Set VITE_USE_REAL_API=true once the backend endpoints exist. */
export const api: StudentApi = USING_MOCK_API ? mockApi : httpApi;
