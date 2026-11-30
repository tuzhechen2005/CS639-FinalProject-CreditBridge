import { ArrowLeft } from 'lucide-react';
import { useId, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api';
import { OUTCOMES, StatusBadge } from '../../components/match/status';
import { CaseEvidence, caseMeta, DecisionSummary, OptionCard } from '../../components/request/case-review';
import { Button, ButtonLink } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Checkbox, Hint, Input, Label, Textarea } from '../../components/ui/input';
import { Notice } from '../../components/ui/notice';
import { Loading, PageHeader } from '../../components/ui/page';
import { aiOutcome } from '../../lib/ai';
import { outsideName } from '../../lib/format';
import { useAsync } from '../../lib/use-async';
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


  return (
    <>
      <BackLink />
      <PageHeader
        title={outsideName(req.outside)}
        description={caseMeta(req)}
        actions={req.status !== 'decided' && <StatusBadge status={req.status} />}
      />

      <div className="space-y-4">
        {req.forward_note && req.status === 'with_department' && (
          <Notice tone="info">
            <strong>Registrar staff asked:</strong> {req.forward_note}
          </Notice>
        )}

        <CaseEvidence req={req} />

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
  return req.decision ? <DecisionSummary req={req} /> : <Notice tone="info">This case is not waiting for the department.</Notice>;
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
              {CHOICES.map((o) => (
                <OptionCard
                  key={o}
                  name={`${ids}-outcome`}
                  value={o}
                  checked={outcome === o}
                  onChange={() => setOutcome(o)}
                  Icon={OUTCOMES[o].Icon}
                  label={OUTCOMES[o].label}
                  help={o === 'not_approved' ? 'Does not transfer. Explain why in the note.' : (OUTCOMES[o].help ?? '')}
                  chosenClass={CHOSEN[o] ?? ''}
                />
              ))}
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
