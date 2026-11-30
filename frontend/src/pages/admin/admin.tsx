import { Database, History, RefreshCw, ShieldAlert, ShieldCheck, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../api';
import { OUTCOMES, OutcomeBadge } from '../../components/match/status';
import { SyllabusPanel } from '../../components/match/syllabus-panel';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { DetailsDisclosure } from '../../components/ui/details';
import { Select } from '../../components/ui/input';
import { Notice } from '../../components/ui/notice';
import { EmptyState, Loading, PageHeader } from '../../components/ui/page';
import { formatDate, formatDateTime } from '../../lib/format';
import { useAsync } from '../../lib/use-async';
import { cn } from '../../lib/utils';
import type { Outcome } from '../../types/match';
import type { AuditEvent, CatalogDepartment, EquivalencyRule } from '../../types/request';

/** Screen 7: the catalog retrieval uses, guardrail flags, saved decisions and the audit log. */
export function AdminPage() {
  return (
    <>
      <PageHeader
        title="Catalog & audit"
        description="The UW catalog the AI compares against, what the guardrails caught, and every decision."
      />
      <div className="space-y-4">
        <div className="grid gap-4 lg:grid-cols-2">
          <CatalogCard />
          <FlagsCard />
        </div>
        <RulesCard />
        <AuditCard />
      </div>
    </>
  );
}

// Shared table look: header on surface-2, rows divided by line, 14px text.
const th = 'px-4 py-2.5 text-left text-[13px] font-semibold text-fg-muted';
const td = 'px-4 py-3 align-middle text-sm text-fg';

function LoadError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <Notice>
      {error.message}{' '}
      <button type="button" className="font-semibold underline" onClick={onRetry}>
        Try again
      </button>
    </Notice>
  );
}

// --- Catalog

