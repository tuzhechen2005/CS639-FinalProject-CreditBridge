import { ArrowDown, ArrowRight } from 'lucide-react';
import { cn } from '../../lib/utils';

/** A course code in monospace: exact codes matter (MTH 101 is not MATH 101). */
export function CourseCode({ code, className }: { code: string; className?: string }) {
  return <span className={cn('whitespace-nowrap font-mono font-semibold text-fg', className)}>{code}</span>;
}

export interface CourseRef {
  code: string;
  title?: string;
  /** e.g. "Lakeshore State University" (outside courses only). */
  school?: string;
  credits?: number;
}

function CourseLabel({ course }: { course: CourseRef }) {
  return (
    <span className="min-w-0">
      <CourseCode code={course.code} />
      {course.title && <span className="text-fg"> · {course.title}</span>}
      {(course.school || course.credits) && (
        <span className="block text-xs text-fg-muted">
          {[course.school, course.credits ? `${course.credits} cr` : null].filter(Boolean).join(' · ')}
        </span>
      )}
    </span>
  );
}

/**
 * Outside course on the left → UW course(s) on the right, everywhere a pair appears. Two or more
 * UW courses are joined with "+" and marked "all required". Stacks with a down arrow on phones.
 */
export function CoursePair({
  outside,
  uw,
  className,
}: {
  outside: CourseRef;
  uw: CourseRef[];
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-1.5 text-sm sm:flex-row sm:items-start sm:gap-3', className)}>
      <CourseLabel course={outside} />
      <span aria-label="transfers as" className="shrink-0 text-fg-subtle sm:pt-0.5">
        <ArrowDown aria-hidden size={16} className="sm:hidden" />
        <ArrowRight aria-hidden size={16} className="hidden sm:block" />
      </span>
      {uw.length === 0 ? (
        <span className="text-fg-muted">No UW equivalent</span>
      ) : (
        <span className="flex min-w-0 flex-col gap-1">
          {uw.map((course, i) => (
            <span key={course.code} className="flex items-start gap-1.5">
              {i > 0 && <span className="font-bold text-fg-muted">+</span>}
              <CourseLabel course={course} />
            </span>
          ))}
          {uw.length > 1 && <span className="text-xs font-semibold text-fg-muted">All listed courses required</span>}
        </span>
      )}
    </div>
  );
}
