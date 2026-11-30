// Every screen in the main workflow, grouped by role (docs/proposal.md, "What the application
// does"). The header shows the links for the current role.

export type Role = 'student' | 'staff' | 'department' | 'admin';

export interface Screen {
  path: string;
  label: string;
  /** Hidden from the header (reached from another screen). */
  hidden?: boolean;
}

export const ROLES: Record<Role, { label: string; home: string; screens: Screen[] }> = {
  student: {
    label: 'Student',
    home: '/student',
    screens: [
      { path: '/student', label: 'My requests' },
      { path: '/student/submit', label: 'Submit a course' },
      { path: '/student/requests/:id', label: 'Request', hidden: true },
      { path: '/student/requests/:id/edit', label: 'Edit request', hidden: true },
    ],
  },
  staff: {
    label: 'Staff',
    home: '/staff',
    screens: [
      { path: '/staff', label: 'Review queue' },
      { path: '/staff/requests/:id', label: 'Review request', hidden: true },
    ],
  },
  department: {
    label: 'Department',
    home: '/department',
    screens: [
      { path: '/department', label: 'Approvals' },
      { path: '/department/requests/:id', label: 'Decide', hidden: true },
    ],
  },
  admin: {
    label: 'Admin',
    home: '/admin',
    screens: [{ path: '/admin', label: 'Catalog & audit' }],
  },
};

export function roleForPath(pathname: string): Role | null {
  const first = pathname.split('/')[1];
  return first in ROLES ? (first as Role) : null;
}
