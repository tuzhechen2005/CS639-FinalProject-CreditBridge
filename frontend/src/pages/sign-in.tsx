import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Brand } from '../components/brand';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Input, Label } from '../components/ui/input';
import { Notice } from '../components/ui/notice';
import { Loading } from '../components/ui/page';
import { useAuth } from '../lib/auth';
import { ROLES } from '../routes';

/** The synthetic accounts the backend seeds (backend/app/seed.py, README "Demo accounts"). */
const DEMO_ACCOUNTS = [
  { email: 'student@example.edu', label: 'Student' },
  { email: 'staff@example.edu', label: 'Registrar staff' },
  { email: 'department@example.edu', label: 'CS department' },
  { email: 'admin@example.edu', label: 'Admin' },
] as const;

/** The seeded demo password; public in README.md, and only for the synthetic demo data. */
const DEMO_PASSWORD = 'demo-password-change-me';

/** Sign in. Each role lands on its own home screen. */
export function SignIn() {
  const { enabled, user, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  if (!enabled) return <Navigate to="/student" replace />;
  if (user === undefined) return <Loading label="Checking your session…" />;
  if (user) return <Navigate to={ROLES[user.role].home} replace />;

  async function go(e: string, p: string) {
    setError(undefined);
    setBusy(true);
    try {
      const me = await signIn(e, p);
      const home = ROLES[me.role].home;
      navigate(from && from.startsWith(home) ? from : home, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed. Try again.');
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-6">
      <div className="mb-6 flex justify-center">
        <Brand size="lg" />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Sign in</CardTitle>
          <CardDescription>Use your CreditBridge account.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            noValidate
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!email.trim() || !password) return setError('Enter your email and password.');
              void go(email.trim(), password);
            }}
          >
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {error && <Notice>{error}</Notice>}
            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>

          <div className="mt-6 border-t border-line pt-4">
            <p className="mb-2 text-sm font-semibold text-fg-muted">Demo accounts (synthetic data)</p>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((a) => (
                <Button key={a.email} variant="outline" disabled={busy} onClick={() => void go(a.email, DEMO_PASSWORD)}>
                  {a.label}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
