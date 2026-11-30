import { ArrowDown, ArrowRight } from 'lucide-react';
import { cn } from '../../lib/utils';

/**
 * A UW course code as a grey chip in the normal font, as UW students know it from Madgrades. UW
 * subject codes contain spaces (`E C E 539`, `L I S 102`), which monospace would spread apart.
 */
export function CourseCode({ code, className }: { code: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-sm bg-surface-3 px-1.5 py-0.5 text-[13px] font-semibold text-fg-muted',
        className,
      )}
    >
      {code}
    </span>
  );
}

/** Every code of a cross-listed UW course (`COMP SCI 539 · E C E 539 · M E 539`), as chips. */
export function CourseCodes({ codes, className }: { codes: string[]; className?: string }) {
  return (
    <span className={cn('inline-flex flex-wrap gap-1', className)}>
      {codes.map((c) => (
        <CourseCode key={c} code={c} />
      ))}
    </span>
  );
}

/** An outside course code exactly as the student typed it, in monospace: exact characters
 * matter (an equivalency for MTH 101 does not apply to MATH 101). */
export function OutsideCode({ code, className }: { code: string; className?: string }) {
  return <span className={cn('whitespace-nowrap font-mono font-semibold text-fg', className)}>{code}</span>;
}

export interface CourseRef {
  code: string;
  /** Other UW codes the same course is listed under (UW courses only). */
  crossListed?: string[];
  title?: string;
  /** e.g. "Lakeshore State University" (outside courses only). */
  school?: string;
  credits?: number;
}

function meta(course: CourseRef) {
  return [course.school, course.credits ? `${course.credits} cr` : null].filter(Boolean).join(' · ');
}

/** Outside course: the code as typed comes first, because that's how the student knows it. */
function OutsideLabel({ course }: { course: CourseRef }) {
  return (
    <span className="min-w-0">
      <OutsideCode code={course.code} />
      {course.title && <span className="text-fg"> · {course.title}</span>}
      {meta(course) && <span className="block text-[13px] text-fg-muted">{meta(course)}</span>}
    </span>
  );
}

/** UW course: the title first, its code chip(s) under it. */
function UwLabel({ course }: { course: CourseRef }) {
  return (
    <span className="flex min-w-0 flex-col items-start gap-1">
      {course.title && <span className="font-semibold text-fg">{course.title}</span>}
      <span className="flex flex-wrap items-center gap-1.5">
        <CourseCodes codes={[course.code, ...(course.crossListed ?? [])]} />
        {meta(course) && <span className="text-[13px] text-fg-muted">{meta(course)}</span>}
      </span>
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
  emptyLabel = 'No UW equivalent',
  className,
}: {
  outside: CourseRef;
  uw: CourseRef[];
  /** What the right side says when there is no UW course (e.g. "COMP SCI elective"). */
  emptyLabel?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-1.5 text-sm sm:flex-row sm:items-start sm:gap-3', className)}>
      <OutsideLabel course={outside} />
      <span aria-label="transfers as" className="shrink-0 text-fg-subtle sm:pt-0.5">
        <ArrowDown aria-hidden size={16} className="sm:hidden" />
        <ArrowRight aria-hidden size={16} className="hidden sm:block" />
      </span>
      {uw.length === 0 ? (
        <span className="text-fg-muted">{emptyLabel}</span>
      ) : (
        <span className="flex min-w-0 flex-col gap-2">
          {uw.map((course, i) => (
            <span key={course.code} className="flex items-start gap-1.5">
              {i > 0 && <span className="font-bold text-fg-muted">+</span>}
              <UwLabel course={course} />
            </span>
          ))}
          {uw.length > 1 && <span className="text-[13px] font-semibold text-fg-muted">All listed courses required</span>}
        </span>
      )}
    </div>
  );
}
