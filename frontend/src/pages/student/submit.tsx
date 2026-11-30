import { ArrowLeft, Search } from 'lucide-react';
import { useId, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api';
import { Button, ButtonLink } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Hint, Input, Label, Select, Textarea } from '../../components/ui/input';
import { Notice } from '../../components/ui/notice';
import { Loading, PageHeader } from '../../components/ui/page';
import { outsideName } from '../../lib/format';
import { useAsync } from '../../lib/use-async';
import { cn } from '../../lib/utils';
import type { RequestInput, TransferRequest } from '../../types/request';

// Limits from backend/app/matching/service.py (validate_input).
const MIN_SYLLABUS = 20;
const MAX_SYLLABUS = 50_000;

/** Schools other students already sent courses from (fake names, as in the mock-up). */
const KNOWN_SCHOOLS = ['Lakeshore State University', 'Northfield College', 'Pinecrest University', 'Riverbend Community College'];

interface Form {
  school: string;
  code: string;
  title: string;
  credits: string;
  term: string;
  department: string;
  syllabus: string;
}

const EMPTY: Form = { school: '', code: '', title: '', credits: '', term: '', department: 'COMP SCI', syllabus: '' };

function fromRequest(r: TransferRequest): Form {
  return {
    school: r.outside.school,
    code: r.outside.code,
    title: r.outside.title,
    credits: String(r.outside.credits),
    term: r.outside.term,
    department: r.department,
    syllabus: r.syllabus_text,
  };
}

function validate(f: Form): Partial<Record<keyof Form, string>> {
  const errors: Partial<Record<keyof Form, string>> = {};
  if (!f.school.trim()) errors.school = 'Enter the school where you took the course.';
  if (!f.code.trim()) errors.code = 'Enter the course code, e.g. CSC 211.';
  if (!f.title.trim()) errors.title = 'Enter the course title.';
  const credits = Number(f.credits);
  if (!f.credits.trim() || !Number.isFinite(credits) || credits <= 0 || credits > 12) {
    errors.credits = 'Enter 0.5 to 12.';
  }
  const len = f.syllabus.trim().length;
  if (len < MIN_SYLLABUS) errors.syllabus = 'Paste the syllabus, or at least the course description and outcomes.';
  else if (len > MAX_SYLLABUS) errors.syllabus = `The syllabus is too long. Keep it under ${MAX_SYLLABUS.toLocaleString()} characters.`;
  return errors;
}

function toInput(f: Form): RequestInput {
  return {
    outside: {
      school: f.school.trim(),
      code: f.code.trim(),
      title: f.title.trim(),
      credits: Number(f.credits),
      term: f.term.trim(),
    },
    department: f.department,
    syllabus_text: f.syllabus.trim(),
  };
}

/** Screen 2: submit a course, or (at /student/requests/:id/edit) change one and match again. */
export function SubmitCourse() {
  const { id } = useParams();
  const editing = id !== undefined;
  const existing = useAsync(() => (editing ? api.getRequest(Number(id)) : Promise.resolve(null)), id);

  if (editing && existing.loading) return <Loading label="Loading your request…" />;
  if (editing && existing.error) return <Notice>{existing.error.message}</Notice>;

  // Remount when the loaded request arrives, so the form starts from it.
  return <SubmitForm key={existing.data?.id ?? 'new'} existing={existing.data ?? null} />;
}

