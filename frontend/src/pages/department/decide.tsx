import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { useId, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api';
import { MatchCard } from '../../components/match/match-card';
import { OUTCOMES, OutcomeBadge, StatusBadge } from '../../components/match/status';
import { SyllabusPanel } from '../../components/match/syllabus-panel';
import { RequestPair } from '../../components/request/request-summary';
import { Button, ButtonLink } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Checkbox, Hint, Input, Label, Textarea } from '../../components/ui/input';
import { Notice } from '../../components/ui/notice';
import { Loading, PageHeader } from '../../components/ui/page';
import { aiOutcome } from '../../lib/ai';
import { formatDate, outsideName } from '../../lib/format';
import { useAsync } from '../../lib/use-async';
import { cn } from '../../lib/utils';
import type { Outcome } from '../../types/match';
import type { TransferRequest } from '../../types/request';

/** The outcomes a person can choose. "No UW equivalent" is the AI's word; a person says "not
 * approved" or "elective credit". */
const CHOICES: Outcome[] = ['equivalent', 'elective_credit', 'not_approved'];

/** A chosen option takes its outcome's colour, so "counts toward major" never looks like an error. */
const CHOSEN: Partial<Record<Outcome, string>> = {
  equivalent: 'border-success bg-success-soft',
  elective_credit: 'border-info bg-info-soft',
  not_approved: 'border-danger bg-danger-soft',
};

