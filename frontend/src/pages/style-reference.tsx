import { Send } from 'lucide-react';
import { ConfidenceMeter } from '../components/match/confidence';
import { CourseCode, CoursePair } from '../components/match/course';
import { OUTCOMES, OutcomeBadge, STATUSES, StatusBadge } from '../components/match/status';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Hint, Input, Label, Textarea } from '../components/ui/input';
import { Notice } from '../components/ui/notice';
import { PageHeader } from '../components/ui/page';
import type { Outcome, RequestStatus } from '../types/match';

// A live sample of every style-guide piece, with fake data. Check it in both themes after
// changing a token or a component. Not linked from the header: open /styles.

export function StyleReference() {
  return (
    <>
      <PageHeader
        title="Style reference"
        description="Every component from docs/style-guide.md with fake data. Toggle the theme to check both."
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>What a course counts as</CardTitle>
            <CardDescription>Decision (solid) and AI estimate (dashed).</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {(Object.keys(OUTCOMES) as Outcome[]).map((o) => (
              <div key={o} className="flex flex-wrap items-center gap-2">
                <OutcomeBadge outcome={o} />
                <OutcomeBadge outcome={o} ai />
              </div>
            ))}
            <Hint>{OUTCOMES.elective_credit.help}</Hint>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Where a request is</CardTitle>
            <CardDescription>Grey is in progress; amber means the student must act.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {(Object.keys(STATUSES) as Exclude<RequestStatus, 'decided'>[]).map((s) => (
              <StatusBadge key={s} status={s} />
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Course pairs</CardTitle>
            <CardDescription>Outside course on the left, UW course on the right.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <CoursePair
              outside={{ code: 'CSC 211', title: 'Data Structures in Java', school: 'Lakeshore State University', credits: 4 }}
              uw={[{ code: 'COMP SCI 400', title: 'Programming III', credits: 3 }]}
            />
            <CoursePair
              outside={{ code: 'CS 150', title: 'Programming Fundamentals', school: 'Northfield College', credits: 6 }}
              uw={[
                { code: 'COMP SCI 200', title: 'Programming I' },
                { code: 'COMP SCI 300', title: 'Programming II' },
              ]}
            />
            <CoursePair outside={{ code: 'ART 105', title: 'Digital Photography', school: 'Riverbend CC' }} uw={[]} />
            <p className="text-sm text-fg-muted">
              Inline code: <CourseCode code="COMP SCI 540" />
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Confidence</CardTitle>
            <CardDescription>Always a word beside the bar.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <ConfidenceMeter value={0.86} />
            <ConfidenceMeter value={0.61} />
            <ConfidenceMeter value={0.34} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Notices</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Notice tone="info">
              <strong>This is an AI estimate, not an official decision.</strong> A registrar staff member reviews every
              request.
            </Notice>
            <Notice tone="warning">
              <strong>Our matching service is busy.</strong> Your request was saved and staff can still review it.
            </Notice>
            <Notice tone="danger">Possible prompt injection found in the syllabus. The AI output was not used.</Notice>
            <Notice tone="success">Decision saved. The student can see it now.</Notice>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Buttons and fields</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button>
                <Send size={16} aria-hidden />
                Send for official review
              </Button>
              <Button variant="success">Approve</Button>
              <Button variant="outline">Forward to department</Button>
              <Button variant="destructive">Reject</Button>
              <Button variant="ghost">Cancel</Button>
            </div>
            <div>
              <Label htmlFor="ref-code">Course code</Label>
              <Input id="ref-code" placeholder="CSC 211" />
            </div>
            <div>
              <Label htmlFor="ref-note">Note for the student (required)</Label>
              <Textarea id="ref-note" rows={3} placeholder="Why you decided this" />
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
