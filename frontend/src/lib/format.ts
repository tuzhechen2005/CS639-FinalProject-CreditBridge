import type { CourseRef } from '../components/match/course';
import type { OutsideCourse, TransferRequest, UwCourse } from '../types/request';

// Formats from docs/style-guide.md, "Wording".

/** `Nov 17` (the year too, when it isn't this year). */
export function formatDate(iso: string) {
  const d = new Date(iso);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: sameYear ? undefined : 'numeric' });
}

/** `Nov 17, 2026 · 14:02`, for the audit log. */
export function formatDateTime(iso: string) {
  const d = new Date(iso);
  const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `${date} · ${time}`;
}

/** How long ago, in days: `today`, `1 day`, `4 days`. For queues, where age matters. */
export function formatAge(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return days <= 0 ? 'today' : days === 1 ? '1 day' : `${days} days`;
}

/** `CSC 211 · Data Structures in Java`. */
export function outsideName(course: OutsideCourse) {
  return `${course.code} · ${course.title}`;
}

export function outsideRef(course: OutsideCourse): CourseRef {
  return { code: course.code, title: course.title, school: course.school, credits: course.credits };
}

/** A UW course id with its catalog details, when the request includes them. */
export function uwRef(id: string, courses: TransferRequest['uw_courses']): CourseRef {
  const c: UwCourse | undefined = courses[id];
  return c ? { code: id, title: c.title, crossListed: c.cross_listed_ids, credits: c.max_credits } : { code: id };
}
