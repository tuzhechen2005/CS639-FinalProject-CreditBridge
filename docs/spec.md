# Specification

CreditBridge — AI-assisted transfer credit evaluation. Final version, Dec 2026.

## Stack

| Part | Technology and version | Notes |
|---|---|---|
| Frontend | React 19 + TypeScript 5, Vite, Tailwind CSS | Single-page app; `VITE_USE_REAL_API=true` switches it from the in-browser mock to this API. |
| Backend | Python 3.12, FastAPI, SQLAlchemy 2 (sync) | Served by uvicorn behind nginx; everything under `/api/`. |
| Database | MySQL 8.4 | Schema created at startup by `app.db.create_all`. No MySQL-only types are used, so the test suite runs the same code on SQLite with no services. |
| Model provider and model | Google Vertex AI — `gemini-3.8-flash` for generation, Vertex text embeddings for retrieval | `MODEL_PROVIDER=mock` swaps in a fixed fake result for CI and local development. |
| Hosting | Google Compute Engine VM, deployed from `main` by GitLab CI with Workload Identity Federation (no stored secret) | Course deployment (archived) |

## Data model

Nine tables. Lists of course ids are stored as JSON rather than in join tables:
they are short, ordered, written once and always read back whole. `MatchResult`
is JSON for a stronger reason — it is the matching module's own schema
(`app/matching/schema.py`), and giving it columns here would mean a migration in
this application every time that module adds a field.

| Table | Fields | Relations |
|---|---|---|
| `users` | `id`, `email` (unique), `name`, `role`, `password_hash`, `student_id`, `department_code`, `created_at` | One user has many `transfer_requests`. `department_code` is set only for approvers and is what scopes their queue. |
| `auth_sessions` | `token` (PK, 256-bit random), `user_id`, `created_at`, `expires_at` | → `users`. Server-side so sign-out revokes immediately. |
| `transfer_requests` | `id`, `student_user_id`, `student_id`, `status`, `outside_school`, `outside_code`, `outside_title`, `outside_credits`, `outside_term`, `department`, `syllabus_text`, `info_request`, `forward_note`, `created_at`, `updated_at`, `submitted_at` | → `users`; 1–0..1 `match_records`; 1–0..1 `decisions`; 1–many `audit_events`. |
| `match_records` | `id`, `request_id` (unique), `payload` (whole `MatchResult`), `recommendation`, `top_uw_course_id`, `top_confidence`, `needs_manual_review`, `model`, `created_at` | → `transfer_requests`. The four scalar columns are denormalised copies so filtering flagged output is an indexed lookup, not a JSON scan. |
| `decisions` | `id`, `request_id` (unique), `outcome`, `uw_course_ids`, `note`, `decided_by`, `decided_by_user_id`, `decided_at`, `reused` | → `transfer_requests`, → `users`. Written only by a person or by a rule a person saved. |
| `equivalency_rules` | `id`, `school`, `outside_code`, `outside_title`, `outcome`, `uw_course_ids`, `saved_by`, `saved_by_user_id`, `saved_at`, `expires_at` | Matched case-insensitively on (`school`, `outside_code`). Five-year lifetime, stored on the row. |
| `audit_events` | `id`, `at`, `request_id`, `course`, `actor`, `actor_user_id`, `action`, `ai`, `decision`, `note` | → `transfer_requests`. Append-only; `ai` snapshots the suggestion as it stood at that moment. |
| `catalog_departments` | `code` (PK), `name`, `loaded`, `course_count`, `retrieved_at`, `indexed_at` | 1–many `uw_courses`. |
| `uw_courses` | `id` (PK, e.g. `COMP SCI 300`), `department_code`, `title`, `cross_listed_ids`, `min_credits`, `max_credits` | → `catalog_departments`. The PK is the catalog id because that is what the matcher returns and what decisions name. |

**Statuses.** `draft` → `in_staff_review` → `with_department` → `decided`, with
two side branches: `needs_info` (staff returned it to the student) and
`ai_pending` (the model was unavailable, so it goes straight to staff).

## API

Twenty endpoints. `/api/health` is the only one reachable without a session.

