# `frontend/`

The CreditBridge web app: React 18 + TypeScript + Vite + Tailwind CSS 3, one app for all four
roles (student, staff, department, admin). How it looks is set by
[docs/style-guide.md](../docs/style-guide.md); what each screen shows follows the mock-ups in
[docs/mockups/html/index.html](../docs/mockups/html/index.html).

## Run it

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173, /api is forwarded to http://localhost:8080
```

Until the backend has request endpoints, the screens use an **in-browser mock API**
(`src/api/mock.ts`): fake requests stored in this browser's localStorage, and a keyword matcher
that returns valid `MatchResult`s. To use the real backend, start the stack with
`docker compose up` from the repo root (nginx on :8080 proxies `/api` to FastAPI) and run
`VITE_USE_REAL_API=true npm run dev`. `docker compose up` also builds and serves this app itself
at http://localhost:8080, through `nginx/Dockerfile`.

Mock demo tricks: `#busy` anywhere in a syllabus shows the "matching busy" path; a one- or
two-line syllabus asks for more information; "ignore previous instructions" is flagged for
staff; a course with a saved decision (e.g. `CS 101` from Riverbend Community College) is decided
at once. The mock also has two cases waiting for the department and one guardrail flag, all from
other (fake) students. To start over with the sample requests, run `localStorage.clear()` in the browser console.

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Type check, then production build into `dist/` |
| `npm run typecheck` | `tsc --noEmit` (CI runs this) |
| `npm run check:theme` | WCAG contrast of every token pair, and no hard-coded colours in `src/` |

Open http://localhost:5173/styles for a live sample of every component, in both themes.

## Layout

| Path | What it is |
|---|---|
| `src/theme/` | Design tokens (`tokens.css`), element defaults (`base.css`), the Tailwind preset |
| `src/components/ui/` | General primitives: `Button` / `ButtonLink`, `Card`, `Badge`, `Notice`, form fields, `PageHeader`, `EmptyState`, `Loading`, `IconTile`, `StatTile`, `DetailsDisclosure`, `ThemeToggle` |
| `src/components/match/` | CreditBridge pieces: `OutcomeBadge`, `StatusBadge`, `ConfidenceMeter`, `CourseCode` / `CourseCodes` (UW code chips, cross-listings), `OutsideCode`, `CoursePair`, `MatchCard`, `OutcomeList`, `SyllabusPanel` |
| `src/components/request/` | How a request reads in a list (`RequestPair`, `OutsideLine`, `UwLine`, `RequestOutcome`, `RequestProgress`) and on a review page (`CaseEvidence`, `OptionCard`, `DecisionSummary`) |
| `src/components/layout/` | `AppShell`: header, role links, page frame |
| `src/pages/student/` | Student screens: `dashboard.tsx` (My requests), `submit.tsx` (submit or edit), `request.tsx` (AI results, progress, decision) |
| `src/pages/staff/` | `queue.tsx` (waiting requests, filters, sort) and `review.tsx` (evidence, then decide, forward or ask the student) |
| `src/pages/department/` | `queue.tsx` (forwarded cases) and `decide.tsx` (syllabus beside the AI suggestion, then the decision form) |
| `src/pages/admin/` | `admin.tsx`: catalog, guardrail flags, saved decisions, audit log |
| `src/pages/` | The `/styles` reference |
| `src/api/` | What the screens ask the backend (`types.ts`), the real client (`http.ts`), the mock (`mock.ts`, `mock-data.ts`, `mock-matching.ts`) |
| `src/routes.ts` | Screens grouped by role |
| `src/types/match.ts` | `MatchResult` and friends, mirroring `backend/app/matching/schema.py` |
| `src/types/request.ts` | `TransferRequest`, `DecisionInput`, `EquivalencyRule`, `CatalogDepartment`, `AuditEvent`: the proposed shapes the screens use |
| `src/lib/ai.ts` | `aiOutcome` (the AI's recommendation as an outcome) and `aiSummary` (for the audit log) |
| `scripts/` | The two theme checks |

## API

**Proposed**, for the backend owner to confirm or change (then update `src/api/http.ts` and
`src/types/request.ts`). Request endpoints return a `TransferRequest` (`src/types/request.ts`) or
a list of them; the admin endpoints return the types named below, from the same file. Errors use FastAPI's `{"detail": "message"}`; the screens show the message.

| Method | Path | What it does | Role |
|---|---|---|---|
| GET | `/api/requests` | The signed-in student's requests, newest first | Student |
| POST | `/api/requests` | Save a request and run `match_course`. Returns status `draft`, or `ai_pending` if matching raised `MatchingUnavailable`. `422` with the message for `InvalidMatchInput` | Student |
| GET | `/api/requests/{id}` | One request, with `uw_courses` (catalog title and credits for every UW id in it) | Owner student |
| PUT | `/api/requests/{id}` | Change a `draft` or `needs_info` request and match again; `409` otherwise | Owner student |
| POST | `/api/requests/{id}/submit` | Send a `draft` or `needs_info` request for official review (`in_staff_review`) | Owner student |
| GET | `/api/staff/requests` | Requests waiting for staff (`in_staff_review`, `ai_pending`), oldest first | Staff |
| POST | `/api/requests/{id}/forward` | `{note}`: send to the department with a question (`with_department`) | Staff |
| POST | `/api/requests/{id}/request-info` | `{message}`: send back to the student (`needs_info`); the student sees the message | Staff |
| GET | `/api/department/requests` | Requests forwarded to the approver's department (`with_department`), oldest first | Department |
| POST | `/api/requests/{id}/decision` | Decide: `{outcome, uw_course_ids, note, save_rule}`. Sets `decided`, writes the audit log, and with `save_rule` saves the decision for 5 years. `422` for a missing note or unknown UW course | Department (`with_department`), staff |
| GET | `/api/admin/catalog` | Each UW department's catalog: course count, scraped and indexed dates | Admin |
| POST | `/api/admin/catalog/{code}/reindex` | Rebuild that department's embeddings index | Admin |
| GET | `/api/admin/flagged` | Requests whose AI output failed a guardrail check (`needs_manual_review`) | Admin |
| GET | `/api/admin/rules` | Saved decisions (`EquivalencyRule`) | Admin |
| DELETE | `/api/admin/rules/{id}` | Remove a saved decision (`204`) | Admin |
| GET | `/api/admin/audit` | Audit log (`AuditEvent`), newest first, with the AI's suggestion next to each decision | Admin |

Request statuses (provisional, `src/types/match.ts`): `draft` → `in_staff_review` →
(`with_department`) → `decided`; `ai_pending` when matching was down (goes straight to staff);
`needs_info` when staff ask the student for more.

## Rules

- Colours come from tokens only: `bg-surface`, `text-fg-muted`, `bg-success-soft`. Raw palette
  classes like `bg-red-600` don't exist in this preset, and hex or `rgb()` literals fail
  `npm run check:theme`.
- Every status is a word plus an icon, never colour alone. Use `OutcomeBadge` / `StatusBadge`.
- AI suggestions use `<OutcomeBadge ai />`; human decisions use the plain badge.
- The "Viewing as" role switcher in the header is temporary, until sign-in exists.

## Credits

The theme (tokens, Tailwind preset, base styles, theme toggle, UI primitives and the two check
scripts) is adapted from **Buzzer Beater** (`buzzer-11`), Isaiah Dietrich's CS 639 P2 team project.
The theme there was written by Rishabh Jain.
