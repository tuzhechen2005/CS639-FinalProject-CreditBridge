import { ArrowLeft, Building2, CircleAlert } from 'lucide-react';
import { useId, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api';
import { StatusBadge } from '../../components/match/status';
import { CaseEvidence, caseMeta, DecisionSummary, OptionCard } from '../../components/request/case-review';
import { Button, ButtonLink } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Label, Textarea } from '../../components/ui/input';
import { Notice } from '../../components/ui/notice';
import { Loading, PageHeader } from '../../components/ui/page';
import { outsideName } from '../../lib/format';
import { useAsync } from '../../lib/use-async';
import type { TransferRequest } from '../../types/request';

/** What staff do with a request: route it. Only a department approver decides (docs/spec.md,
 * "Roles and access control"; the backend refuses a staff decision). */
type Action = 'forward' | 'ask_student';

const ACTIONS: Record<Action, { label: string; help: string; Icon: typeof Building2; chosen: string; submit: string }> = {
  forward: {
    label: 'Forward to department',
    help: 'Ask Computer Sciences to decide. They see your question and the AI estimate.',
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

const NOTE: Record<Action, { label: string; placeholder: string }> = {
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
  const [action, setAction] = useState<Action | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const name = outsideName(req.outside);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!action) return setError('Choose what to do with this request.');
    if (!note.trim()) return setError(`Fill in "${NOTE[action].label.replace(' (required)', '')}".`);
    setError(undefined);
    setSaving(true);
    try {
      if (action === 'forward') {
        await api.forwardRequest(req.id, note.trim());
        navigate('/staff', { state: { done: `${name} was forwarded to the department.` } });
      } else {
        await api.requestInfo(req.id, note.trim());
        navigate('/staff', { state: { done: `${name} went back to the student for more information.` } });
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

  return (
    <Card>
      <CardHeader>
        <CardTitle>What to do with it</CardTitle>
        <CardDescription>
          The CS department makes the decision. What you do here and the AI estimate both go in the audit log.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form noValidate onSubmit={onSubmit} className="space-y-5">
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-fg-muted">Route the request</legend>
            <div className="grid gap-2 sm:grid-cols-2">{(['forward', 'ask_student'] as Action[]).map(option)}</div>
          </fieldset>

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