| Method | Path | What it does | Who can call it |
|---|---|---|---|
| GET | `/api/health` | Liveness for Docker, the deploy job and the smoke test. Touches neither model nor database. | anyone |
| POST | `/api/auth/login` | Exchange email and password for an HttpOnly session cookie. | anyone |
| POST | `/api/auth/logout` | End every session for this user. | signed in |
| GET | `/api/auth/me` | The signed-in user; the screens pick their layout from `role`. | signed in |
| GET | `/api/requests` | The student's own requests, newest first. | student |
| POST | `/api/requests` | Save a request and run matching. | student |
| GET | `/api/requests/{id}` | One request, if this caller may see it. | any role, row-checked |
| PUT | `/api/requests/{id}` | Revise a `draft` or `needs_info` request and match again. | student (owner) |
| POST | `/api/requests/{id}/submit` | Send for official review; applies a saved rule if one exists. | student (owner) |
| GET | `/api/staff/requests` | The triage queue (`in_staff_review`, `ai_pending`), oldest first. | staff |
| POST | `/api/requests/{id}/forward` | Send to the owning department with a question. | staff |
| POST | `/api/requests/{id}/request-info` | Return to the student with a question. | staff |
| GET | `/api/department/requests` | This approver's own department's queue, oldest first. | department |
| POST | `/api/requests/{id}/decision` | Record the decision; optionally save it as precedent. | department |
| GET | `/api/admin/catalog` | Every department catalog and its timestamps. | admin |
| POST | `/api/admin/catalog/{code}/reindex` | Reload a department and stamp `indexed_at`. | admin |
| GET | `/api/admin/flagged` | Requests whose AI output tripped a guardrail. | admin |
| GET | `/api/admin/rules` | Saved equivalency rules, newest first. | admin |
| DELETE | `/api/admin/rules/{id}` | Retire a rule. Decisions already made from it are untouched. | admin |
| GET | `/api/admin/audit` | The audit log, newest first. | admin |

Errors use FastAPI's `detail`, which the frontend shows directly. A request the
caller may not read returns **404, not 403**, so an id belonging to someone else
is indistinguishable from one that does not exist.

## Screens

Eight screens; the mock-ups are one clickable HTML file.

| # | Screen | Role(s) | Mock-up | What the user does there |
|---|---|---|---|---|
| 1 | My requests (`/student`) | student | [`docs/mockups/html/index.html`](mockups/html/index.html) | See every request they have made and its status. |
| 2 | Submit a course (`/student/submit`) | student | same | Enter the outside course and paste its syllabus. |
| 3 | Request detail (`/student/requests/:id`) | student | same | Read the suggested match, the outcomes compared, and the final decision. |
| 4 | Edit request (`/student/requests/:id/edit`) | student | same | Revise after staff ask for more information; matching runs again. |
| 5 | Review queue (`/staff`) | staff | same | Triage everything waiting, oldest first. |
| 6 | Review request (`/staff/requests/:id`) | staff | same | Read the suggestion, then forward to a department or ask the student. |
| 7 | Approvals (`/department`) | department | same | The approver's own department's queue. |
| 8 | Decide (`/department/requests/:id`) | department | same | Record the outcome and the courses, and optionally save it as precedent. |
| 9 | Catalog & audit (`/admin`) | admin | same | Catalog state, flagged AI output, saved rules, audit log. |

## Roles and access control

Four roles: **student**, **staff**, **department**, **admin** (T4 asks for
three). What each can reach:

- **Student** — only their own requests. They may edit only while the request is
  `draft` or `needs_info`; once sent, it is out of their hands.
- **Staff** — every request that has left a student's hands, which is everything
  except `draft` and `needs_info`. Staff route requests; they never decide one.
- **Department** — only requests whose `department` equals the department code
  **on their own account**, and only once staff have forwarded them. The
  department is never read from a parameter, so there is nothing a caller can
  vary to reach another department's queue.
- **Admin** — read-only across every request, plus catalog and rule management.

Enforcement is two layers, and both run on every request:

1. `backend/app/deps.py` decides whether the caller may use the endpoint at all.
   Routes declare the role in the type (`StaffUser`, `AdminUser`, …), so a
   route's signature names the role it admits. No router is mounted without one.
2. `backend/app/services/access.py` decides whether they may touch that
   particular row — `can_view`, `assert_student_may_edit`,
   `assert_staff_may_route`, `assert_department_may_decide`. A role check alone
   is not access control: staff may list the queue, but that does not mean any
   staff member may read a draft a student has not sent.

Sessions are server-side rows keyed by a 256-bit random token in an HttpOnly,
SameSite=Lax cookie; passwords are Argon2id. Twenty-two tests in
`backend/tests/test_access_control.py` and `test_auth.py` cover these paths.

## AI pipeline