function CatalogCard() {
  const { data, error, loading, reload, setData } = useAsync(() => api.listCatalog(), 'catalog');
  const [busy, setBusy] = useState<string>();
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string }>();

  async function reindex(dept: CatalogDepartment) {
    setBusy(dept.code);
    setMessage(undefined);
    try {
      const updated = await api.reindexCatalog(dept.code);
      setData((data ?? []).map((d) => (d.code === updated.code ? updated : d)));
      setMessage({ tone: 'success', text: `${dept.name} re-indexed.` });
    } catch (e) {
      setMessage({ tone: 'danger', text: e instanceof Error ? e.message : 'Re-indexing failed.' });
    } finally {
      setBusy(undefined);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Database aria-hidden size={18} className="text-fg-muted" />
          UW catalog
        </CardTitle>
        <CardDescription>Courses from guide.wisc.edu that retrieval searches. Re-index after the course list changes.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <LoadError error={error} onRetry={reload} />}
        {loading && !data ? (
          <Loading />
        ) : data ? (
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full">
              <thead className="bg-surface-2">
                <tr>
                  <th className={th}>Department</th>
                  <th className={th}>Courses</th>
                  <th className={th}>Indexed</th>
                  <th className={th}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.map((d) => (
                  <tr key={d.code}>
                    <td className={cn(td, 'whitespace-nowrap font-semibold')} title={d.code}>
                      {d.name}
                    </td>
                    <td className={td}>{d.loaded ? d.course_count : '—'}</td>
                    <td className={cn(td, 'whitespace-nowrap')}>
                      {d.loaded && d.indexed_at ? formatDate(d.indexed_at) : <Badge>Not loaded</Badge>}
                    </td>
                    <td className={cn(td, 'text-right')}>
                      {d.loaded && (
                        <Button variant="outline" size="sm" onClick={() => reindex(d)} disabled={busy !== undefined}>
                          <RefreshCw aria-hidden size={14} className={cn(busy === d.code && 'animate-spin')} />
                          {busy === d.code ? 'Re-indexing…' : 'Re-index'}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
        <p className="text-[13px] text-fg-muted">
          To load a new department, run{' '}
          <code className="font-mono text-fg">python -m app.matching.catalog.load_catalog &lt;subject&gt;</code> in the
          backend.
        </p>
      </CardContent>
    </Card>
  );
}

// --- Guardrail flags

function FlagsCard() {
  const { data, error, loading, reload } = useAsync(() => api.listFlagged(), 'flags');

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldAlert aria-hidden size={18} className="text-fg-muted" />
          Guardrail flags
        </CardTitle>
        <CardDescription>Requests whose AI output failed a check. The output was not used; staff review them by hand.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <LoadError error={error} onRetry={reload} />}
        {loading && !data ? (
          <Loading />
        ) : data && data.length === 0 ? (
          <EmptyState icon={<ShieldCheck size={20} />} title="Nothing flagged" className="py-8">
            Every AI answer so far passed the checks.
          </EmptyState>
        ) : data ? (
          <ul className="space-y-3">
            {data.map((r) => (
              <li key={r.id} className="rounded-lg border border-danger bg-surface p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm text-fg">
                    <span className="font-mono font-semibold">{r.outside.code}</span>
                    <span className="ml-2">{r.outside.title}</span>
                    <span className="ml-2 text-fg-muted">#{r.id}</span>
                  </span>
                  <Badge tone="danger" solid>
                    <ShieldAlert aria-hidden size={14} />
                    Flagged
                  </Badge>
                </div>
                <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm text-danger-text">
                  {r.match?.review_reasons.map((reason) => <li key={reason}>{reason}</li>)}
                </ul>
                <DetailsDisclosure summary="Syllabus" className="mt-2">
                  <SyllabusPanel text={r.syllabus_text} className="max-h-48" />
                </DetailsDisclosure>
              </li>
            ))}
          </ul>
        ) : null}
      </CardContent>
    </Card>
  );
}

// --- Saved decisions

function RulesCard() {
  const { data, error, loading, reload, setData } = useAsync(() => api.listRules(), 'rules');
  const [confirming, setConfirming] = useState<number>();
  const [removeError, setRemoveError] = useState<string>();

  async function remove(rule: EquivalencyRule) {
    setRemoveError(undefined);
    try {
      await api.deleteRule(rule.id);
      setData((data ?? []).filter((r) => r.id !== rule.id));
    } catch (e) {
      setRemoveError(e instanceof Error ? e.message : 'Could not remove it.');
    } finally {
      setConfirming(undefined);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <History aria-hidden size={18} className="text-fg-muted" />
          Saved decisions
        </CardTitle>
        <CardDescription>
          Reused for later requests for the same course from the same school, so those students get an answer at once.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <LoadError error={error} onRetry={reload} />}
        {removeError && <Notice>{removeError}</Notice>}
        {loading && !data ? (
          <Loading />
        ) : data && data.length === 0 ? (
          <p className="text-sm text-fg-muted">No saved decisions yet. Staff and departments can save one when they decide.</p>
        ) : data ? (
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[720px]">
              <thead className="bg-surface-2">
                <tr>
                  <th className={th}>Outside course</th>
                  <th className={th}>Counts as</th>
                  <th className={th}>Saved by</th>
                  <th className={th}>Expires</th>
                  <th className={th}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.map((rule) => (
                  <tr key={rule.id}>
                    <td className={td}>
                      <span className="font-mono font-semibold">{rule.outside_code}</span>
                      <span className="ml-2">{rule.outside_title}</span>
                      <span className="block text-[13px] text-fg-muted">{rule.school}</span>
                    </td>
                    <td className={td}>
                      <OutcomeChip outcome={rule.outcome} courses={rule.uw_course_ids} />
                    </td>
                    <td className={td}>
                      {rule.saved_by === 'staff' ? 'Staff' : 'Department'}
                      <span className="block text-[13px] text-fg-muted">{formatDate(rule.saved_at)}</span>
                    </td>
                    <td className={cn(td, 'whitespace-nowrap')}>{formatDate(rule.expires_at)}</td>
                    <td className={cn(td, 'whitespace-nowrap text-right')}>
                      {confirming === rule.id ? (
                        <span className="inline-flex gap-2">
                          <Button variant="destructive" size="sm" onClick={() => remove(rule)}>
                            Remove
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setConfirming(undefined)}>
                            Keep
                          </Button>
                        </span>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setConfirming(rule.id)}
                          aria-label={`Remove the saved decision for ${rule.outside_code} from ${rule.school}`}
                        >
                          Remove…
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

// --- Audit log

const ACTIONS: Record<AuditEvent['action'], string> = {
  submitted: 'Sent for review',
  forwarded: 'Forwarded to department',
  info_requested: 'Asked student for info',
  decided: 'Decided',
};

const ACTORS: Record<AuditEvent['actor'], string> = {
  student: 'Student',
  staff: 'Staff',
  department: 'Department',
  system: 'Saved decision',
};

/** Whether the person agreed with the AI: same outcome, and the same course when it's a match. */
function agrees(e: AuditEvent): boolean | null {
  if (e.action !== 'decided' || !e.decision || !e.ai?.outcome) return null;
  if (e.decision.outcome !== e.ai.outcome) return false;
  return e.decision.outcome !== 'equivalent' || e.decision.uw_course_ids[0] === e.ai.uw_course_id;
}

/** An outcome in a tight table cell: "Counts toward major" with a course shows just the course
 * ("✓ COMP SCI 577"), since a UW course implies it counts; other outcomes show their label. */
function OutcomeChip({ outcome, courses, ai = false }: { outcome: Outcome; courses: string[]; ai?: boolean }) {
  if (outcome !== 'equivalent' || courses.length === 0) return <OutcomeBadge outcome={outcome} ai={ai} />;
  const { label, tone, Icon } = OUTCOMES.equivalent;
  const Shown = ai ? Sparkles : Icon;
  return (
    <Badge tone={tone} className={cn(ai && 'border-dashed')} title={ai ? `AI estimate: ${label}` : label}>
      <Shown aria-hidden size={14} strokeWidth={2.25} />
      <span className="sr-only">{ai ? `AI estimate: ${label}, ` : `${label}, `}</span>
      {courses.join(' + ')}
    </Badge>
  );
}

type AuditFilter = 'all' | 'decisions' | 'overrides';

function AuditCard() {
  const { data, error, loading, reload } = useAsync(() => api.listAudit(), 'audit');
  const [filter, setFilter] = useState<AuditFilter>('all');

  const shown = (data ?? []).filter((e) =>
    filter === 'all' ? true : filter === 'decisions' ? e.action === 'decided' : agrees(e) === false,
  );

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <CardTitle>Audit log</CardTitle>
          <CardDescription>Every step on every request, next to what the AI suggested at the time.</CardDescription>
        </div>
        <label className="flex items-center gap-2 text-sm text-fg-muted">
          Show
          <Select value={filter} onChange={(e) => setFilter(e.target.value as AuditFilter)} className="w-52">
            <option value="all">All events</option>
            <option value="decisions">Decisions only</option>
            <option value="overrides">Overrides of the AI only</option>
          </Select>
        </label>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <LoadError error={error} onRetry={reload} />}
        {loading && !data ? (
          <Loading />
        ) : shown.length === 0 ? (
          <p className="text-sm text-fg-muted">Nothing to show for this filter.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[960px]">
              <thead className="bg-surface-2">
                <tr>
                  <th className={th}>When</th>
                  <th className={th}>Request</th>
                  <th className={th}>Who · what</th>
                  <th className={th}>AI suggested</th>
                  <th className={th}>Decision</th>
                  <th className={th}>Agree?</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((e) => {
                  const agree = agrees(e);
                  return (
                    <tr key={e.id}>
                      <td className={cn(td, 'whitespace-nowrap text-fg-muted')}>{formatDateTime(e.at)}</td>
                      <td className={cn(td, 'whitespace-nowrap')} title={e.course}>
                        <span className="text-fg-muted">#{e.request_id}</span>
                        <span className="ml-2 font-mono font-semibold">{e.course.split(' · ')[0]}</span>
                      </td>
                      <td className={cn(td, 'whitespace-nowrap')}>
                        <span className="font-semibold">{ACTORS[e.actor]}</span>
                        <span className="text-fg-muted"> · {ACTIONS[e.action]}</span>
                      </td>
                      {/* The AI and the person side by side, only where a decision was made. */}
                      <td className={cn(td, 'whitespace-nowrap')}>
                        {e.action === 'decided' && e.ai?.outcome ? (
                          <OutcomeChip outcome={e.ai.outcome} courses={e.ai.uw_course_id ? [e.ai.uw_course_id] : []} ai />
                        ) : null}
                      </td>
                      <td className={cn(td, 'whitespace-nowrap')}>
                        {e.decision ? <OutcomeChip outcome={e.decision.outcome} courses={e.decision.uw_course_ids} /> : null}
                      </td>
                      <td className={td}>
                        {agree === null ? null : agree ? (
                          <span className="font-semibold text-success-text">Yes</span>
                        ) : (
                          <span className="font-semibold text-danger-text">No · override</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
