import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { USING_MOCK_API } from '../api';
import { ApiError } from '../api/types';
import type { Role } from '../routes';

/** The signed-in account, as `GET /api/auth/me` returns it. */
export interface Me {
  id: number;
  email: string;
  name: string;
  role: Role;
  student_id: string | null;
  department_code: string | null;
}

interface AuthState {
  /** False with the in-browser mock: there is no sign-in, and the header switches roles. */
  enabled: boolean;
  /** `undefined` while the first `/api/auth/me` is in flight; `null` when signed out. */
  user: Me | null | undefined;
  signIn(email: string, password: string): Promise<Me>;
  signOut(): Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

async function authCall<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api/auth${path}`, {
    method,
    credentials: 'same-origin',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    let message = `Something went wrong (${res.status}). Try again.`;
    try {
      const data = await res.json();
      if (typeof data?.detail === 'string') message = data.detail;
    } catch {
      /* keep the generic message */
    }
    throw new ApiError(message, res.status);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

/** Holds the signed-in user for the whole app. The session itself is an HttpOnly cookie. */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const enabled = !USING_MOCK_API;
  const [user, setUser] = useState<Me | null | undefined>(enabled ? undefined : null);

  useEffect(() => {
    if (!enabled) return;
    authCall<Me>('GET', '/me')
      .then(setUser)
      .catch(() => setUser(null));
  }, [enabled]);

  const signIn = useCallback(async (email: string, password: string) => {
    const me = await authCall<Me>('POST', '/login', { email, password });
    setUser(me);
    return me;
  }, []);

  const signOut = useCallback(async () => {
    try {
      await authCall<void>('POST', '/logout');
    } finally {
      setUser(null);
    }
  }, []);

  return <AuthContext.Provider value={{ enabled, user, signIn, signOut }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
