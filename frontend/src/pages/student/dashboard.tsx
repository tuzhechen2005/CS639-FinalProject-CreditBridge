import { CircleAlert, FileText, Hourglass, Plus, X } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../api';
import { RequestOutcome, RequestPair, RequestProgress } from '../../components/request/request-summary';
import { ButtonLink } from '../../components/ui/button';
import { Notice } from '../../components/ui/notice';
import { EmptyState, Loading, PageHeader } from '../../components/ui/page';
import { StatTile } from '../../components/ui/stat-tile';
import { formatDate, outsideName } from '../../lib/format';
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
        return (
          <StatTile
            key={key}
            // Clicking the active tile again shows everything.
            to={active ? '/student' : `/student?show=${key}`}
            active={active}
            icon={<Icon size={20} />}
            value={requests.filter(match).length}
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

const ACTION: Partial<Record<TransferRequest['status'], string>> = {
  draft: 'Finish',
  needs_info: 'Add info',
};

function RequestList({ requests, label }: { requests: TransferRequest[]; label: string }) {
  return (
    <section aria-label={label} className="overflow-hidden rounded-xl border border-line bg-surface shadow-card">
      {/* Column labels on wide screens; on phones each row stacks. */}
      <div
        aria-hidden
        className="hidden grid-cols-[minmax(0,1fr)_14.5rem_10.5rem_4.5rem_5.5rem] gap-4 border-b border-line bg-surface-2 px-5 py-2.5 text-xs font-bold uppercase tracking-wide text-fg-muted lg:grid"
      >
        <span>Your course → UW course</span>
        <span>Counts as</span>
        <span>Status</span>
        <span>Updated</span>
        <span />
      </div>
      <ul className="divide-y divide-line">
        {requests.map((r) => (
          <li
            key={r.id}
            className="grid gap-3 px-5 py-4 lg:grid-cols-[minmax(0,1fr)_14.5rem_10.5rem_4.5rem_5.5rem] lg:items-center lg:gap-4"
          >
            <RequestPair req={r} />
            {/* One line of badges on phones; two columns on wide screens. */}
            <div className="flex flex-wrap items-start gap-2 lg:contents">
              <span className="flex">
                <RequestOutcome req={r} />
              </span>
              <span className="flex">
                <RequestProgress req={r} />
              </span>
            </div>
            <span className="text-sm text-fg-muted">
              <span className="lg:hidden">Updated </span>
              {formatDate(r.updated_at)}
            </span>
            <ButtonLink
              to={`/student/requests/${r.id}`}
              variant={ACTION[r.status] ? 'soft' : 'outline'}
              size="sm"
              aria-label={`${ACTION[r.status] ?? 'View'} ${outsideName(r.outside)}`}
              className="justify-self-start lg:justify-self-end"
            >
              {ACTION[r.status] ?? 'View'}
            </ButtonLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
