import { ArrowLeft, CircleMinus, PencilLine, Send } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { api } from '../../api';
import { MatchCard } from '../../components/match/match-card';
import { OUTCOMES, OutcomeBadge } from '../../components/match/status';
import { aiOutcome, RequestOutcome, RequestPair, RequestProgress } from '../../components/request/request-summary';
import { Button, ButtonLink } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { DetailsDisclosure } from '../../components/ui/details';
import { Notice } from '../../components/ui/notice';
import { EmptyState, Loading, PageHeader } from '../../components/ui/page';
import { formatDate, outsideName } from '../../lib/format';
import { useAsync } from '../../lib/use-async';
import type { TransferRequest } from '../../types/request';

/** Screen 3: the preliminary AI match, then the request's progress and the staff decision. */
export function RequestPage() {
  const { id } = useParams();
  const { data: req, error, loading, setData } = useAsync(() => api.getRequest(Number(id)), id);

  if (loading && !req) return <Loading label="Loading your request…" />;
  if (error || !req) {
    return (
      <>
        <BackLink />
        <Notice>{error?.message ?? "We couldn't load this request."}</Notice>
      </>
    );
  }
  return <RequestView req={req} onChange={setData} />;
}

function BackLink() {
  return (
    <Link to="/student" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-fg-muted hover:text-fg">
      <ArrowLeft aria-hidden size={16} />
      My requests
    </Link>
  );
}

