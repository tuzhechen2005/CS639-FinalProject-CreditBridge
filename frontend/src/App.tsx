import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/app-shell';
import { AdminPage } from './pages/admin/admin';
import { DepartmentDecide } from './pages/department/decide';
import { DepartmentQueue } from './pages/department/queue';
import { Placeholder } from './pages/placeholder';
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

          <Route
            path="staff"
            element={<Placeholder title="Review queue" description="Pending transfer requests for Computer Sciences." mockup="queue" />}
          />
          <Route
            path="staff/review"
            element={<Placeholder title="Review request" description="Compare the syllabus with the suggested UW course." mockup="review" />}
          />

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