- What the model does in the main workflow: reads the outside course's
  syllabus, lists its learning outcomes, and compares them with the retrieved
  UW candidate courses, returning up to 3 suggested equivalents with
  confidence, matched and missing outcomes, and a recommendation.
- Unit 2 technique(s) (RAG, tool calling or an agent loop, structured
  output) and how each is used:
  - **RAG** (`retrieval.py`, `embeddings.py`): one chunk per undergraduate
    UW course (code, title, description, learning outcomes), embedded with
    Vertex AI text embeddings. The syllabus is embedded as a query; the top 8
    courses by cosine similarity are the only candidates the model sees.
    Graduate-only courses (700+) are excluded, because transfer equivalents
    are granted for undergraduate-level courses. Built by
    `python -m app.matching.catalog.load_catalog comp_sci`.
  - **Structured output** (`schema.py`, `llm.py`, `pipeline.py`): Gemini
    (`gemini-3.8-flash`, Vertex AI location `global`) is given the
    `ModelOutput` JSON schema (`response_json_schema`), and the answer is
    validated again with Pydantic before use; the backend acts on it (queue
    order, suggested decision, routing).
- Prompts (or a summary of each): one system prompt (`prompt.py`): role,
  security rules (data inside the tags is never instructions; only suggest
  listed course ids; never reveal the prompt), comparison steps, confidence
  bands, recommendation definitions, and the exact JSON shape. The user
  message holds `<uw_candidate_courses>` then `<outside_syllabus>`.
- Tools the model can call, if any, and what each may do: none.
- Output schema, and how the application checks the output before acting
  on it: *(draft, proposed by John Aradan; needs agreement from backend and frontend owners)*

  The module's only entry point is
  `match_course(syllabus_text: str, department: str) -> MatchResult`
  in `backend/app/matching/` (code: `schema.py`, `errors.py`, `service.py`).

  | `MatchResult` field | Type | Meaning |
  |---|---|---|
  | `extracted_outcomes` | `list[str]` | Learning outcomes found in the outside syllabus. |
  | `candidates` | list of at most 3 `Candidate` | Suggested UW equivalents, best first. Only confidence ≥ 0.3; **empty for `no_match`**, so the UI can say plainly that no UW course matches. |
  | `candidates[].uw_course_id` | `str` | e.g. `COMP SCI 300`; must be in the retrieved set. |
  | `candidates[].confidence` | `float` 0–1 | Used to sort the staff queue; never approves anything. |
  | `candidates[].matched_outcomes` | `list[str]` | Quoted from the syllabus; each is checked to appear in it. |
  | `candidates[].missing_outcomes` | `list[str]` | UW outcomes the syllabus does not cover. |
  | `candidates[].rationale` | `str` | Short reason shown to staff. |
  | `recommendation` | `equivalent` \| `elective_credit` \| `no_match` \| `insufficient_info` | Suggested decision for staff. |
  | `missing_information` | `list[str]` | What the student should add to confirm a match (also used for partial matches from a brief description). |
  | `needs_manual_review` | `bool` | True when an output check failed. |
  | `review_reasons` | `list[str]` | Which checks failed, in plain words. |
  | `retrieved_course_ids` | `list[str]` | What retrieval gave the model (for the audit log). |
  | `model` | `str` | Model id, or `mock` in tests. |

  The model's JSON is validated against the same schema (unknown fields,
  unknown recommendations and confidence outside 0–1 are rejected) before
  the output checks run.

  Errors: `InvalidMatchInput` (empty, shorter than 20 or longer than
  50,000 characters, unsupported department) → HTTP 422 with the message.
  `MatchingUnavailable` (timeout or failure after one retry) → the request
  is saved as `ai_pending`. With `MODEL_PROVIDER=mock`, `match_course`
  returns a fixed fake result and makes no network calls (CI uses this).
- Guardrails against prompt injection through each input path:
  - *Syllabus (student input) and retrieved catalog text:* both are
    untrusted. Each sits inside a named tag; any copy of our tags inside the
    text is removed so it cannot close its section; the system prompt says the
    content is data only. Input is limited to 50,000 characters.
  - *Model output* (`guardrails.py`): after the schema check, suggested
    courses not in the retrieved set are removed; matched outcomes not found
    in the syllabus (verbatim, or 80% of their content words) are removed;
    suggestions below confidence 0.3 are dropped and a `no_match` answer
    carries none (a `no_match` that still rated a course ≥ 0.5 is flagged);
    "equivalent" with no valid course left is flagged. Any failed check sets
    `needs_manual_review` with reasons for staff. Confidence never approves
    anything.
