import { ArrowLeft, Building2, CircleAlert } from 'lucide-react';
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
import type { TransferRequest } from '../../types/request';

/** Everything staff can do with a request: decide it, or pass it on. */
type Action = 'equivalent' | 'elective_credit' | 'not_approved' | 'forward' | 'ask_student';

const DECIDE: Action[] = ['equivalent', 'elective_credit', 'not_approved'];

const ACTIONS: Record<Action, { label: string; help: string; Icon: typeof Building2; chosen: string; submit: string }> = {
  equivalent: {
    ...pick('equivalent'),
    help: 'Transfers as a UW course and can satisfy major requirements.',
    chosen: 'border-success bg-success-soft',
    submit: 'Save decision',
  },
  elective_credit: { ...pick('elective_credit'), chosen: 'border-info bg-info-soft', submit: 'Save decision' },
  not_approved: {
    ...pick('not_approved'),
    help: 'Does not transfer. Explain why in the note.',
    chosen: 'border-danger bg-danger-soft',
    submit: 'Save decision',
  },
  forward: {
    label: 'Forward to department',
    help: 'Ask Computer Sciences to decide. They see your question.',
    Icon: Building2,
    chosen: 'border-line-strong bg-surface-2',
    submit: 'Forward to department',
  },
  ask_student: {
    label: 'Ask the student for more',
    help: 'Send it back. The student sees your message and can add to the syllabus.',
    Icon: CircleAlert,
    chosen: 'border-warning bg-warning-soft',
    submit: 'Send to student',
  },
};

function pick(o: 'equivalent' | 'elective_credit' | 'not_approved') {
  return { label: OUTCOMES[o].label, help: OUTCOMES[o].help ?? '', Icon: OUTCOMES[o].Icon };
}

/** What the text box is for, per action: decisions explain themselves to the student. */
const NOTE: Record<Action, { label: string; placeholder: string }> = {
  equivalent: { label: 'Note for the student (required)', placeholder: 'Why you decided this' },
  elective_credit: { label: 'Note for the student (required)', placeholder: 'Why it counts as elective credit' },
  not_approved: { label: 'Note for the student (required)', placeholder: 'Why it does not transfer' },
  forward: { label: 'Question for the department (required)', placeholder: 'What you need them to decide' },
  ask_student: { label: 'What should the student add? (required)', placeholder: 'e.g. the weekly topics from the syllabus' },
};

/** Screen 5: one request, the evidence side by side, and what staff do with it. */
export function StaffReview() {
  const { id } = useParams();
  const { data: req, error, loading } = useAsync(() => api.getRequest(Number(id)), id);

  if (loading && !req) return <Loading label="Loading the request…" />;
  if (error || !req) {
    return (
      <>
        <BackLink />
        <Notice>{error?.message ?? "We couldn't load this request."}</Notice>
      </>
    );
  }

  const waiting = req.status === 'in_staff_review' || req.status === 'ai_pending';

  return (
    <>
      <BackLink />
      <PageHeader
        title={outsideName(req.outside)}
        description={caseMeta(req)}
        actions={req.status !== 'decided' && <StatusBadge status={req.status} />}
      />
      <div className="space-y-4">
        <CaseEvidence req={req} />
        {waiting ? (
          <ReviewForm req={req} />
        ) : req.decision ? (
          <DecisionSummary req={req} />
        ) : (
          <Notice tone="info">
            {req.status === 'with_department'
              ? `Forwarded to the department: "${req.forward_note}"`
              : req.status === 'needs_info'
                ? `Waiting for the student: "${req.info_request}"`
                : 'This request is not waiting for staff.'}
          </Notice>
        )}
      </div>
    </>
  );
}

function BackLink() {
  return (
    <Link to="/staff" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-fg-muted hover:text-fg">
      <ArrowLeft aria-hidden size={16} />
      Review queue
    </Link>
  );
}

function ReviewForm({ req }: { req: TransferRequest }) {
  const navigate = useNavigate();
  const ids = useId();
  const suggested = aiOutcome(req.match) === 'equivalent' ? req.match?.candidates[0]?.uw_course_id : undefined;
  const [action, setAction] = useState<Action | null>(null);
  const [course, setCourse] = useState(suggested ?? '');
  const [note, setNote] = useState('');
  const [saveRule, setSaveRule] = useState(true);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const name = outsideName(req.outside);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!action) return setError('Choose what to do with this request.');
    if (action === 'equivalent' && !course.trim()) return setError('Enter the UW course it counts as.');
    if (!note.trim()) return setError(`Fill in "${NOTE[action].label.replace(' (required)', '')}".`);
    setError(undefined);
    setSaving(true);
    try {
      if (action === 'forward') {
        await api.forwardRequest(req.id, note);
        navigate('/staff', { state: { done: `${name} was forwarded to the department.` } });
      } else if (action === 'ask_student') {
        await api.requestInfo(req.id, note);
        navigate('/staff', { state: { done: `${name} went back to the student for more information.` } });
      } else {
        await api.decideRequest(req.id, {
          outcome: action,
          uw_course_ids: action === 'equivalent' ? [course.trim()] : [],
          note: note.trim(),
          save_rule: saveRule && action !== 'not_approved',
        });
        navigate('/staff', { state: { done: `Decision saved for ${name}. The student can see it now.` } });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.');
      setSaving(false);
    }
  }

  const option = (a: Action) => (
    <OptionCard
      key={a}
      name={`${ids}-action`}
      value={a}
      checked={action === a}
      onChange={() => setAction(a)}
      Icon={ACTIONS[a].Icon}
      label={ACTIONS[a].label}
      help={ACTIONS[a].help}
      chosenClass={ACTIONS[a].chosen}
    />
  );

  const ruleTarget = action === 'equivalent' ? course.trim().toUpperCase() || 'the UW course' : 'COMP SCI elective credit';

  return (
    <Card>
      <CardHeader>
        <CardTitle>What to do with it</CardTitle>
        <CardDescription>The AI estimate and what you do here both go in the audit log.</CardDescription>
      </CardHeader>
      <CardContent>
        <form noValidate onSubmit={onSubmit} className="space-y-5">
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-fg-muted">Decide</legend>
            <div className="grid gap-2 sm:grid-cols-3">{DECIDE.map(option)}</div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-fg-muted">Or, not ready to decide</legend>
            <div className="grid gap-2 sm:grid-cols-2">{(['forward', 'ask_student'] as Action[]).map(option)}</div>
          </fieldset>

          {action === 'equivalent' && (
            <div className="max-w-sm">
              <Label htmlFor={`${ids}-course`}>UW course</Label>
              <Input
                id={`${ids}-course`}
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                list={`${ids}-courses`}
                placeholder="COMP SCI 300"
              />
              <datalist id={`${ids}-courses`}>
                {Object.values(req.uw_courses).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </datalist>
              {suggested && <Hint>The AI suggested {suggested}.</Hint>}
            </div>
          )}

          {action && (
            <div>
              <Label htmlFor={`${ids}-note`}>{NOTE[action].label}</Label>
              <Textarea
                id={`${ids}-note`}
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={NOTE[action].placeholder}
                className="resize-y"
              />
            </div>
          )}

          {(action === 'equivalent' || action === 'elective_credit') && (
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
              {saving ? 'Saving…' : action ? ACTIONS[action].submit : 'Save'}
            </Button>
            <ButtonLink to="/staff" variant="ghost" size="lg">
              Cancel
            </ButtonLink>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
