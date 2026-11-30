import { ChevronRight, CircleAlert, CornerDownRight, FileText, Hourglass, Plus, X } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../api';
import { OutsideLine, RequestOutcome, RequestProgress, UwLine } from '../../components/request/request-summary';
import { buttonClasses, ButtonLink } from '../../components/ui/button';
import { Notice } from '../../components/ui/notice';
import { EmptyState, Loading, PageHeader } from '../../components/ui/page';
import { StatTile } from '../../components/ui/stat-tile';
import { cn } from '../../lib/utils';
import { useAsync } from '../../lib/use-async';
import type { TransferRequest } from '../../types/request';

/** The two counts at the top. Each tile opens the list filtered to its requests (`?show=`). */
const FILTERS = {
  review: {
    label: 'In review',
    Icon: Hourglass,
    match: (r: TransferRequest) => ['ai_pending', 'in_staff_review', 'with_department'].includes(r.status),
    empty: 'Nothing is in review. Requests you send for official review show up here.',
  },
  waiting: {
    label: 'Waiting for you',
    Icon: CircleAlert,
    match: (r: TransferRequest) => r.status === 'needs_info' || r.status === 'draft',
    empty: "You're all caught up. Requests you haven't sent yet, or that staff ask you about, show up here.",
  },
} as const;

type Filter = keyof typeof FILTERS;

/** Screen 1: the student's requests and what each one counts as. */
export function StudentDashboard() {
  const { data, error, loading, reload } = useAsync(() => api.listMyRequests(), 'mine');
  const [params] = useSearchParams();
  const show = params.get('show');
  const filter: Filter | null = show && show in FILTERS ? (show as Filter) : null;

  return (
    <>
      <PageHeader
        title="My transfer requests"
        description="See how the courses you took at other schools count at UW–Madison."
        actions={
          <ButtonLink to="/student/submit">
            <Plus aria-hidden size={16} />
            Submit a course
          </ButtonLink>
        }
      />

      {error && (
        <Notice className="mb-4">
          {error.message}{' '}
          <button type="button" className="font-semibold underline" onClick={reload}>
            Try again
          </button>
        </Notice>
      )}

      {loading && !data ? (
        <Loading label="Loading your requests…" />
      ) : data && data.length === 0 ? (
        <EmptyState icon={<FileText size={20} />} title="No requests yet">
          <p>Submit a course you took at another school to see how it might transfer.</p>
          <ButtonLink to="/student/submit" className="mt-4">
            <Plus aria-hidden size={16} />
            Submit a course
          </ButtonLink>
        </EmptyState>
      ) : data ? (
        <>
          <Stats requests={data} filter={filter} />
          {filter ? (
            <FilteredList requests={data} filter={filter} />
          ) : (
            <RequestList requests={data} label="Your requests" />
          )}
        </>
      ) : null}
    </>
  );
}

function Stats({ requests, filter }: { requests: TransferRequest[]; filter: Filter | null }) {
  return (
    <nav aria-label="Filter your requests" className="mb-6 grid grid-cols-2 gap-3 lg:max-w-xl">
      {(Object.keys(FILTERS) as Filter[]).map((key) => {
        const { label, Icon, match } = FILTERS[key];
        const active = filter === key;
        const count = requests.filter(match).length;
        return (
          <StatTile
            key={key}
            // Anything waiting for the student turns the tile amber.
            tone={key === 'waiting' && count > 0 ? 'warning' : 'default'}
            // Clicking the active tile again shows everything.
            to={active ? '/student' : `/student?show=${key}`}
            active={active}
            icon={<Icon size={20} />}
            value={count}
            label={label}
          />
        );
      })}
    </nav>
  );
}

function FilteredList({ requests, filter }: { requests: TransferRequest[]; filter: Filter }) {
  const { label, Icon, match, empty } = FILTERS[filter];
  const shown = requests.filter(match);
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-bold text-fg">
          {label} <span className="font-normal text-fg-muted">· {shown.length}</span>
        </h2>
        <Link to="/student" className="inline-flex items-center gap-1 text-sm font-semibold text-fg-muted hover:text-fg">
          <X aria-hidden size={16} />
          Show all requests
        </Link>
      </div>
      {shown.length === 0 ? (
        <EmptyState icon={<Icon size={20} />} title={`Nothing ${label.toLowerCase()}`}>
          {empty}
        </EmptyState>
      ) : (
        <RequestList requests={shown} label={label} />
      )}
    </>
  );
}

/** Requests that need the student get a visible action; the rest just open on click. */
const ACTION: Partial<Record<TransferRequest['status'], { label: string; variant: 'warning' | 'soft' }>> = {
  draft: { label: 'Finish', variant: 'soft' },
  needs_info: { label: 'Add info', variant: 'warning' },
};

// Course pair | counts as | status | action. The pair is two lines: your course, then ↳ the UW
// course right under it, so the transfer reads top to bottom.
const COLUMNS = 'lg:grid-cols-[minmax(0,1fr)_12rem_12rem_5.5rem]';

/** One card per request, a little apart; the whole card opens the request. */
function RequestList({ requests, label }: { requests: TransferRequest[]; label: string }) {
  return (
    <section aria-label={label}>
      {/* Column labels on wide screens; on phones each card stacks. */}
      <div aria-hidden className={cn('hidden gap-x-4 px-5 pb-2 text-[13px] font-semibold text-fg-muted lg:grid', COLUMNS)}>
        <span>Your course → UW course</span>
        <span>Counts as</span>
        <span>Status</span>
        <span />
      </div>
      <ul className="space-y-2.5">
        {requests.map((r) => {
          const action = ACTION[r.status];
          const needsInfo = r.status === 'needs_info';
          return (
            <li key={r.id}>
              <Link
                to={`/student/requests/${r.id}`}
                className={cn(
                  'group relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 overflow-hidden rounded-xl border px-5 py-3.5 shadow-card transition-[background-color,border-color,filter]',
                  COLUMNS,
                  needsInfo
                    ? // A problem the student has to fix: impossible to miss in the list.
                      'border-warning bg-warning-soft before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-warning hover:brightness-95'
                    : 'border-line bg-surface hover:border-line-strong hover:bg-surface-2',
                )}
              >
                <div className="min-w-0">
                  <OutsideLine req={r} />
                  <div className="mt-1 flex min-w-0 items-center gap-1.5">
                    <CornerDownRight aria-hidden size={16} className="shrink-0 text-fg-subtle" />
                    <span className="sr-only">transfers as </span>
                    <UwLine req={r} />
                  </div>
                </div>
                {/* Badges share a line on phones; two columns on wide screens. */}
                <div className="col-start-1 flex flex-wrap gap-2 lg:contents">
                  {/* An empty cell takes no room on phones but keeps its column on wide screens. */}
                  <span className="flex empty:hidden lg:empty:flex">
                    <RequestOutcome req={r} />
                  </span>
                  <span className="flex empty:hidden lg:empty:flex">
                    <RequestProgress req={r} />
                  </span>
                </div>
                <span className="col-start-2 row-span-2 row-start-1 justify-self-end lg:col-start-auto lg:row-span-1 lg:row-start-auto">
                  {action ? (
                    // Looks like a button; the whole card is the link.
                    <span className={buttonClasses({ variant: action.variant, size: 'sm' })}>{action.label}</span>
                  ) : (
                    <ChevronRight aria-hidden size={20} className="text-fg-subtle transition-colors group-hover:text-fg" />
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