/** Screen 6b: a forwarded case, side by side with the AI's suggestion, and the decision form. */
export function DepartmentDecide() {
  const { id } = useParams();
  const { data: req, error, loading } = useAsync(() => api.getRequest(Number(id)), id);

  if (loading && !req) return <Loading label="Loading the case…" />;
  if (error || !req) {
    return (
      <>
        <BackLink />
        <Notice>{error?.message ?? "We couldn't load this case."}</Notice>
      </>
    );
  }

  const m = req.match;
  const top = m?.candidates[0];
  const outcome = aiOutcome(m);
  const meta = [req.outside.school, `${req.outside.credits} cr`, req.outside.term, `Student ${req.student_id}`]
    .filter(Boolean)
    .join(' · ');

  return (
    <>
      <BackLink />
      <PageHeader
        title={outsideName(req.outside)}
        description={meta}
        actions={req.status !== 'decided' && <StatusBadge status={req.status} />}
      />

      <div className="space-y-4">
        {req.forward_note && req.status === 'with_department' && (
          <Notice tone="info">
            <strong>Registrar staff asked:</strong> {req.forward_note}
          </Notice>
        )}

        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Syllabus</CardTitle>
              <CardDescription>
                As the student pasted it. Green: text the AI matched. Red: text that tries to instruct the AI.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <SyllabusPanel text={req.syllabus_text} quotes={top?.matched_outcomes} className="max-h-[520px]" />
            </CardContent>
          </Card>

          <section aria-labelledby="ai-heading" className="space-y-3">
            <div className="rounded-xl border border-dashed border-line-strong bg-surface p-4">
              <h2 id="ai-heading" className="text-sm font-bold text-fg-muted">
                AI estimate
              </h2>
              {m?.needs_manual_review ? (
                <div className="mt-2 flex items-start gap-2 text-sm text-danger-text">
                  <ShieldAlert aria-hidden size={16} className="mt-0.5 shrink-0" />
                  <div>
                    <strong>The AI output failed a check and was not used.</strong>
                    <ul className="mt-1 list-disc pl-5">
                      {m.review_reasons.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : outcome ? (
                <>
                  <div className="mt-1.5">
                    <OutcomeBadge outcome={outcome} ai />
                  </div>
                  <p className="mt-1.5 text-sm text-fg-muted">
                    Confidence sorts the queue. It never decides anything: you do.
                  </p>
                </>
              ) : (
                <p className="mt-1.5 text-sm text-fg-muted">
                  {m ? 'The AI had too little information to suggest a course.' : 'Matching was unavailable for this request.'}
                </p>
              )}
            </div>
            {!m?.needs_manual_review &&
              m?.candidates.map((c, i) => (
                <MatchCard
                  key={c.uw_course_id}
                  candidate={c}
                  courses={req.uw_courses}
                  best={i === 0 && outcome === 'equivalent'}
                  audience="reviewer"
                />
              ))}
          </section>
        </div>

        {req.status === 'with_department' ? <DecisionForm req={req} /> : <AlreadyDecided req={req} />}
      </div>
    </>
  );
}

function BackLink() {
  return (
    <Link to="/department" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-fg-muted hover:text-fg">
      <ArrowLeft aria-hidden size={16} />
      Approvals
    </Link>
  );
}

function AlreadyDecided({ req }: { req: TransferRequest }) {
  if (!req.decision) {
    return <Notice tone="info">This case is not waiting for the department.</Notice>;
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>Decision</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <OutcomeBadge outcome={req.decision.outcome} />
        <RequestPair req={req} />
        <p className="text-sm text-fg">{req.decision.note}</p>
        <p className="text-[13px] text-fg-muted">
          Decided by {req.decision.decided_by === 'staff' ? 'registrar staff' : 'the department'} on{' '}
          {formatDate(req.decision.decided_at)}
        </p>
      </CardContent>
    </Card>
  );
}

function DecisionForm({ req }: { req: TransferRequest }) {
  const navigate = useNavigate();
  const ids = useId();
  const suggested = aiOutcome(req.match) === 'equivalent' ? req.match?.candidates[0]?.uw_course_id : undefined;
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [course, setCourse] = useState(suggested ?? '');
  const [note, setNote] = useState('');
  const [saveRule, setSaveRule] = useState(true);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!outcome) return setError('Choose what the course counts as.');
    if (outcome === 'equivalent' && !course.trim()) return setError('Enter the UW course it counts as.');
    if (!note.trim()) return setError('Add a note for the student.');
    setError(undefined);
    setSaving(true);
    try {
      await api.decideRequest(req.id, {
        outcome,
        uw_course_ids: outcome === 'equivalent' ? [course.trim()] : [],
        note: note.trim(),
        save_rule: saveRule && outcome !== 'not_approved',
      });
      navigate('/department', { state: { decided: outsideName(req.outside) } });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.');
      setSaving(false);
    }
  }

  const ruleTarget = outcome === 'equivalent' ? course.trim().toUpperCase() || 'the UW course' : 'COMP SCI elective credit';

  return (
    <Card>
      <CardHeader>
        <CardTitle>Your decision</CardTitle>
        <CardDescription>The student sees the outcome and your note. The AI estimate and your decision both go in the audit log.</CardDescription>
      </CardHeader>
      <CardContent>
        <form noValidate onSubmit={onSubmit} className="space-y-5">
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-fg-muted">What does this course count as?</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {CHOICES.map((o) => {
                const { label, Icon, help } = OUTCOMES[o];
                const checked = outcome === o;
                return (
                  <label
                    key={o}
                    className={cn(
                      'flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 transition-colors',
                      checked ? CHOSEN[o] : 'border-line-strong hover:bg-surface-2',
                    )}
                  >
                    <input
                      type="radio"
                      name={`${ids}-outcome`}
                      value={o}
                      checked={checked}
                      onChange={() => setOutcome(o)}
                      className="mt-1 h-4 w-4 shrink-0 accent-accent"
                    />
                    <span>
                      <span className="flex items-center gap-1.5 text-sm font-bold text-fg">
                        <Icon aria-hidden size={16} />
                        {label}
                      </span>
                      <span className="mt-0.5 block text-[13px] text-fg-muted">
                        {o === 'not_approved' ? 'Does not transfer. Explain why in the note.' : help}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {outcome === 'equivalent' && (
            <div className="max-w-sm">
              <Label htmlFor={`${ids}-course`}>UW course</Label>
              <Input
                id={`${ids}-course`}
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                list={`${ids}-courses`}
                placeholder="COMP SCI 577"
              />
              <datalist id={`${ids}-courses`}>
                {/* The AI's candidates; any catalog code can be typed, and the server checks it. */}
                {Object.values(req.uw_courses).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </datalist>
              {suggested && <Hint>The AI suggested {suggested}.</Hint>}
            </div>
          )}

          <div>
            <Label htmlFor={`${ids}-note`}>Note for the student (required)</Label>
            <Textarea
              id={`${ids}-note`}
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Why you decided this"
              className="resize-y"
            />
          </div>

          {outcome && outcome !== 'not_approved' && (
            <label className="flex items-start gap-2.5 text-sm text-fg">
              <Checkbox checked={saveRule} onChange={(e) => setSaveRule(e.target.checked)} className="mt-0.5" />
              <span>
                Save for future students: {req.outside.code} from {req.outside.school} counts as {ruleTarget} for the
                next 5 years.
              </span>
            </label>
          )}

          {error && <Notice>{error}</Notice>}

          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="lg" disabled={saving}>
              {saving ? 'Saving…' : 'Save decision'}
            </Button>
            <ButtonLink to="/department" variant="ghost" size="lg">
              Cancel
            </ButtonLink>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
