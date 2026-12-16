# CreditBridge — Team Schedule and Task Tracker

The single list of what needs to be done, who owns it, and when it was finished.
Dates and owners come from [docs/proposal.md](docs/proposal.md) (Schedule section) and
[requirements.md](requirements.md). Last updated: **2026-12-06** (backend landed).

## How to use this file

- **Update your own rows in the same merge request as the work.** When the work is finished, set
  the status to ✅, put the **date** in *Done on* and the MR number in *Evidence*.
- If you can't make a date, change the status to ⚠️ and say why in *Notes*, **before** the due date.
- To swap an owner, agree in the team chat first, then edit the row.

| Status | Meaning |
|---|---|
| ✅ | Done |
| 🚧 | In progress: started, or partly merged but not finished (see Notes) |
| ⬜ | Not started (nothing on GitLab yet) |
| ⚠️ | At risk or late: see Notes |

Owners: **John** Aradan (AI matching, evaluation) · **Max** Henein (backend) ·
**Isaiah** Dietrich (frontend) · **Jelly** Tu (DevOps, quality) · **All** = every member.

---

## Proposal phase

| # | Task | Owner | Due | Status | Done on | Evidence | Notes |
|---|---|---|---|---|---|---|---|
| P1 | Proposal (`docs/proposal.md`) and HTML mock-ups merged | John (all reviewed) | Nov 18 | ✅ | 2026-11-19 | merge `0069fc9` | |
| P2 | "Hello world" stack deployed to GCP | Jelly | Nov 18 | ✅ | 2026-12-03 | MR !8, !15 | Late, now live at [original deployment URL omitted] (`/api/health` returns ok) |
| P3 | Real user interview, filled into the proposal (TODO lines) | Isaiah | Dec 1 | ✅ | 2026-11-29 | MR !12 | Interview with a transfer student |
| P4 | Show the mock-ups to a potential user; record what changed | Isaiah | Dec 1 | ⚠️ |  |  | Past due: "Which potential user did you show the mock-ups to" is still **TODO** in `docs/proposal.md` |
| P5 | Address every item in the **Proposal feedback** issue | All | **Dec 1** | ⚠️ | | MR !3 (P6), !12 (P3) | Past due. Still **TODO** in `docs/proposal.md`: mock-up feedback (P4) and "confirm or swap these areas". MR !12 said "Closes #1": if #1 is the Proposal feedback issue, reopen it (we must not close it ourselves) |
| P6 | Proposal data source: replace "TIS" with Transferology / public databases | John | Dec 1 | ✅ | 2026-11-23 | MR !3 | All 6 TIS mentions updated |

## Build

| # | Task | Owner | Due | Status | Done on | Evidence | Notes |
|---|---|---|---|---|---|---|---|
| B1 | `MatchResult` schema and `match_course` interface agreed and committed | John | Nov 22 | ✅ | 2026-11-23 | MR !5 (includes !2) |  |
| B2 | COMP SCI catalog collected (138 courses) and scraper | John | Nov 22 | ✅ | 2026-11-23 | MR !3 | 138 courses |
| B3 | Ground-truth equivalency pairs (target 10; have 21) | John | Nov 22 | ✅ | 2026-11-23 | MR !3 | 21 pairs, sources cited per pair |
| B4 | First version of `docs/spec.md` (optional, for feedback) | Max (lead), all review | Nov 25 | ✅ | 2026-12-06 | branch `backend-core` | Superseded by D5: the final `docs/spec.md` is written. No separate draft was merged, so the optional early-feedback points were not available. |
| B5 | Data model (7+ tables) and auth / role endpoints | Max | Nov 25 | ✅ | 2026-12-06 | branch `backend-core` | 9 tables (`users`, `auth_sessions`, `transfer_requests`, `match_records`, `decisions`, `equivalency_rules`, `audit_events`, `catalog_departments`, `uw_courses`); session auth + 4 roles. Unblocks B10, B12-B15 |
| B6 | Matching module works from the command line on the ground-truth cases; unit tests (model mocked) pass in CI | John | Nov 28 | ✅ | 2026-11-24 | MR !5, !11 | Works on the real model: right course ranked 1st for 20/21 pairs |
| B7 | Vertex AI access for the team (IAM on the GCP project) | Jelly (script), John (runs it) | Nov 25 | ✅ | 2026-12-02 | MR !8 (`deploy/gcp-setup.sh`) | Run by John on his project `course-project`: Vertex AI access for Jelly, VM `creditbridge-vm`, keyless deploy from `main`. Max and Isaiah: rerun the script with their Google accounts |
| B8 | Docker Compose: nginx + FastAPI + MySQL start with `docker compose up` | Jelly | Nov 28 | ✅ | 2026-11-23 | MR !7 | Plus `compose-smoke-test` CI job and `/api/health` |
| B9 | React + TypeScript screens: student dashboard, submit, results | Isaiah | Dec 1 | ✅ | 2026-11-29 | MR !13 | Against a mock API; switch to the real API once B5/B10 exist |
| B10 | Core workflow end to end: submit → AI match → staff decision → student sees result | Max (integration), Isaiah (UI) | **Dec 1** | ✅ | 2026-12-06 | branch `backend-core` | Backend endpoints live; `match_course` is called on create and on every revision. Frontend switches with `VITE_USE_REAL_API=true` |
| B11 | Staff review queue and review detail screens | Isaiah | Dec 1 | ✅ | 2026-11-29 | MR !13 | Against a mock API |
| B12 | Department approval, audit log, admin catalog screen | Max, Isaiah | Dec 4 | ✅ | 2026-12-06 | branch `backend-core` | Department decision endpoint, append-only `audit_events`, admin catalog/rules/audit endpoints |
| B13 | Access control on every endpoint (each role sees only its own data) | Max | Dec 4 | ✅ | 2026-12-06 | branch `backend-core` | Two layers: role guards in `app/deps.py`, per-row checks in `app/services/access.py`. 404 not 403 on another user's row. 22 tests |
| B14 | 18+ working API endpoints (scope floor for a team of 4) | Max | Dec 4 | ✅ | 2026-12-06 | branch `backend-core` | 20 endpoints (floor 18). Counted from the OpenAPI schema; listed in `docs/spec.md`, API |
| B15 | Graceful model failure: `ai_pending` status and "service busy" message | Max (backend), Isaiah (UI) | Dec 4 | ✅ | 2026-12-06 | branch `backend-core` | `MatchingUnavailable` and any unexpected error save the request as `ai_pending` and route it to staff. 6 tests in `test_matching_failure.py` |

