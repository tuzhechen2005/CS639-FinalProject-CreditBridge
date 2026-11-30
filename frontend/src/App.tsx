import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/app-shell';
import { AdminPage } from './pages/admin/admin';
import { DepartmentDecide } from './pages/department/decide';
import { DepartmentQueue } from './pages/department/queue';
import { StaffQueue } from './pages/staff/queue';
import { StaffReview } from './pages/staff/review';
import { StudentDashboard } from './pages/student/dashboard';
import { RequestPage } from './pages/student/request';
import { SubmitCourse } from './pages/student/submit';
import { StyleReference } from './pages/style-reference';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          {/* No sign-in yet: start on the student dashboard. */}
          <Route index element={<Navigate to="/student" replace />} />

          <Route path="student" element={<StudentDashboard />} />
          <Route path="student/submit" element={<SubmitCourse />} />
          <Route path="student/requests/:id" element={<RequestPage />} />
          <Route path="student/requests/:id/edit" element={<SubmitCourse />} />

          <Route path="staff" element={<StaffQueue />} />
          <Route path="staff/requests/:id" element={<StaffReview />} />

          <Route path="department" element={<DepartmentQueue />} />
          <Route path="department/requests/:id" element={<DepartmentDecide />} />

          <Route path="admin" element={<AdminPage />} />

          <Route path="styles" element={<StyleReference />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
