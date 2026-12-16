# Isaiah Dietrich (ijdietrich)

> These notes refer to the original GitLab project. Merge request numbers and commit IDs are from that repository. Private session transcripts and deployment addresses are omitted here.

## What I built

- **User interview (MR !12):** interviewed a student who transferred to UW–Madison and added
  it to [`docs/proposal.md`](proposal.md). Their confusion about major vs. elective credit is
  why every course in the app is labeled **Counts toward major** or **Elective credit**.
- **Style guide and frontend setup (MR !13):** [`docs/style-guide.md`](style-guide.md) and a
  Vite + React + TypeScript app in `frontend/`, themed from buzzer and Madgrades (UW red).
- **All screens (MR !13):** student (dashboard, submit, request), staff (queue, review),
  department (approvals, decide) and admin (catalog, audit log). They run on a mock API until
  the backend endpoints exist. They include the "matching service is busy" (`ai_pending`) state
  and dashed badges that mark AI estimates as unofficial.

## AI sessions

Claude Code, logs in `ai_log/`:

- `2026-11-29_12-13` to `12-28`: project overview, writing up the interview.
- `2026-11-29_12-29` to `13-06`: mock-up walkthrough, style guide, frontend setup.
- `2026-11-29_18-26` to `19-13`: building and revising all screens.
- `2026-12-05`: checking my tasks, writing this document.

## How I checked the AI's work

- Ran `npm run build` (type check) and `npm run check:theme` (WCAG AA contrast, no hard-coded
  colours) after each change.
- Clicked through every screen in light, dark and phone width, and followed one request
  through all four roles.
- Reviewed each screen and sent it back when it was wrong or unclear. For example, I removed
  the dashboard totals, made problem labels a red **Requires More Info**, and fixed a heading
  that repeated "counts as".
- Used Playwright and Claude in Chrome so AI could test as well and see the pages I was viewing.

## Other AI Tools
- None used
