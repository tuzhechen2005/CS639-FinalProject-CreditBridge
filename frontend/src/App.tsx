import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './components/layout/app-shell';
import { Loading } from './components/ui/page';
import { AuthProvider, useAuth } from './lib/auth';
import { AdminPage } from './pages/admin/admin';
import { DepartmentDecide } from './pages/department/decide';
import { DepartmentQueue } from './pages/department/queue';
import { SignIn } from './pages/sign-in';
import { StaffQueue } from './pages/staff/queue';
import { StaffReview } from './pages/staff/review';
import { StudentDashboard } from './pages/student/dashboard';
import { RequestPage } from './pages/student/request';
import { SubmitCourse } from './pages/student/submit';
import { StyleReference } from './pages/style-reference';
import { ROLES, type Role } from './routes';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<Home />} />
            <Route path="login" element={<SignIn />} />

            <Route element={<RequireRole role="student" />}>
              <Route path="student" element={<StudentDashboard />} />
              <Route path="student/submit" element={<SubmitCourse />} />
              <Route path="student/requests/:id" element={<RequestPage />} />
              <Route path="student/requests/:id/edit" element={<SubmitCourse />} />
            </Route>

            <Route element={<RequireRole role="staff" />}>
              <Route path="staff" element={<StaffQueue />} />
              <Route path="staff/requests/:id" element={<StaffReview />} />
            </Route>

            <Route element={<RequireRole role="department" />}>
              <Route path="department" element={<DepartmentQueue />} />
              <Route path="department/requests/:id" element={<DepartmentDecide />} />
            </Route>

            <Route element={<RequireRole role="admin" />}>
              <Route path="admin" element={<AdminPage />} />
            </Route>

            <Route path="styles" element={<StyleReference />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

/** `/`: the signed-in user's home, or sign-in. With the mock API, the student dashboard. */
function Home() {
  const { enabled, user } = useAuth();
  if (!enabled) return <Navigate to="/student" replace />;
  if (user === undefined) return <Loading label="Checking your session…" />;
  return <Navigate to={user ? ROLES[user.role].home : '/login'} replace />;
}

/** A role's screens: signed-out users go to sign-in; another role goes to its own home.
 * The backend enforces the same rule on every endpoint; this only keeps the screens honest. */
function RequireRole({ role }: { role: Role }) {
  const { enabled, user } = useAuth();
  const { pathname } = useLocation();
  if (!enabled) return <Outlet />;
  if (user === undefined) return <Loading label="Checking your session…" />;
  if (user === null) return <Navigate to="/login" replace state={{ from: pathname }} />;
  if (user.role !== role) return <Navigate to={ROLES[user.role].home} replace />;
  return <Outlet />;
}
