import { Building2, CornerDownRight, MessageSquareText } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { api } from '../../api';
import { OutsideLine, RequestOutcome, UwLine } from '../../components/request/request-summary';
import { ButtonLink } from '../../components/ui/button';
import { Notice } from '../../components/ui/notice';
import { EmptyState, Loading, PageHeader } from '../../components/ui/page';
import { formatAge, outsideName } from '../../lib/format';
import { useAsync } from '../../lib/use-async';
import { cn } from '../../lib/utils';

// Course pair + staff question | AI estimate | waiting | action.
const COLUMNS = 'lg:grid-cols-[minmax(0,1fr)_12rem_6rem_5.5rem]';

/** Screen 6: cases registrar staff forwarded to the department, oldest first. */
export function DepartmentQueue() {
  const { data, error, loading, reload } = useAsync(() => api.listDepartmentQueue(), 'queue');
  // The decision page sends the approver back here with what was just decided.
  const decided = (useLocation().state as { decided?: string } | null)?.decided;

  return (
    <>
      <PageHeader
        title="Department approvals"
        description="Cases registrar staff forwarded to Computer Sciences. Your decision is final, and the student sees your note."
      />

      {decided && (
        <Notice tone="success" className="mb-4">
          <strong>Decision saved for {decided}.</strong> The student can see it now.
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
        <Loading label="Loading forwarded cases…" />
      ) : data && data.length === 0 ? (
        <EmptyState icon={<Building2 size={20} />} title="No cases waiting">
          When registrar staff forward a request to Computer Sciences, it shows up here.
        </EmptyState>
      ) : data ? (
        <section aria-label="Forwarded cases" className="overflow-hidden rounded-xl border border-line bg-surface shadow-card">
          <div
            aria-hidden
            className={cn(
              'hidden gap-x-4 border-b border-line bg-surface-2 px-5 py-2.5 text-[13px] font-semibold text-fg-muted lg:grid',
              COLUMNS,
            )}
          >
            <span>Course → AI suggestion</span>
            <span>AI estimate</span>
            <span>Waiting</span>
            <span />
          </div>
          <ul className="divide-y divide-line">
            {data.map((r) => (
              <li
                key={r.id}
                className={cn('grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 px-5 py-3', COLUMNS)}
              >
                <div className="min-w-0">
                  <OutsideLine req={r} />
                  <div className="mt-1 flex min-w-0 items-center gap-1.5">
                    <CornerDownRight aria-hidden size={16} className="shrink-0 text-fg-subtle" />
                    <span className="sr-only">AI suggests </span>
                    <UwLine req={r} />
                  </div>
                  {r.forward_note && (
                    <p className="mt-1 flex min-w-0 items-center gap-1.5 text-sm text-fg-muted" title={r.forward_note}>
                      <MessageSquareText aria-hidden size={16} className="shrink-0 text-fg-subtle" />
                      <span className="sr-only">Staff asked: </span>
                      <span className="truncate">{r.forward_note}</span>
                    </p>
                  )}
                </div>
                <span className="col-start-1 flex lg:col-start-auto">
                  <RequestOutcome req={r} />
                </span>
                <span className="col-start-1 text-sm text-fg-muted lg:col-start-auto">
                  <span className="lg:hidden">Waiting </span>
                  {formatAge(r.updated_at)}
                </span>
                <ButtonLink
                  to={`/department/requests/${r.id}`}
                  size="sm"
                  aria-label={`Decide ${outsideName(r.outside)}`}
                  className="col-start-2 row-span-3 row-start-1 justify-self-end lg:col-start-auto lg:row-span-1 lg:row-start-auto"
                >
                  Decide
                </ButtonLink>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