## Evaluation, security and responsible AI

| # | Task | Owner | Due | Status | Done on | Evidence | Notes |
|---|---|---|---|---|---|---|---|
| E1 | Evaluation set `eval/cases.jsonl`: 20+ cases, 3+ tagged `security` | John | Dec 3 | ✅ | 2026-11-23 | MR !6 | 31 cases (21 equivalencies, 3 no-equivalent, 2 thin, 5 security) |
| E2 | Scoring script `eval/run_eval.py` and first run against the real model | John | Dec 3 | ✅ | 2026-11-24 | MR !6, !11 | 3 real runs; final `eval/results.json`: 31/31 cases pass |
| E3 | Guardrail fixes from evaluation failures; final `eval/results.json` | John | Dec 6 | ✅ | 2026-11-24 | MR !11 | 4 fixes from run failures (prompt, confidence floor + explicit no-match, timeout 60 s, model/location, required schema fields) |
| E4 | `docs/evaluation.md`: scores, failures, what we changed | John | Dec 6 | ✅ | 2026-11-24 | MR !11 | Method, results of runs 1–3, failures and changes, limits. Run 3 already ran on `course-project`, the project we deploy to, so no rerun is needed |
| E5 | Fairness test (institution prestige and student name) reported in `docs/evaluation.md` | Jelly | Dec 6 | ✅ | 2026-12-03 | MR !9, !16 | Real run on `course-project`: 189/189 variants kept the same top course and recommendation; no prestige ordering beyond run-to-run noise |
| E6 | `docs/threat-model.md`: data flow, trust boundaries, prompt-injection paths | Jelly | Dec 6 | ✅ | 2026-11-23 | MR !10 |  |
| E7 | SAST / secret-detection findings rated high or critical fixed or explained | Jelly (John recorded the final scan) | Dec 6 | ✅ | 2026-12-06 | MR !10; branch `e7-d3-security-readme` | Semgrep over `main` incl. the frontend: no high/critical findings (one medium warning, accepted). Check the GitLab pipeline's Security tab once more at the deadline |

## DevOps and final submission (Tue Dec 8, 11:59 PM, no slip days)

| # | Task | Owner | Due | Status | Done on | Evidence | Notes |
|---|---|---|---|---|---|---|---|
| D1 | CI: lint and test jobs run real checks on every MR | Jelly | Dec 1 | ✅ | 2026-11-29 | MR !7, !8, !13 | Lint, tests, compose smoke test, and the TypeScript check now that `frontend/` exists |
| D2 | CI deploy job from `main` with Workload Identity Federation (no stored secret) | Jelly | Dec 6 | ✅ | 2026-12-03 | MR !8, !15 | Deploys `main` to `creditbridge-vm`; `.gitattributes` keeps `.sh` files LF |
| D3 | Deployed URL works, and it is in `README.md` | Jelly (John added the URL) | Dec 8 | ✅ | 2026-12-06 | MR !15; branch `e7-d3-security-readme` | [original deployment URL omitted] at the top of `README.md`. Must stay up through the Dec 11 expo. Real data needs the backend (B5) |
| D4 | `README.md` rewritten: what, for whom, URL, how to run, diagram, data sources, credits | Max | Dec 8 | ✅ | 2026-12-06 | branch `backend-core` | What/for whom, live URL, local run, Mermaid architecture diagram, data sources, credits |
| D5 | Final `docs/spec.md`, incl. "changes since first version" | Max (lead), all | Dec 8 | ✅ | 2026-12-06 | branch `backend-core` | Every section filled: stack, data model, API, screens, roles, acceptance criteria, scope counts, changes since the plan |
| D6 | 2-minute video `docs/video/demo.mp4` (≤ 50 MB, captions) | Isaiah | Dec 8 | ⚠️ | | | At risk: not started. Must show the real app through the whole workflow, which needs the backend (B5, B10) |
| D7 | Pipeline green on `main` at the deadline | All | Dec 8 | ⬜ | | | |
| D8 | No secrets anywhere in the repo or its history | All | Dec 8 | ✅ | 2026-12-06 | branch `e7-d3-security-readme` | gitleaks over the full history (174 commits, all branches): no leaks. Keep `.env` out of every commit until the deadline |
