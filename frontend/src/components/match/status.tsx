import {
  BookOpen,
  Building2,
  CircleAlert,
  CircleCheck,
  CircleMinus,
  CircleX,
  Clock,
  FilePen,
  Hourglass,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import type { Outcome, RequestStatus } from '../../types/match';
import { cn } from '../../lib/utils';
import { Badge, type Tone } from '../ui/badge';

// The status vocabulary from docs/style-guide.md. Colour means outcome; grey means "in
// progress"; amber means "the student must act". Every badge has a word and an icon, so colour
// is never the only signal.

interface BadgeSpec {
  label: string;
  tone: Tone;
  Icon: LucideIcon;
  /** One line under the badge, where there's room. */
  help?: string;
  /** Filled badge: something is wrong or the student must act now. */
  solid?: boolean;
}

export const OUTCOMES: Record<Outcome, BadgeSpec> = {
  equivalent: {
    label: 'Counts toward major',
    tone: 'success',
    Icon: CircleCheck,
    help: 'Transfers as this UW course and can satisfy major requirements.',
  },
  elective_credit: {
    label: 'Elective credit',
    tone: 'info',
    Icon: BookOpen,
    help: 'Adds credits toward your degree but does not satisfy major requirements.',
  },
  no_match: {
    label: 'No UW equivalent',
    tone: 'neutral',
    Icon: CircleMinus,
    help: 'No UW course in this department matches. Staff can still review it.',
  },
  not_approved: {
    label: 'Not approved',
    tone: 'danger',
    Icon: CircleX,
    solid: true,
  },
};

export const STATUSES: Record<Exclude<RequestStatus, 'decided'>, BadgeSpec> = {
  draft: { label: 'Not sent yet', tone: 'neutral', Icon: FilePen },
  needs_info: { label: 'Needs info from you', tone: 'warning', Icon: CircleAlert, solid: true },
  ai_pending: { label: 'Saved · matching busy', tone: 'neutral', Icon: Clock },
  in_staff_review: { label: 'In staff review', tone: 'neutral', Icon: Hourglass },
  with_department: { label: 'With department', tone: 'neutral', Icon: Building2 },
};

/**
 * What a course counts as. `ai` marks it as an AI estimate: the sparkles icon replaces the
 * outcome icon and the border is dashed, so a suggestion never looks like a staff decision.
 * Screen readers hear "AI estimate" too.
 */
export function OutcomeBadge({ outcome, ai = false, className }: { outcome: Outcome; ai?: boolean; className?: string }) {
  const { label, tone, Icon, solid } = OUTCOMES[outcome];
  const Shown = ai ? Sparkles : Icon;
  // An estimate is never filled, even for "not approved": only a person's decision is.
  return (
    <Badge
      tone={tone}
      solid={solid && !ai}
      title={ai ? 'AI estimate, not an official decision' : undefined}
      className={cn(ai && 'border-dashed', className)}
    >
      <Shown aria-hidden size={14} strokeWidth={2.25} />
      {ai && <span className="sr-only">AI estimate: </span>}
      {label}
    </Badge>
  );
}

/** Where a request is. For a decided request, show its `OutcomeBadge` instead. */
export function StatusBadge({ status, className }: { status: Exclude<RequestStatus, 'decided'>; className?: string }) {
  const { label, tone, Icon, solid } = STATUSES[status];
  return (
    <Badge tone={tone} solid={solid} className={className}>
      <Icon aria-hidden size={14} strokeWidth={2.25} />
      {label}
    </Badge>
  );
}
