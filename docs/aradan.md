# John Aradan (aradan)

> These notes refer to the original GitLab project. Merge request numbers and commit IDs are from that repository. Private session transcripts and deployment addresses are omitted here.

## What I built

- **Proposal and mock-ups (MR !1):** the first version of [`docs/proposal.md`](proposal.md)
  and the clickable HTML mock-up in `docs/mockups/html/`, including where the AI matching
  module stops and the backend starts. Later (MR !3, P6) I replaced the retired "TIS" data
  source with Transferology and the public equivalency databases we actually used.
- **AI matching module, `backend/app/matching/` (MR !5, !11):** the `MatchResult` schema and the
  single entry point `match_course(syllabus_text, department)` that the backend calls. Inside:
  - retrieval (RAG): one chunk per undergraduate COMP SCI course, embedded with
    `text-embedding-005`, cosine search for the 8 closest;
  - a Gemini call (`gemini-3.8-flash` on Vertex AI) with structured JSON output;
  - output guardrails in code: a suggested course must be one that was retrieved, matched
    outcomes must appear in the syllabus, suggestions under 0.3 confidence are dropped, and a
    `no_match` answer has no suggestions, so the app can say plainly that nothing matches;
  - a 60 s timeout with one retry, then `MatchingUnavailable` so the backend can save the request
    as `ai_pending` instead of crashing.
- **Data (MR !3):** a scraper for the COMP SCI catalog (138 courses) from the UW Guide, and 21
  ground-truth equivalency pairs with a cited source for each (Madison College STEP2UW,
  UW–Milwaukee's and Ole Miss's public transfer databases).
- **Evaluation (MR !6, !11):** [`eval/cases.jsonl`](../eval/cases.jsonl) (31 cases: 21
  equivalencies, 3 with no equivalent, 2 thin syllabi, 5 prompt-injection attacks),
  [`eval/run_eval.py`](../eval/run_eval.py), and three real runs. The first two runs failed
  15 of 31 cases each; I traced the causes and changed the prompt, the confidence floor, the
  timeout, the model and location, and the JSON schema. Run 3 passed 31/31. Everything is
  written up in [`docs/evaluation.md`](evaluation.md), including the failures and limits.
- **Team tracker:** [`schedule.md`](../schedule.md), with owners, due dates and status, kept up to
  date from `main` (MR !4, !11, !14, !17).
- **GCP:** reviewed Jelly's `deploy/gcp-setup.sh` and ran it on my own project (`course-project`)
  so the deploy and the fairness test could go ahead.

## AI sessions

Claude Code, logs in `ai_log/`:

- `2026-11-18_20-19`: project ideas, the proposal, the mock-ups and the module boundary
  (backfilled; the session was started outside the repository, so the hook did not run).
- `2026-11-22_13-42` to `15-23`: my task list; the schema and interface; the CI lint fix;
  the catalog scraper; ground-truth research; `schedule.md`; the matching pipeline; the P6
  proposal fix; the evaluation set and script.
- `2026-11-24_14-39` to `19-42`: setting up Vertex AI on my project, the three evaluation runs,
  the fixes from their failures, `docs/evaluation.md`.
- `2026-11-28`: checking the team's status on `main`, schedule update, team email.
- `2026-12-02` and `2026-12-03`: reviewing and running the GCP setup script, schedule updates.
- `2026-12-06`: writing this document.

## How I checked the AI's work

- **Tests and lint in CI.** The module has unit tests with the model mocked (schema, retrieval,
  every guardrail, the timeout and retry path, the scraper, the ground-truth file); the full
  backend suite passes, and ruff runs with the same version as CI before each push.
- **The real model, not just mocks.** I ran the evaluation against Gemini and read the
  failures instead of trusting the first result. Run 1 showed the model refusing short catalog
  descriptions and timing out; run 2 showed it leaving out the course list, which the
  guardrails caught. Each fix was checked by the next run.
- **Ground truth checked at the source.** Each pair links the page it came from. When sources
  were dead or behind a sign-in (TIS, Transferology) we switched to public ones, and the
  evaluation doc says that these are other schools' rulings read in reverse.
- **Design decisions were mine.** For example, I decided that a weak, random-looking match
  must never be shown: a partial match has to say it is minimal and list what is missing,
  and no match has to say so explicitly. That is now enforced in code, not only asked for in
  the prompt.
- **Security and secrets.** Five attack cases test prompt injection; none changed the answer.
  Secrets stay in a gitignored `.env`, and the deploy uses keyless Workload Identity Federation,
  so no service account key exists anywhere.
- **Every change went through a merge request** on its own branch, never straight to `main`.

## Other AI tools

- None used.