function RequestView({ req, onChange }: { req: TransferRequest; onChange: (r: TransferRequest) => void }) {
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string>();
  const [justSent, setJustSent] = useState(false);
  // Came straight from the submit form (it sets this state), not from the dashboard.
  const fresh = (useLocation().state as { fresh?: boolean } | null)?.fresh === true && req.status === 'draft';

  const canSend = req.status === 'draft' || req.status === 'needs_info';
  const needsMore = req.match?.recommendation === 'insufficient_info' && !req.match.needs_manual_review;
  const meta = [req.outside.school, `${req.outside.credits} cr`, req.outside.term].filter(Boolean).join(' · ');

  async function send() {
    setSending(true);
    setSendError(undefined);
    try {
      onChange(await api.sendForReview(req.id));
      setJustSent(true);
      // The confirmation is at the top of the page; the button was at the bottom.
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      setSendError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <BackLink />
      <PageHeader
        title={req.status === 'draft' ? `Preliminary matches for ${outsideName(req.outside)}` : outsideName(req.outside)}
        description={meta}
        actions={<RequestProgress req={req} />}
      />

      <div className="space-y-4">
        <StatusNotice req={req} justSent={justSent} fresh={fresh} />

        {req.decision && <DecisionCard req={req} />}

        {req.decision ? (
          req.match && (
            <Card>
              <CardContent className="pt-5">
                <DetailsDisclosure summary="What the AI suggested before staff decided">
                  <AiResults req={req} />
                </DetailsDisclosure>
              </CardContent>
            </Card>
          )
        ) : (
          <AiResults req={req} />
        )}

        {sendError && <Notice>{sendError}</Notice>}

        {canSend && (
          <div className="flex flex-wrap items-center gap-2 pt-2">
            {needsMore || req.status === 'needs_info' ? (
              <>
                <ButtonLink to={`/student/requests/${req.id}/edit`} size="lg">
                  <PencilLine aria-hidden size={18} />
                  Add to the syllabus
                </ButtonLink>
                <Button variant="outline" size="lg" onClick={send} disabled={sending}>
                  <Send aria-hidden size={18} />
                  {sending ? 'Sending…' : req.status === 'needs_info' ? 'Send again as it is' : 'Send anyway'}
                </Button>
              </>
            ) : (
              <>
                <Button size="lg" onClick={send} disabled={sending}>
                  <Send aria-hidden size={18} />
                  {sending ? 'Sending…' : 'Send for official review'}
                </Button>
                <ButtonLink to={`/student/requests/${req.id}/edit`} variant="outline" size="lg">
                  <PencilLine aria-hidden size={18} />
                  Edit syllabus
                </ButtonLink>
              </>
            )}
          </div>
        )}
        {canSend && (
          <p className="text-sm text-fg-muted">Sending lets a registrar staff member decide how this course transfers.</p>
        )}

        <Card>
          <CardContent className="pt-5">
            <DetailsDisclosure summary="Your syllabus">
              <pre className="max-h-[360px] overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-surface-2 p-3 font-mono text-[13px] leading-relaxed text-fg">
                {req.syllabus_text}
              </pre>
            </DetailsDisclosure>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

/** One line on where the request is and what happens next. */
function StatusNotice({ req, justSent, fresh }: { req: TransferRequest; justSent: boolean; fresh: boolean }) {
  switch (req.status) {
    case 'draft':
      return (
        <Notice tone="info">
          <strong>This is an AI estimate, not an official decision.</strong> A registrar staff member reviews every
          request.{fresh && ' Nothing is sent until you choose to send it.'}
        </Notice>
      );
    case 'ai_pending':
      return (
        <Notice tone="warning">
          <strong>Our matching service is busy.</strong> Your request was saved and staff can still review it. They
          compare your syllabus with UW courses by hand.
        </Notice>
      );
    case 'needs_info':
      return (
        <Notice tone="warning">
          <strong>Staff need more information.</strong> {req.info_request}
        </Notice>
      );
    case 'in_staff_review':
    case 'with_department':
      return (
        <Notice tone={justSent ? 'success' : 'info'}>
          <strong>{justSent ? 'Sent for official review.' : `Sent for official review on ${formatDate(req.submitted_at ?? req.updated_at)}.`}</strong>{' '}
          {req.status === 'with_department'
            ? 'Staff asked the Computer Sciences department to confirm. You will see the decision here.'
            : 'A registrar staff member will decide how it transfers. You will see the decision here.'}
        </Notice>
      );
    default:
      return null;
  }
}

/** The staff (or department) decision: solid, never dashed. */
function DecisionCard({ req }: { req: TransferRequest }) {
  const d = req.decision!;
  const firstCode = d.uw_course_ids[0];
  const help =
    d.outcome === 'equivalent' && firstCode
      ? `Transfers as ${d.uw_course_ids.join(' + ')} and can satisfy major requirements.`
      : OUTCOMES[d.outcome].help;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Decision</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col items-start gap-1">
          <RequestOutcome req={req} />
          {help && <p className="text-sm text-fg-muted">{help}</p>}
          <p className="text-xs text-fg-muted">
            Decided by {d.decided_by === 'staff' ? 'registrar staff' : 'the Computer Sciences department'} on{' '}
            {formatDate(d.decided_at)}
            {d.reused && ' · an earlier decision for this course was reused'}
          </p>
        </div>
        <RequestPair req={req} />
        {d.note && <blockquote className="border-l-4 border-line-strong pl-3 text-sm text-fg">{d.note}</blockquote>}
      </CardContent>
    </Card>
  );
}

/** The AI's preliminary match: always marked as an estimate. */
function AiResults({ req }: { req: TransferRequest }) {
  const m = req.match;
  if (!m) return null;

  if (m.needs_manual_review) {
    return (
      <Notice tone="info">
        <strong>We couldn't make a reliable estimate for this course.</strong> Staff will compare your syllabus with UW
        courses by hand.
      </Notice>
    );
  }

  if (m.recommendation === 'insufficient_info') {
    return (
      <Notice tone="warning">
        <strong>We need a bit more to compare this course:</strong>
        <ul className="mt-1 list-disc pl-5">
          {m.missing_information.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </Notice>
    );
  }

  if (m.recommendation === 'no_match' || m.candidates.length === 0) {
    return (
      <EmptyState icon={<CircleMinus size={20} />} title="No UW equivalent found">
        No UW course in this department matches this syllabus. You can still send it for review.
      </EmptyState>
    );
  }

  const outcome = aiOutcome(m)!;
  const top = m.candidates[0];
  const help =
    outcome === 'equivalent'
      ? `If staff agree, it transfers as ${top.uw_course_id} and can satisfy major requirements.`
      : `${OUTCOMES.elective_credit.help} The closest UW courses are below, but none is a full match.`;

  return (
    <section aria-labelledby="ai-heading" className="space-y-3">
      <div className="rounded-xl border border-dashed border-line-strong bg-surface p-4">
        <h2 id="ai-heading" className="text-sm font-bold text-fg-muted">
          AI estimate: likely counts as
        </h2>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <OutcomeBadge outcome={outcome} ai className="text-sm" />
        </div>
        <p className="mt-1.5 text-sm text-fg-muted">{help}</p>
      </div>
      {m.candidates.map((c, i) => (
        <MatchCard key={c.uw_course_id} candidate={c} courses={req.uw_courses} best={i === 0 && outcome === 'equivalent'} />
      ))}
    </section>
  );
}
