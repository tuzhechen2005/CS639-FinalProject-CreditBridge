import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ROLES, roleForPath, type Role } from '../../routes';
import { cn } from '../../lib/utils';
import { Brand } from '../brand';
import { Select } from '../ui/input';
import { ThemeToggle } from '../ui/theme-toggle';

/**
 * The header and page frame (docs/style-guide.md, "App shell"): a 4px accent stripe, the brand,
 * the current role's links, the role and the theme toggle.
 */
export function AppShell() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const role = roleForPath(pathname);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line bg-surface">
        <div aria-hidden className="h-1 bg-accent" />
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link to={role ? ROLES[role].home : '/'} aria-label="CreditBridge home">
            <Brand size="sm" />
          </Link>

          {role && (
            <nav aria-label={`${ROLES[role].label} screens`} className="flex flex-wrap gap-1">
              {ROLES[role].screens
                .filter((s) => !s.hidden)
                .map((s) => (
                  <NavLink
                    key={s.path}
                    to={s.path}
                    end
                    className={({ isActive }) =>
                      cn(
                        'rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors',
                        isActive ? 'bg-accent-soft text-accent-text' : 'text-fg-muted hover:bg-surface-2 hover:text-fg',
                      )
                    }
                  >
                    {s.label}
                  </NavLink>
                ))}
            </nav>
          )}

          <div className="ml-auto flex items-center gap-3">
            {/* TEMPORARY until sign-in exists: switch roles to reach every screen. Replace with
                the signed-in user's role from the backend. */}
            <label className="flex items-center gap-2 text-sm text-fg-muted">
              <span className="hidden sm:inline">Viewing as</span>
              <Select
                aria-label="Role"
                value={role ?? ''}
                onChange={(e) => navigate(ROLES[e.target.value as Role].home)}
                className="w-36"
              >
                {role === null && <option value="">Choose a role</option>}
                {(Object.keys(ROLES) as Role[]).map((r) => (
                  <option key={r} value={r}>
                    {ROLES[r].label}
                  </option>
                ))}
              </Select>
            </label>
            <ThemeToggle size="sm" />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
