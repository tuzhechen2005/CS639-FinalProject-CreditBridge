# CreditBridge — Frontend Style Guide

How the CreditBridge frontend looks and reads. Every screen in `frontend/` follows this guide.
It combines four sources:

- **The theme from Isaiah's CS 639 P2 project, Buzzer Beater** (`buzzer-11`, `frontend/shared/theme/`): design
  tokens for light and dark, a Tailwind preset, base styles, the theme toggle, UI primitives and
  two checks (contrast, hard-coded colours). Credit it in `README.md` (requirements.md, T4).
- **Our mock-ups** ([docs/mockups/html/index.html](mockups/html/index.html)): the layout and
  content of each screen. They are a visual reference only; the app never imports them.
- **How existing transfer tools present courses**: Transferology (the tool UW–Madison uses),
  ASSIST (California), CollegeTransfer.Net and EdVisorly. See [What we take from other transfer
  tools](#what-we-take-from-other-transfer-tools).
- **How UW students already see courses**: [Madgrades](https://madgrades.com), a student-built
  UW–Madison grade site. It uses the same Badger Red (`#c5050c`). See
  [What we take from Madgrades](#what-we-take-from-madgrades).

Read [Principles](#principles) first. The rest is reference.

---

## Principles

1. **Say what a course counts as, in words.** Every course shows a badge that says whether it
   **counts toward the major** or is **elective credit**. Never make the student decode a number.
   (Our interviewee: "Some of my classes transferred as elective credits … I was very confused."
   Transferology marks elective credit only with an "X" before the course number.)
2. **Outside course on the left, UW course on the right.** Everywhere a pair appears: results,
   queue, review detail, department approvals, audit log.
3. **AI suggestions look different from human decisions.** A suggestion is labeled
   **AI estimate** and uses a dashed outline; a decision is solid. A person makes every official
   decision (rubric R22), and the screen must make that obvious.
4. **Colour is never the only signal.** Every status has a word, and usually an icon. Every
   confidence bar has a label.
5. **Colours come from tokens only.** No hex values, no `rgb()` literals, no Tailwind palette
   classes like `bg-red-600`. A check script fails the build if one appears.
6. **Calm, plain language.** Short sentences, no jargon. Errors say what happened and what to do
   next.

---

## Theme

### Tokens

Copied from Buzzer's `tokens.css`. Values are RGB triplets, so Tailwind opacity modifiers work
(`bg-accent/20`). The active theme is `data-theme="light" | "dark"` on `<html>`, set before first
paint from the stored choice, else the OS setting.

| Token (Tailwind name) | Light | Dark | Use for |
|---|---|---|---|
| `canvas` | 245 243 240 | 17 15 15 | Page background |
| `surface` | 255 255 255 | 28 25 25 | Cards, panels, the header |
| `surface-2` | 239 236 232 | 38 34 34 | Inputs, nested panels, table headers, the syllabus panel |
| `surface-3` | 226 222 217 | 52 47 47 | Meter tracks, neutral badges, chips |
| `line` | 219 214 208 | 58 52 52 | Dividers, card borders |
| `line-strong` | 138 130 123 | 125 116 114 | Input borders, outline buttons |
| `fg` / `fg-muted` / `fg-subtle` | 28 25 23 / 82 76 71 / 104 97 91 | 245 241 238 / 207 199 194 / 170 161 156 | Primary / secondary / tertiary text |
| `accent` (+ `-hover`, `-fg`, `-soft`, `-text`) | 197 5 12 (UW Badger Red) | 214 32 39 | Brand, primary buttons, the header stripe |
| `success` (+ `-fg`, `-soft`, `-text`) | 21 128 61 | 52 190 110 | Counts toward major, approve, high confidence |
| `warning` (+ …) | 180 83 9 | 240 170 50 | Needs info from the student, medium confidence |
| `danger` (+ …) | 185 28 28 | 239 92 88 | Not approved, guardrail flags, low confidence |
| `info` (+ …) | 3 105 147 | 76 182 228 | Elective credit, the "not official" notice, links |
| `focus` | 3 105 147 | 118 202 240 | Keyboard focus ring |

Rules carried over from Buzzer:

- **Pair a fill with its own `-fg`.** On dark, status fills are bright and take dark text.
- **Coloured text uses `-text`** (`text-success-text`), and only on `canvas`, `surface*` or its
  own `-soft` tint.
- **Don't fade text with `opacity-*`** to show "inactive"; use `text-fg-muted`.
- **To add a colour, add a token**: a value in both theme blocks, a name in the Tailwind preset,
  and a pair in `check-contrast.mjs`.

**Left out from Buzzer** (game-only): the answer-option colours, QR colours, Pin It overlays and
the `.stage-backdrop` projector background.

**Mock-up colours replaced.** The mock-up used a darker maroon (`#9b0000`) and fixed light-only
hex colours. The app uses the token values above, which pass WCAG AA contrast in both themes.

### Typography

Red Hat fonts, from Buzzer (`@fontsource-variable/red-hat-*`).

| Element | Style |
|---|---|
| Page title (`h1`) | `font-display text-2xl font-extrabold text-fg` |
| Section title (`h2`) | `font-display text-lg font-bold text-fg` |
| Body | `text-sm text-fg` (forms and tables), `text-base` for longer reading |
| Secondary text | `text-sm text-fg-muted` |
| Table header | `text-xs font-semibold uppercase tracking-wide text-fg-muted` |
| **UW course code** | A grey chip in the normal font: `rounded-md bg-surface-3 px-1.5 py-0.5 text-xs font-bold text-fg-muted` (`CourseCode`). UW subject codes contain spaces (`E C E 539`, `L I S 102`), which monospace spreads apart. Cross-listed courses show one chip per code |
| **Outside course code** | `font-mono font-semibold`, exactly as the student typed it (`OutsideCode`). Exact characters matter: an equivalency for MTH 101 does not apply to MATH 101 |
| **UW course title** | `font-semibold text-fg`, above its code chip(s), as on Madgrades |
| Syllabus text | `font-mono text-[13px]`, `whitespace-pre-wrap` |
| Big numbers (stat tiles) | `font-display text-3xl font-bold` |

### Light and dark

- A **theme toggle** in the header, on every screen (Buzzer's `ThemeToggle`).
- Storage key `creditbridge-theme`. The inline script in `index.html` and `src/lib/theme.ts` must
  use the same key.
- Until the user chooses, the theme follows the OS, and changes live.

---

## Layout

### App shell

```
┌──────────────────────────────────────────────────────────────────────┐  ← 4px accent stripe
│ [■] CreditBridge   My requests   Submit        Signed in as Student ◐ │  ← header on surface
│                                  ‾‾‾‾‾‾  ← red underline on the active link
├──────────────────────────────────────────────────────────────────────┤
│                                                                      │
│   Page title                                         [Primary action]│
│   One line of description in fg-muted                                │
│                                                                      │
│   ┌ Card ──────────────────────┐  ┌ Card ──────────────────────┐     │
│   │                            │  │                            │     │
│   └────────────────────────────┘  └────────────────────────────┘     │
│                                                                      │
├──────────────────────────────────────────────────────────────────────┤
│ CreditBridge  A student project for CS 639. Not affiliated with      │  ← footer
│ UW–Madison.  Every result is an estimate until staff decide.         │
└──────────────────────────────────────────────────────────────────────┘
```

- **Header:** `bg-surface`, bottom `border-line`, a 4px `bg-accent` stripe on top. Left: brand
  mark and wordmark. Middle: links for the signed-in role only; the **active link has a 2px
  `border-accent` underline** (as on Madgrades), others are `text-fg-muted`. Right: a role pill
  ("Signed in as Staff") and the theme toggle. (See [Open decisions](#open-decisions).)
- **Footer:** on every screen, `bg-surface` with a top `border-line`, `text-xs text-fg-muted`.
  It says the app is a student project, not affiliated with UW–Madison. We use Badger Red and UW
  course data, so the app must never look like an official UW tool.
- **Content:** centered, `max-w-6xl`, `px-4` side gutters, `py-6`.
- **Page header:** Buzzer's `PageHeader`: title and description on the left, actions on the
  right. Wraps on narrow screens.
- **Grids:** 2 columns from `md` (768px), 3 from `lg`. One column below `md`.
- **Tables** sit in a horizontally scrolling wrapper on phones; the page itself never scrolls
  sideways.

### Spacing and shape

- Cards: `rounded-xl border border-line bg-surface shadow-card`, padding `p-5` or `p-6`.
- Inputs and buttons: `rounded-lg`. Badges: `rounded-md`.
- Space between stacked cards: `gap-4` or `space-y-4`.

---

## Status vocabulary

The team still has to fix the request statuses in the data model (`docs/spec.md`). Until then,
use these labels. **Colour means outcome; grey means "in progress"; amber means "the student must
act."**

### What a course counts as (the outcome)

The answer to the interviewee's question. Shown on results, the dashboard and decisions.

| Value | Badge text | Tone | Icon (lucide) | Helper text, where there's room |
|---|---|---|---|---|
| `equivalent` | **Counts toward major** | `success` | `CircleCheck` | "Transfers as COMP SCI 400 and can satisfy major requirements." |
| `elective_credit` | **Elective credit** | `info` | `BookOpen` | "Adds credits toward your degree but does not satisfy major requirements." |
| `no_match` | **No UW equivalent** | neutral | `CircleMinus` | "No UW course in this department matches. Staff can still review it." |
| Rejected by staff | **Not approved** | `danger` | `CircleX` | Show the reviewer's note. |

The elective helper text follows the UW Registrar's wording that elective credits "do not
satisfy major requirements."

### Where a request is (the progress)

| Status | Badge text | Tone | Icon |
|---|---|---|---|
| Not sent yet (`draft`) | **Not sent yet** | neutral | `FilePen` |
| Needs info | **Needs info from you** | `warning` | `CircleAlert` |
| AI pending | **Saved · matching busy** | neutral | `Clock` |
| In staff review | **In staff review** | neutral | `Hourglass` |
| With department | **With department** | neutral | `Building2` |
| Decided | The outcome badge above | | |
| Reused past decision | Outcome badge + **Past decision reused** in `text-fg-muted` | | `History` |

### AI suggestion vs. human decision

| | Looks like |
|---|---|
| **AI estimate** | One badge: same tone and text as the outcome, but a dashed border and the `Sparkles` icon in place of the outcome icon. Screen readers hear "AI estimate". Never filled |
| **Decision** | Solid border and the outcome icon. Who decided and when is on the request page, not in lists |

**Badge shape.** Badges are square-cornered (`rounded-sm`), 13px semibold in normal case, with a
1px border in the tone colour on the `-soft` tint, so they read like a stamp, not a soft pill.
Nothing in a list is smaller than 13px. Two states are
**filled** with the tone colour, because something is wrong or the student must act now:
**Needs info from you** (warning) and **Not approved** (danger). On the dashboard a row that needs
info also gets a warning-soft background, a 4px warning edge and a filled "Add info" button, and
the "Waiting for you" tile turns amber while its count is above zero. Clickable tiles darken on hover.

Staff screens always show both side by side, so a reviewer sees where they agree or differ. The
audit log has an **Agree?** column with Yes/No in words.

### Confidence

From the bands in `backend/app/matching/prompt.py`. Suggestions below 0.3 are never shown.

| Band | Range | Label | Bar fill |
|---|---|---|---|
| High | 0.8 – 1.0 | **High · 0.86** | `bg-success` |
| Medium | 0.5 – 0.8 | **Medium · 0.61** | `bg-warning` |
| Low | 0.3 – 0.5 | **Low · 0.34** | `bg-danger` |

The bar is `h-2 rounded-full bg-surface-3` with the fill inside, plus the text label beside it,
always. Confidence sorts the staff queue; it never approves anything, and no screen may suggest
that it does.

---

## Components

### From Buzzer (copy, then rename the brand)

| Component | File in Buzzer | Use in CreditBridge |
|---|---|---|
| `Button` | `components/ui/button.tsx` | Variants: `default` (primary action), `outline`, `ghost`, `soft`, `destructive`. **Add `success`** for Approve |
| `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent` | `components/ui/card.tsx` | Every panel |
| `Badge` | `components/ui/badge.tsx` | Base for the status badges |
| `Notice` | `components/ui/notice.tsx` | "Not official", "matching busy", errors, confirmations |
| `Input`, `Textarea`, `Select`, `Label`, `Hint`, `Checkbox` | `components/ui/input.tsx` | The submit form, review notes, filters |
| `PageHeader`, `EmptyState`, `Loading` | `components/ui/page.tsx` | Every page |
| `ThemeToggle` | `components/ui/theme-toggle.tsx` | Header |
| `cn()` | `lib/utils.ts` | Class merging |
| `useTheme` | `lib/theme.ts` | Change the storage key |

Replace Buzzer's `Brand` (a game-show buzzer) with a CreditBridge mark: a simple bridge arch on a
Badger-red tile, plus the wordmark "Credit**Bridge**" with "Bridge" in `text-accent-text`. Use an
original shape, not the UW crest or Bucky.

### New for CreditBridge

| Component | What it shows | Notes |
|---|---|---|
| `OutcomeBadge` | What a course counts as | From the table above. `ai` gives the dashed AI-estimate style with the sparkles icon |
| `StatusBadge` | Where a request is | From the table above |
| `CourseCode` | `COMP SCI 400` as a grey chip | Normal font, `whitespace-nowrap`. `CourseCodes` shows all codes of a cross-listed course |
| `OutsideCode` | `CSC 211` as typed | Monospace |
| `CoursePair` | `CSC 211 · Data Structures in Java` → **Programming III** `COMP SCI 400` | Outside left (code first, as the student knows it); UW right (title first, code chips under it, cross-listings included); `ArrowRight` between; stacks with a down arrow on phones. Allows two UW courses joined by "+" with "All listed courses required" |
| `IconTile` | An icon on a rounded tile | `accent` (red on `accent-soft`, as on Madgrades) or `neutral`. Used by `EmptyState`, and for stat tiles |
| `ConfidenceMeter` | Bar plus "High · 0.86" | From the bands above |
| `MatchCard` | One AI suggestion | Course pair, outcome badge (AI style), confidence, matched outcomes, missing outcomes, rationale. The top suggestion gets `border-success` and a "Best match" badge |
| `OutcomeList` | Matched (`CircleCheck`, success) and missing (`CircleMinus`, fg-muted) outcomes | Matched items show the syllabus quote ↔ the UW outcome |
| `SyllabusPanel` | The outside syllabus | `bg-surface-2`, monospace, scrolls past ~360px. Matched quotes in `<mark>` with `bg-success-soft`; flagged injection text in `bg-danger-soft` |
| `CheckList` | Guardrail results for staff | "All cited outcomes found in the syllabus ✓", "Suggested course exists in the catalog ✓", or the `review_reasons` |
| `StatTile` | A count with a label | Dashboard and queue headers |
| `DataTable` | Queue, department approvals, audit log | Header row on `surface-2`, rows divided by `line`, whole row clickable with a visible "Review" button for keyboard users |
| `DetailsDisclosure` | Credits, level, prerequisites, rationale | Opens on click (`<details>`), never only on hover |

---

## Screens

The layout of each screen follows its mock-up; this table names the pieces.

| Screen | Main pieces |
|---|---|
| Sign-in | Centered card, brand, role picker for the demo accounts |
| Student dashboard | `PageHeader` + "Submit a course"; 2 `StatTile`s (In review, Waiting for you) that link to the list filtered to that group (`?show=review`, `?show=waiting`); clicking the active tile again shows everything; a list with one row per request: the course pair as two lines, your course (code + title) and under it `↳` the UW course (code + title, cut off with … when long), so the transfer reads top to bottom; what it counts as (decision or AI estimate, one badge), `StatusBadge`. Each request is its own card, 10px apart, and the whole card is the link: it darkens on hover, and shows a `ChevronRight`, or an "Add info" / "Finish" pill when the student must act. No school, credits, dates or captions in the list: those are on the request page. On phones the labels go on a third line, with the button on the right |
| Submit course | One `Card` form: school, code, credits, title, term, department, syllabus `Textarea`. Primary button "Get a preliminary match". While matching: `Loading` with "Comparing with UW courses… about 30 seconds" |
| AI match results (the request page, `/student/requests/:id`) | Info `Notice` (not official) at the top; a dashed "AI estimate" box with the AI `OutcomeBadge` and one sentence on what it would mean; up to 3 `MatchCard`s; for `no_match` an `EmptyState`; for `insufficient_info` a warning `Notice` listing what to add; primary button "Send for official review". Once sent, the same page shows the progress, and then the staff decision (solid) above the AI suggestion (folded away) |
| Staff review queue (`/staff`) | Three `StatTile`s that filter the list (Waiting, Flagged in red when above 0, No AI suggestion); a Sort `Select` (oldest, lowest or highest confidence); rows like the student dashboard: the course with `↳` the AI suggestion (or "Flagged: AI output not used" in red, or "No AI suggestion"), the AI estimate, `ConfidenceMeter`, waiting time, "Review". Flagged rows get a danger-soft tint and a red edge |
| Staff review (`/staff/requests/:id`) | `CaseEvidence` (syllabus beside the AI estimate; a failed check shows its reasons instead of suggestions); then "What to do with it": **Decide** (Counts toward major · Elective credit · Not approved) or **Not ready to decide** (Forward to department · Ask the student for more) as `OptionCard`s. The text box label follows the choice: note for the student, question for the department, or what the student should add |
| Department approvals (`/department`) | Same row style as the student dashboard: the course with `↳` the AI's suggestion under it and the staff question on a third line; the AI estimate badge; how long it has waited; a red "Decide" button. `EmptyState` when nothing is waiting. After a decision, a success `Notice` at the top |
| Department decision (`/department/requests/:id`) | Staff's question in an info `Notice`; `SyllabusPanel` (matched quotes green, injection-like text red) beside the AI estimate and `MatchCard`s (reviewer wording); then the form: three outcome options as radio cards tinted in the outcome's colour when chosen, the UW course (for "counts toward major"), the required note, and "Save for future students" (5 years) |
| Catalog and audit (`/admin`) | Four cards: UW catalog (table, Re-index), Guardrail flags (red-bordered items with the reasons and the syllabus folded away), Saved decisions (table, two-step Remove), Audit log (table with a filter; the AI's suggestion and the decision only on decision rows, "Yes" / "No · override" in words). In tight table cells, "counts toward major" with a course shows just the course in the badge (`✓ COMP SCI 577`) |

---

## Wording

Use these exact strings, so the whole app speaks with one voice.

| Where | Text |
|---|---|
| Results, top | **This is an AI estimate, not an official decision.** A registrar staff member reviews every request. |
| Model busy (`ai_pending`) | **Our matching service is busy.** Your request was saved and staff can still review it. |
| Elective credit, helper | Adds credits toward your degree but does not satisfy major requirements. |
| No match | No UW course in this department matches this syllabus. You can still send it for review. |
| Needs info | We need a bit more to compare this course: *(list from `missing_information`)* |
| Review note label | Note for the student (required) |
| Footer | **CreditBridge** A student project for CS 639. Not affiliated with UW–Madison. Every result is an estimate until staff decide. |

Formats:

- **UW–Madison** with an en dash.
- UW course codes as the Guide writes them, spaces included: `COMP SCI 400`, `E C E 539`. Outside
  codes as the student typed them.
- UW grades use UW's scale: A, AB, B, BC, C, D, F. Use it if a screen ever shows a grade
  requirement ("with a grade of C or better").
- Course pair: `CSC 211 · Data Structures in Java`. Credits as `4 cr`.
- Dates: `Nov 17` in tables, `Nov 17, 2026 · 14:02` in the audit log.
- Fake student IDs as `S-20931`. No real names or data anywhere (requirements.md).

---

## Accessibility

- **Contrast:** every text pair passes 4.5:1 and every UI pair 3:1, in both themes. Run
  `npm run check:theme` after changing a token.
- **Focus:** the global blue `:focus-visible` ring from Buzzer's `base.css` stays on everything.
  Never remove it.
- **Keyboard:** every action is a real `<button>` or `<a>`. A list row is either a link itself
  (the student's request cards) or has a visible button (the staff and department queues), never
  only a click handler on a `<div>`.
- **No hover-only content.** Details open on click or focus.
- **Status messages:** errors use `role="alert"`, other notices `role="status"` (Buzzer's
  `Notice` does this).
- **Motion:** `prefers-reduced-motion` turns animations off (in `base.css`).
- **Labels:** every input has a `<label>`; icon-only buttons have an `aria-label`.

---

## What we take from other transfer tools

| Tool | What it does | What we do |
|---|---|---|
| Transferology | Results in three states: Match, Maybe, Miss | Our outcome badges, but named for what the student cares about: counts toward major / elective / no equivalent |
| Transferology | Elective credit shown only as an "X" before the course number | **Avoid.** Always the word "Elective credit" and the helper text |
| Transferology | Each row pairs your course with the equivalent course | `CoursePair`, outside left, UW right |
| Transferology | Breadth, level and gen-ed details appear on hover | **Avoid hover-only.** `DetailsDisclosure` on click |
| Transferology | Combined equivalencies: all listed courses required | `CoursePair` supports "+" with "both required" |
| Transferology, EdVisorly | Every result says it is not an official evaluation | The info `Notice` at the top of results |
| Transferology | Print and export buttons | Later: export decisions as CSV (a "nice to have" in the proposal) |
| ASSIST | Two columns: requirement on the left, satisfying courses on the right; instructions at the top | Same two-column reading order; a one-line explanation at the top of each screen |
| CollegeTransfer.Net | Search by "transfer from" school, subject and course prefix | The submit form starts with the school, then the course code |
| EdVisorly | AI suggests equivalents; new cases go to a faculty reviewer | Our core flow, with the AI vs. human distinction made visible |

We do **not** copy any tool's look, logo or colours.

### What we take from Madgrades

Madgrades shows how UW students already see UW courses. We borrow its UW-specific patterns, not
its look (it uses Lato and a dark header; we keep Red Hat and our own header).

| Madgrades | What we do |
|---|---|
| Badger Red `#c5050c` as the only accent | Same value in our `accent` token (`197 5 12`), so CreditBridge feels at home next to other UW student tools |
| Course codes as small grey chips under a large course title | `CourseCode` chips; UW titles first in `CoursePair` |
| Cross-listed courses as several chips (`COMP SCI 539` `E C E 539` `M E 539`) | `CourseCodes`, and `crossListed` on UW courses |
| UW subject codes with spaces (`E C E`, `L I S`, `M E`) | Normal font for UW codes, not monospace |
| Red underline under the active header tab | Same on our header links |
| Red icons on pale red rounded tiles | `IconTile` |
| Footer: "Madgrades is unaffiliated with UW Madison." | Our footer: "Not affiliated with UW–Madison." |
| UW grade scale with AB and BC | Used if a screen shows grades |

---

## Enforcement

- `npm run check:theme` runs both checks from Buzzer: `check-contrast.mjs` (WCAG AA in both
  themes) and `check-tokens.mjs` (no hard-coded colours in `frontend/src`).
- CI runs `npx tsc --noEmit` on `frontend/` (`.gitlab-ci.yml`). Adding `check:theme` as a lint job
  is planned.

---

## Open decisions

| Decision | Options | Current choice |
|---|---|---|
| Header style | Mock-up's solid red bar, or Buzzer's neutral header | Neutral header with a 4px red stripe. It keeps the red identity of the mock-up and works in dark mode. Change it here if the team prefers the solid bar |
| Request statuses | Defined in the data model | Provisional labels above; update once `docs/spec.md` fixes them |
| Demo banner | A "Demo · fake data" strip like the mock-up's | Not yet decided. Useful at the expo |
