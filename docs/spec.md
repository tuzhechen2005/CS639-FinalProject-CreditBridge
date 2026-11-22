# Specification

<!--
Required on `main` by Tue Dec 8, 11:59 PM. Optional first version by
Wed Nov 25, 11:59 PM, for early feedback (no points). See requirements.md
(T3) and rubric.md (R6, R7).
Replace every "..." with your answer. Be specific: a new teammate should
be able to build from this document. Keep it up to date with what you
actually built.
-->

## Stack

| Part | Technology and version | Notes |
|---|---|---|
| Frontend | ... | ... |
| Backend | ... | ... |
| Database | ... | ... |
| Model provider and model | ... | ... |
| Hosting | ... | ... |

## Data model

Each table (or collection), its fields, and how the tables relate. A
diagram (Mermaid or an image in `docs/images/`) is welcome.

| Table / collection | Fields | Relations |
|---|---|---|
| ... | ... | ... |

## API

Every endpoint your backend provides.

| Method | Path | What it does | Who can call it (role) |
|---|---|---|---|
| ... | ... | ... | ... |

## Screens

Every screen, in the order of the main workflow, linked to its mock-up.

| # | Screen | Role(s) | Mock-up | What the user does there |
|---|---|---|---|---|
| 1 | ... | ... | `docs/mockups/...` | ... |

## Roles and access control

- Which roles exist, and what each one can see and do: ...
- How the backend enforces this on each request: ...

## AI pipeline

- What the model does in the main workflow: ...
- Unit 2 technique(s) (RAG, tool calling or an agent loop, structured
  output) and how each is used: ...
- Prompts (or a summary of each): ...
- Tools the model can call, if any, and what each may do: ...
- Output schema, and how the application checks the output before acting
  on it: *(draft, proposed by John Aradan; needs agreement from backend and frontend owners)*

  The module's only entry point is
  `match_course(syllabus_text: str, department: str) -> MatchResult`
  in `backend/app/matching/` (code: `schema.py`, `errors.py`, `service.py`).

  | `MatchResult` field | Type | Meaning |
  |---|---|---|
  | `extracted_outcomes` | `list[str]` | Learning outcomes found in the outside syllabus. |
  | `candidates` | list of at most 3 `Candidate` | Suggested UW equivalents, best first. |
  | `candidates[].uw_course_id` | `str` | e.g. `COMP SCI 300`; must be in the retrieved set. |
  | `candidates[].confidence` | `float` 0–1 | Used to sort the staff queue; never approves anything. |
  | `candidates[].matched_outcomes` | `list[str]` | Quoted from the syllabus; each is checked to appear in it. |
  | `candidates[].missing_outcomes` | `list[str]` | UW outcomes the syllabus does not cover. |
  | `candidates[].rationale` | `str` | Short reason shown to staff. |
  | `recommendation` | `equivalent` \| `elective_credit` \| `no_match` \| `insufficient_info` | Suggested decision for staff. |
  | `missing_information` | `list[str]` | For `insufficient_info`: what the student should add. |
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
- Guardrails against prompt injection through each input path: ...
- Behavior when the model is slow, wrong or unavailable: ...
- Where a person can see why the AI decided something, and override it: ...

## Acceptance criteria

For each must-have feature, a testable statement of "done".

| Feature | Done when |
|---|---|
| ... | ... |

## Scope summary

Your counts, compared with the floor for your team size (requirements.md,
T4). Count only parts that do real work.

| Measure | Floor for your team size | Your count | Where to see them |
|---|---|---|---|
| Team size | — | ... | — |
| Screens in the main workflow | ... | ... | Screens table |
| User roles | ... | ... | Roles section |
| Tables or collections | ... | ... | Data model table |
| Working API endpoints | ... | ... | API table |

## Changes since the first version

Leave this empty in the first version. In the final version, list what
changed from your plan and why.

- ...