function SubmitForm({ existing }: { existing: TransferRequest | null }) {
  const navigate = useNavigate();
  const [form, setForm] = useState<Form>(existing ? fromRequest(existing) : EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [serverError, setServerError] = useState<string>();
  const [matching, setMatching] = useState(false);
  const ids = useId();
  const fieldId = (name: keyof Form) => `${ids}-${name}`;

  const set = (name: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm((f) => ({ ...f, [name]: e.target.value }));
    if (errors[name]) setErrors((errs) => ({ ...errs, [name]: undefined }));
  };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validate(form);
    setErrors(errs);
    setServerError(undefined);
    const firstError = (Object.keys(errs) as (keyof Form)[])[0];
    if (firstError) {
      document.getElementById(fieldId(firstError))?.focus();
      return;
    }
    setMatching(true);
    try {
      const input = toInput(form);
      const saved = existing ? await api.updateRequest(existing.id, input) : await api.createRequest(input);
      navigate(`/student/requests/${saved.id}`, { state: { fresh: true } });
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Something went wrong. Try again.');
      setMatching(false);
    }
  }

  const back = existing ? `/student/requests/${existing.id}` : '/student';

  if (matching) {
    return (
      <Card className="mx-auto mt-10 max-w-lg">
        <CardContent className="pt-6">
          <Loading label="Comparing with UW courses… about 30 seconds" />
          <p className="text-center text-sm text-fg-muted">
            If our matching service is busy, your request is still saved and staff can review it.
          </p>
        </CardContent>
      </Card>
    );
  }

  const field = (name: keyof Form) => ({
    id: fieldId(name),
    value: form[name],
    onChange: set(name),
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${fieldId(name)}-error` : undefined,
    className: cn(errors[name] && 'border-danger'),
  });

  const error = (name: keyof Form) =>
    errors[name] && (
      <p id={`${fieldId(name)}-error`} className="mt-1.5 text-xs font-semibold text-danger-text">
        {errors[name]}
      </p>
    );

  return (
    <>
      <Link to={back} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-fg-muted hover:text-fg">
        <ArrowLeft aria-hidden size={16} />
        {existing ? 'Back to the request' : 'My requests'}
      </Link>
      <PageHeader
        title={existing ? `Edit ${outsideName(existing.outside)}` : 'Submit a course'}
        description={
          existing
            ? 'Change the details or add to the syllabus. We compare it with UW courses again.'
            : 'Tell us about a course you took at another school. You get a preliminary match in about a minute.'
        }
      />

      {existing?.info_request && (
        <Notice tone="warning" className="mb-4">
          <strong>Staff asked:</strong> {existing.info_request}
        </Notice>
      )}
      {serverError && <Notice className="mb-4">{serverError}</Notice>}

      <form noValidate onSubmit={onSubmit}>
        <div className="grid gap-4 lg:grid-cols-[2fr_3fr]">
          <Card>
            <CardHeader>
              <CardTitle>Course details</CardTitle>
              <CardDescription>As they appear on your transcript.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor={fieldId('school')}>School</Label>
                <Input {...field('school')} list={`${ids}-schools`} autoComplete="off" placeholder="Start typing the school name" />
                <datalist id={`${ids}-schools`}>
                  {KNOWN_SCHOOLS.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
                {error('school')}
              </div>
              <div className="grid grid-cols-[1fr_7rem] gap-3">
                <div>
                  <Label htmlFor={fieldId('code')}>Course code</Label>
                  <Input {...field('code')} placeholder="CSC 211" className={cn('font-mono', errors.code && 'border-danger')} />
                  {error('code')}
                </div>
                <div>
                  <Label htmlFor={fieldId('credits')}>Credits</Label>
                  <Input {...field('credits')} inputMode="decimal" placeholder="3" />
                  {error('credits')}
                </div>
              </div>
              <div>
                <Label htmlFor={fieldId('title')}>Course title</Label>
                <Input {...field('title')} placeholder="Data Structures in Java" />
                {error('title')}
              </div>
              <div>
                <Label htmlFor={fieldId('term')}>Term taken (optional)</Label>
                <Input {...field('term')} placeholder="Spring 2026" />
              </div>
              <div>
                <Label htmlFor={fieldId('department')}>UW department to compare with</Label>
                <Select id={fieldId('department')} value={form.department} onChange={set('department')}>
                  <option value="COMP SCI">Computer Sciences (COMP SCI)</option>
                  <option value="MATH" disabled>
                    Mathematics (coming soon)
                  </option>
                </Select>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Syllabus</CardTitle>
              <CardDescription>Learning outcomes and weekly topics give the best match.</CardDescription>
            </CardHeader>
            <CardContent>
              <Label htmlFor={fieldId('syllabus')}>Paste the syllabus text</Label>
              <Textarea
                {...field('syllabus')}
                rows={16}
                className={cn('resize-y font-mono text-[13px] leading-relaxed', errors.syllabus && 'border-danger')}
                placeholder={'Course outcomes. Students will be able to:\n1. …\n\nWeekly topics: …'}
              />
              {error('syllabus')}
              <Hint className="flex flex-wrap justify-between gap-2">
                <span>Don't include your grades or personal information.</span>
                <span>
                  {form.syllabus.trim().length.toLocaleString()} / {MAX_SYLLABUS.toLocaleString()} characters
                </span>
              </Hint>
            </CardContent>
          </Card>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          <Button type="submit" size="lg">
            <Search aria-hidden size={18} />
            {existing ? 'Match again' : 'Get a preliminary match'}
          </Button>
          <ButtonLink to={back} variant="ghost" size="lg">
            Cancel
          </ButtonLink>
        </div>
      </form>
    </>
  );
}
