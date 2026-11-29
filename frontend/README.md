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

For real data, start the stack first with `docker compose up` from the repo root (nginx on
:8080 proxies `/api` to FastAPI). `docker compose up` also builds and serves this app itself at
http://localhost:8080, through `nginx/Dockerfile`.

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
| `src/components/ui/` | General primitives: `Button`, `Card`, `Badge`, `Notice`, form fields, `PageHeader`, `EmptyState`, `Loading`, `IconTile`, `ThemeToggle` |
| `src/components/match/` | CreditBridge pieces: `OutcomeBadge`, `StatusBadge`, `ConfidenceMeter`, `CourseCode` / `CourseCodes` (UW code chips, cross-listings), `OutsideCode`, `CoursePair` |
| `src/components/layout/` | `AppShell`: header, role links, page frame |
| `src/pages/` | One file per screen (placeholders for now) and the `/styles` reference |
| `src/routes.ts` | Screens grouped by role |
| `src/types/match.ts` | `MatchResult` and friends, mirroring `backend/app/matching/schema.py` |
| `scripts/` | The two theme checks |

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
