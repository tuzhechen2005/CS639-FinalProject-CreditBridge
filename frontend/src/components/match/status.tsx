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
  },
};

export const STATUSES: Record<Exclude<RequestStatus, 'decided'>, BadgeSpec> = {
  draft: { label: 'Not sent yet', tone: 'neutral', Icon: FilePen },
  needs_info: { label: 'Needs info from you', tone: 'warning', Icon: CircleAlert },
  ai_pending: { label: 'Saved · matching busy', tone: 'neutral', Icon: Clock },
  in_staff_review: { label: 'In staff review', tone: 'neutral', Icon: Hourglass },
  with_department: { label: 'With department', tone: 'neutral', Icon: Building2 },
};

// Dashed outline per tone, for AI estimates (a decision is the solid soft badge).
const aiBorder: Record<Tone, string> = {
  neutral: 'border-line-strong',
  accent: 'border-accent/60',
  success: 'border-success/60',
  warning: 'border-warning/60',
  danger: 'border-danger/60',
  info: 'border-info/60',
};

/**
 * What a course counts as. `ai` marks it as an AI estimate (dashed outline + sparkles), so a
 * suggestion never looks like a staff decision.
 */
export function OutcomeBadge({
  outcome,
  ai = false,
  className,
}: {
  outcome: Outcome;
  ai?: boolean;
  className?: string;
}) {
  const { label, tone, Icon } = OUTCOMES[outcome];
  return (
    <Badge tone={tone} className={cn(ai && ['border border-dashed', aiBorder[tone]], className)}>
      <Icon aria-hidden size={13} strokeWidth={2.5} />
      {label}
      {ai && (
        <span className="ml-0.5 inline-flex items-center gap-0.5 font-medium opacity-90">
          <Sparkles aria-hidden size={11} />
          AI estimate
        </span>
      )}
    </Badge>
  );
}

/** Where a request is. For a decided request, show its `OutcomeBadge` instead. */
export function StatusBadge({ status, className }: { status: Exclude<RequestStatus, 'decided'>; className?: string }) {
  const { label, tone, Icon } = STATUSES[status];
  return (
    <Badge tone={tone} className={className}>
      <Icon aria-hidden size={13} strokeWidth={2.5} />
      {label}
    </Badge>
  );
}
