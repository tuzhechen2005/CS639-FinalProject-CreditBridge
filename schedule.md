# CreditBridge — Team Schedule and Task Tracker

The single list of what needs to be done, who owns it, and when it was finished.
Dates and owners come from [docs/proposal.md](docs/proposal.md) (Schedule section) and
[requirements.md](requirements.md). Last updated: **2026-11-22**.

## How to use this file

- **Update your own rows in the same merge request as the work.** When your MR is merged, set
  the status to ✅ and put the **merge date** in *Done on* and the MR number in *Evidence*.
- A task counts as done only when it is **on `main`** (merged). Work in an open MR is 🔄.
- If you can't make a date, change the status to ⚠️ and say why in *Notes*, **before** the due date.
- To swap an owner, agree in the team chat first, then edit the row.

| Status | Meaning |
|---|---|
| ✅ | Done: merged to `main` |
| 🔄 | In review: MR open |
| 🚧 | In progress: started, not in an MR yet |
| ⬜ | Not started (nothing on GitLab yet) |
| ⚠️ | At risk or late: see Notes |

Owners: **John** Aradan (AI matching, evaluation) · **Max** Henein (backend) ·
**Isaiah** Dietrich (frontend) · **Jelly** Tu (DevOps, quality) · **All** = every member.

---

## Proposal phase

| # | Task | Owner | Due | Status | Done on | Evidence | Notes |
|---|---|---|---|---|---|---|---|
| P1 | Proposal (`docs/proposal.md`) and HTML mock-ups merged | John (all reviewed) | Nov 18 | ✅ | 2026-11-19 | merge `0069fc9` | |
| P2 | "Hello world" stack deployed to GCP | Jelly | Nov 18 | ⬜ | | | Proposal milestone; no deploy job on `main` yet |
| P3 | Real user interview, filled into the proposal (TODO lines) | Unassigned: needs a volunteer | Dec 1 | ⬜ | | | Required to earn back proposal points |
| P4 | Show the mock-ups to a potential user; record what changed | Unassigned: needs a volunteer | Dec 1 | ⬜ | | | Proposal TODO |
| P5 | Address every item in the **Proposal feedback** issue | All | **Dec 1** | ⬜ | | | Do not close the issue ourselves |
| P6 | Proposal data source: replace "TIS" with Transferology / public databases | John | Dec 1 | ⬜ | | | TIS was retired in 2020 |

## Build

| # | Task | Owner | Due | Status | Done on | Evidence | Notes |
|---|---|---|---|---|---|---|---|
| B1 | `MatchResult` schema and `match_course` interface agreed and committed | John | Nov 22 | 🔄 | | MR !2 | Max and Isaiah: please review the fields |
| B2 | COMP SCI catalog collected (138 courses) and scraper | John | Nov 22 | 🔄 | | MR !3 | |
| B3 | Ground-truth equivalency pairs (target 10; have 21) | John | Nov 22 | 🔄 | | MR !3 | Sources cited per pair |
| B4 | First version of `docs/spec.md` (optional, for feedback) | Max (lead), all review | Nov 25 | ⬜ | | | |
| B5 | Data model (7+ tables) and auth / role endpoints | Max | Nov 25 | ⬜ | | | |
| B6 | Matching module works from the command line on the ground-truth cases; unit tests (model mocked) pass in CI | John | Nov 28 | ⬜ | | | Needs Vertex AI access from Jelly |
| B7 | Vertex AI access for the team (IAM on the GCP project) | Jelly | Nov 25 | ⬜ | | | Blocks B6 |
| B8 | Docker Compose: nginx + FastAPI + MySQL start with `docker compose up` | Jelly | Nov 28 | ⬜ | | | |
| B9 | React + TypeScript screens: student dashboard, submit, results | Isaiah | Dec 1 | ⬜ | | | |
| B10 | Core workflow end to end: submit → AI match → staff decision → student sees result | Max (integration), Isaiah (UI) | **Dec 1** | ⬜ | | | |
| B11 | Staff review queue and review detail screens | Isaiah | Dec 1 | ⬜ | | | |
| B12 | Department approval, audit log, admin catalog screen | Max, Isaiah | Dec 4 | ⬜ | | | |
| B13 | Access control on every endpoint (each role sees only its own data) | Max | Dec 4 | ⬜ | | | |
| B14 | 18+ working API endpoints (scope floor for a team of 4) | Max | Dec 4 | ⬜ | | | |
| B15 | Graceful model failure: `ai_pending` status and "service busy" message | Max (backend), Isaiah (UI) | Dec 4 | ⬜ | | | Uses `MatchingUnavailable` from B1 |

