import { CornerDownRight, Hand, Inbox, ShieldAlert, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { api } from '../../api';
import { ConfidenceMeter } from '../../components/match/confidence';
import { OutsideLine, RequestOutcome, UwLine } from '../../components/request/request-summary';
import { ButtonLink } from '../../components/ui/button';
import { Select } from '../../components/ui/input';
import { Notice } from '../../components/ui/notice';
import { EmptyState, Loading, PageHeader } from '../../components/ui/page';
import { StatTile } from '../../components/ui/stat-tile';
import { aiOutcome } from '../../lib/ai';
import { formatAge, outsideName } from '../../lib/format';
import { useAsync } from '../../lib/use-async';
import { cn } from '../../lib/utils';
import type { TransferRequest } from '../../types/request';

const flagged = (r: TransferRequest) => r.match?.needs_manual_review === true;
/** No AI suggestion to start from: matching was down, or the syllabus was too thin. */
const byHand = (r: TransferRequest) => !flagged(r) && aiOutcome(r.match) === null;
const confidence = (r: TransferRequest) => (aiOutcome(r.match) ? (r.match?.candidates[0]?.confidence ?? 0) : null);

const FILTERS = {
  flagged: { label: 'Flagged', match: flagged, empty: 'No flagged requests. Every AI answer in the queue passed the checks.' },
  manual: { label: 'No AI suggestion', match: byHand, empty: 'Every request in the queue has an AI suggestion to start from.' },
} as const;
type Filter = keyof typeof FILTERS;

type Sort = 'oldest' | 'low' | 'high';

// Course pair | AI estimate | confidence | waiting | action.
const COLUMNS = 'lg:grid-cols-[minmax(0,1fr)_12rem_12.5rem_5rem_5.5rem]';

/** Screen 4: requests waiting for registrar staff. */
export function StaffQueue() {
  const { data, error, loading, reload } = useAsync(() => api.listStaffQueue(), 'staff');
  const [params] = useSearchParams();
  const show = params.get('show');
  const filter: Filter | null = show && show in FILTERS ? (show as Filter) : null;
  const [sort, setSort] = useState<Sort>('oldest');
  // The review page sends staff back here with what they just did.
  const done = (useLocation().state as { done?: string } | null)?.done;

  const rows = sortRows((data ?? []).filter(filter ? FILTERS[filter].match : () => true), sort);

  return (
    <>
      <PageHeader
        title="Review queue"
        description="Transfer requests waiting for registrar staff. The AI's estimate is a starting point; you decide."
      />

      {done && (
        <Notice tone="success" className="mb-4">
          {done}
        </Notice>
      )}
      {error && (
        <Notice className="mb-4">
          {error.message}{' '}
          <button type="button" className="font-semibold underline" onClick={reload}>
            Try again
          </button>
        </Notice>
      )}

      {loading && !data ? (
        <Loading label="Loading the queue…" />
      ) : data && data.length === 0 ? (
        <EmptyState icon={<Inbox size={20} />} title="The queue is empty">
          New requests show up here when students send them for official review.
        </EmptyState>
      ) : data ? (
        <>
          <nav aria-label="Filter the queue" className="mb-6 grid grid-cols-3 gap-3 lg:max-w-3xl">
            <StatTile to="/staff" active={!filter} icon={<Inbox size={20} />} value={data.length} label="Waiting" />
            {(Object.keys(FILTERS) as Filter[]).map((key) => {
              const count = data.filter(FILTERS[key].match).length;
              return (
                <StatTile
                  key={key}
                  to={filter === key ? '/staff' : `/staff?show=${key}`}
                  active={filter === key}
                  tone={key === 'flagged' && count > 0 ? 'danger' : 'default'}
                  icon={key === 'flagged' ? <ShieldAlert size={20} /> : <Hand size={20} />}
                  value={count}
                  label={FILTERS[key].label}
                />
              );
            })}
          </nav>

          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-fg">
              {filter ? FILTERS[filter].label : 'All waiting'} <span className="font-normal text-fg-muted">· {rows.length}</span>
            </h2>
            <div className="flex flex-wrap items-center gap-3">
              {filter && (
                <Link to="/staff" className="inline-flex items-center gap-1 text-sm font-semibold text-fg-muted hover:text-fg">
                  <X aria-hidden size={16} />
                  Show all
                </Link>
              )}
              <label className="flex items-center gap-2 text-sm text-fg-muted">
                Sort
                <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="w-56">
                  <option value="oldest">Oldest first</option>
                  <option value="low">Lowest confidence first</option>
                  <option value="high">Highest confidence first</option>
                </Select>
              </label>
            </div>
          </div>

          {rows.length === 0 ? (
            <EmptyState icon={<Inbox size={20} />} title="Nothing here">
              {filter && FILTERS[filter].empty}
            </EmptyState>
          ) : (
            <QueueList requests={rows} />
          )}
        </>
      ) : null}
    </>
  );
}

function sortRows(rows: TransferRequest[], sort: Sort) {
  const age = (r: TransferRequest) => r.submitted_at ?? r.updated_at;
  if (sort === 'oldest') return [...rows].sort((a, b) => age(a).localeCompare(age(b)));
  // Requests without a confidence go last either way: they need a person from scratch.
  return [...rows].sort((a, b) => {
    const ca = confidence(a);
    const cb = confidence(b);
    if (ca === null || cb === null) return ca === null ? (cb === null ? 0 : 1) : -1;
    return sort === 'low' ? ca - cb : cb - ca;
  });
}

function QueueList({ requests }: { requests: TransferRequest[] }) {
  return (
    <section aria-label="Requests" className="overflow-hidden rounded-xl border border-line bg-surface shadow-card">
      <div
        aria-hidden
        className={cn(
          'hidden gap-x-4 border-b border-line bg-surface-2 px-5 py-2.5 text-[13px] font-semibold text-fg-muted lg:grid',
          COLUMNS,
        )}
      >
        <span>Course → AI suggestion</span>
        <span>AI estimate</span>
        <span>Confidence</span>
        <span>Waiting</span>
        <span />
      </div>
      <ul className="divide-y divide-line">
        {requests.map((r) => {
          const isFlagged = flagged(r);
          const conf = confidence(r);
          return (
            <li
              key={r.id}
              className={cn(
                'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 px-5 py-3',
                COLUMNS,
                // A failed guardrail check: impossible to miss.
                isFlagged && 'relative bg-danger-soft before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-danger',
              )}
            >
              <div className="min-w-0">
                <OutsideLine req={r} />
                <div className="mt-1 flex min-w-0 items-center gap-1.5">
                  <CornerDownRight aria-hidden size={16} className="shrink-0 text-fg-subtle" />
                  {isFlagged ? (
                    <span className="text-sm font-semibold text-danger-text">Flagged: AI output not used</span>
                  ) : r.match ? (
                    <UwLine req={r} />
                  ) : (
                    <span className="text-sm text-fg-muted">No AI suggestion: matching was busy</span>
                  )}
                </div>
              </div>
              <span className="col-start-1 flex empty:hidden lg:col-start-auto lg:empty:flex">
                <RequestOutcome req={r} />
              </span>
              <span className="col-start-1 flex empty:hidden lg:col-start-auto lg:empty:flex">
                {conf !== null && <ConfidenceMeter value={conf} />}
              </span>
              <span className="col-start-1 text-sm text-fg-muted lg:col-start-auto">
                <span className="lg:hidden">Waiting </span>
                {formatAge(r.submitted_at ?? r.updated_at)}
              </span>
              <ButtonLink
                to={`/staff/requests/${r.id}`}
                size="sm"
                aria-label={`Review ${outsideName(r.outside)}`}
                className="col-start-2 row-span-4 row-start-1 justify-self-end lg:col-start-auto lg:row-span-1 lg:row-start-auto"
              >
                Review
              </ButtonLink>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