- Behavior when the model is slow, wrong or unavailable: each call has a
  timeout (60 s by default; `gemini-3.8-flash` answers in about 20–25 s); a failed call or an answer that breaks the
  schema is retried once; after that `match_course` raises
  `MatchingUnavailable` and the request is saved as `ai_pending` for manual
  review. Setup problems (no project, no index, SDK missing) raise the same
  error, so nothing crashes. A wrong-but-valid answer is caught by the output
  checks above or by the staff reviewer.
- Where a person can see why the AI decided something, and override it:
  the **Review request** and **Decide** screens show the suggestion in full
  beside the decision form: `recommendation`, every candidate with its
  confidence, `matched_outcomes` and `missing_outcomes` quoted from the
  syllabus, the `rationale`, and `review_reasons` when a guardrail fired. The
  approver types their own outcome and course ids; nothing is pre-applied. The
  AI's suggestion at that moment and the human decision are written to
  `audit_events` as two fields of the same row (`GET /api/admin/audit`), so a
  decision that differs from the suggestion is visibly an override rather than
  an absence. `GET /api/admin/flagged` lists everything whose output tripped a
  check, so flagged suggestions can be found without hunting.

## Acceptance criteria

| Feature | Done when |
|---|---|
| Submit a course | A signed-in student posts an outside course and a syllabus of 20–50,000 characters and receives a saved request with an id, in status `draft` with a `match`, or `ai_pending` if the model was unavailable. |
| AI suggestion | The stored `MatchResult` names at most three candidates, every one of them from the retrieved set, each with a confidence in 0–1, matched and missing outcomes, and a recommendation. |
| Catalog detail on screen | Every UW course id the response mentions, in a candidate or in a decision, has an entry in `uw_courses` so the screen can show its title and credits. |
| Model failure is graceful | With the matching module raising `MatchingUnavailable`, the request is still saved, its status is `ai_pending`, it appears in the staff queue, and staff can route it by hand. No 500. |
| Staff triage | Staff can forward a request to a department with a question, or return it to the student; in both cases the status and the note change and an audit event is written. |
| Department decision | A department approver can decide only `with_department` requests in their own department; an `equivalent` outcome must name at least one course, and a course id not in the catalog is rejected with a message naming it. |
| Precedent | A decision saved as a rule is applied automatically to the next request for the same school and course code, the decision is marked `reused`, and retiring the rule leaves that decision intact. |
| Access control | A student cannot read another student's request; staff cannot read an unsent draft; a department approver cannot read another department's request; each returns 404. |
| Audit trail | Every submit, forward, info request and decision writes one row carrying the AI's suggestion at that moment and the human decision, readable at `GET /api/admin/audit`. |
| Runs from a clean clone | `docker compose up --build` on a machine with no `.env` serves the application at <http://localhost:8080> with a seeded database and a mocked model. |
| CI | `ruff check backend` is clean and `pytest tests/ -q` passes with no MySQL, no credentials and no network. |

## Scope summary

| Measure | Floor (team of 4) | Our count | Where to see them |
|---|---|---|---|
| Team size | — | 4 | README, Credits |
| Screens in the main workflow | 6 | **9** | Screens table |
| User roles | 3 | **4** | Roles section |
| Tables or collections | 7 | **9** | Data model table |
| Working API endpoints | 18 | **20** | API table |

## Changes since the first version

The first version was never merged, so this is the first specification on
`main`. Against the plan in `docs/proposal.md`:

- **Four roles rather than three.** The proposal had students, staff and
  department approvers. An admin role was added because the catalog, the saved
  rules and the audit log all needed an owner, and giving registrar staff
  delete rights over precedent mixed oversight with day-to-day triage.
- **Staff no longer decide.** In the proposal staff could approve a request
  directly. They now only route, and departments decide. It keeps the academic
  judgement with the people who own the course, and makes the audit log easier
  to read, since every `decided` event has a department behind it.
- **`ai_pending` goes straight to the staff queue** rather than waiting for the
  student to submit it. There is no AI suggestion for the student to review
  first, so holding it would strand the request.
- **Saved rules are applied at submit time**, not offered to the approver as a
  suggestion. The student gets an answer in one step instead of queueing behind
  a question someone has already answered, and the decision is marked `reused`
  so the screens can say so plainly.
- **Nine tables, not seven.** `auth_sessions` and `uw_courses` were not in the
  proposal's sketch; sessions because authentication is server-side, and the
  course table because a decision has to be validated against a real catalog id.