## Evaluation, security and responsible AI

| # | Task | Owner | Due | Status | Done on | Evidence | Notes |
|---|---|---|---|---|---|---|---|
| E1 | Evaluation set `eval/cases.jsonl`: 20+ cases, 3+ tagged `security` | John | Dec 3 | ⬜ | | | Built from B3 |
| E2 | Scoring script `eval/run_eval.py` and first run against the real model | John | Dec 3 | ⬜ | | | |
| E3 | Guardrail fixes from evaluation failures; final `eval/results.json` | John | Dec 6 | ⬜ | | | |
| E4 | `docs/evaluation.md`: scores, failures, what we changed | John | Dec 6 | ⬜ | | | |
| E5 | Fairness test (institution prestige and student name) reported in `docs/evaluation.md` | Jelly (student name), John (institution pairs in eval) | Dec 6 | ⬜ | | | Split agreed? Confirm in chat |
| E6 | `docs/threat-model.md`: data flow, trust boundaries, prompt-injection paths | Jelly | Dec 6 | ⬜ | | | |
| E7 | SAST / secret-detection findings rated high or critical fixed or explained | Jelly | Dec 6 | ⬜ | | | |

## DevOps and final submission (Tue Dec 8, 11:59 PM, no slip days)

| # | Task | Owner | Due | Status | Done on | Evidence | Notes |
|---|---|---|---|---|---|---|---|
| D1 | CI: lint and test jobs run real checks on every MR | Jelly | Dec 1 | 🔄 | | MR !2, !3 | Template jobs work; frontend job needed once `frontend/` exists |
| D2 | CI deploy job from `main` with Workload Identity Federation (no stored secret) | Jelly | Dec 6 | ⬜ | | | |
| D3 | Deployed URL works, and it is in `README.md` | Jelly | Dec 8 | ⬜ | | | Must stay up through the Dec 11 expo |
| D4 | `README.md` rewritten: what, for whom, URL, how to run, diagram, data sources, credits | Unassigned: needs a volunteer | Dec 8 | ⬜ | | | |
| D5 | Final `docs/spec.md`, incl. "changes since first version" | Max (lead), all | Dec 8 | ⬜ | | | |
| D6 | 2-minute video `docs/video/demo.mp4` (≤ 50 MB, captions) | Isaiah | Dec 8 | ⬜ | | | |
| D7 | Pipeline green on `main` at the deadline | All | Dec 8 | ⬜ | | | |
| D8 | No secrets anywhere in the repo or its history | All | Dec 8 | ⬜ | | | |

## Per-member items (each person is graded on their own)

| # | Task | John | Max | Isaiah | Jelly | Due |
|---|---|---|---|---|---|---|
| M1 | T0: Claude Code logging verified (a log file in `ai_log/` on GitLab) | 🔄 MR !2 | ⬜ | ⬜ | ⬜ | ASAP |
| M2 | Claude Code logs on **2+ different days** (R10, 3 pts) | 🔄 MR !2 | ⬜ | ⬜ | ⬜ | Dec 8 |
| M3 | Member document `docs/<netid>.md` (R12, 2 pts) | ⬜ | ⬜ | ⬜ | ⬜ | Dec 8 |
| M4 | Review MRs within 48 h when named (R9, -1 pt per miss) | ongoing | ongoing | ongoing | ongoing | always |
| M5 | `git config user.email <netid>@wisc.edu` before first commit | ✅ | ⬜ | ⬜ | ⬜ | ASAP |

## Expo (Fri Dec 11, 5:05–7:05 PM, attendance required)

| # | Task | Owner | Status | Notes |
|---|---|---|---|---|
| X1 | Presenter for block 1 | TBD | ⬜ | Two different members must present |
| X2 | Presenter for block 2 | TBD | ⬜ | |
| X3 | Every member attends | All | ⬜ | Missing it means 0 on R28 |
| X4 | Evaluations in Showcase: 2 if you presented, 5 if not (ratings **and** written feedback) | All | ⬜ | R29, 7 pts each |

## Open merge requests waiting for review

| MR | What | Author | Reviewer | Opened |
|---|---|---|---|---|
| !2 | Matching module: `MatchResult` schema and `match_course` interface | John | needs a reviewer | 2026-11-22 |
| !3 | Catalog scraper, COMP SCI catalog, 21 ground-truth pairs | John | needs a reviewer | 2026-11-22 |
| (this) | `schedule.md` team task tracker | John | needs a reviewer | 2026-11-22 |
