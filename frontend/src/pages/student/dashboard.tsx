import { CircleAlert, FileText, Hourglass, Plus } from 'lucide-react';
import { api } from '../../api';
import { RequestOutcome, RequestPair, RequestProgress } from '../../components/request/request-summary';
import { ButtonLink } from '../../components/ui/button';
import { Notice } from '../../components/ui/notice';
import { EmptyState, Loading, PageHeader } from '../../components/ui/page';
import { StatTile } from '../../components/ui/stat-tile';
import { formatDate, outsideName } from '../../lib/format';
import { useAsync } from '../../lib/use-async';
import type { TransferRequest } from '../../types/request';

/** Screen 1: the student's requests and what each one counts as. */
export function StudentDashboard() {
  const { data, error, loading, reload } = useAsync(() => api.listMyRequests(), 'mine');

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
          <Stats requests={data} />
          <RequestList requests={data} />
        </>
      ) : null}
    </>
  );
}

function Stats({ requests }: { requests: TransferRequest[] }) {
  const count = (pred: (r: TransferRequest) => boolean) => requests.filter(pred).length;
  const inReview = count((r) => ['ai_pending', 'in_staff_review', 'with_department'].includes(r.status));
  const yourTurn = count((r) => r.status === 'needs_info' || r.status === 'draft');

  return (
    <div className="mb-6 grid grid-cols-2 gap-3 lg:max-w-xl">
      <StatTile icon={<Hourglass size={20} />} value={inReview} label="In review" />
      <StatTile icon={<CircleAlert size={20} />} value={yourTurn} label="Waiting for you" />
    </div>
  );
}

const ACTION: Partial<Record<TransferRequest['status'], string>> = {
  draft: 'Finish',
  needs_info: 'Add info',
};

function RequestList({ requests }: { requests: TransferRequest[] }) {
  return (
    <section aria-labelledby="requests-heading" className="overflow-hidden rounded-xl border border-line bg-surface shadow-card">
      <h2 id="requests-heading" className="sr-only">
        Your requests
      </h2>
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
