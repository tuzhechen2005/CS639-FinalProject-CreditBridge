import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/app-shell';
import { Placeholder } from './pages/placeholder';
import { StyleReference } from './pages/style-reference';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          {/* No sign-in yet: start on the student dashboard. */}
          <Route index element={<Navigate to="/student" replace />} />

          <Route
            path="student"
            element={<Placeholder title="My transfer requests" description="See which of your earlier courses count at UW–Madison." mockup="student-dashboard" />}
          />
          <Route
            path="student/submit"
            element={<Placeholder title="Submit a course" description="Tell us about a course you took at another school." mockup="submit" />}
          />
          <Route
            path="student/results"
            element={<Placeholder title="Preliminary matches" description="Suggested UW equivalents for your course." mockup="results" />}
          />

          <Route
            path="staff"
            element={<Placeholder title="Review queue" description="Pending transfer requests for Computer Sciences." mockup="queue" />}
          />
          <Route
            path="staff/review"
            element={<Placeholder title="Review request" description="Compare the syllabus with the suggested UW course." mockup="review" />}
          />

          <Route
            path="department"
            element={<Placeholder title="Department approvals" description="Cases that registrar staff forwarded to you." mockup="dept" />}
          />

          <Route
            path="admin"
            element={<Placeholder title="Catalog & audit" description="Manage the UW course catalog and see every decision." mockup="admin" />}
          />

          <Route path="styles" element={<StyleReference />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
