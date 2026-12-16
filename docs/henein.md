# Individual Contribution and AI Usage Report

> These notes refer to the original GitLab project. Merge request numbers and commit IDs are from that repository. Private session transcripts and deployment addresses are omitted here.

**Max Henein** (`henein`)

## 1. What I Built

My main responsibility for this project was developing the backend from end to
end. This included the database structure, API endpoints, authentication,
access control, AI integration, automated testing, and backend documentation.

My contributions included:

- **Data model:** Implemented nine database tables in
  [`backend/app/models.py`](../backend/app/models.py), exceeding the minimum
  requirement of seven.
- **API:** Implemented 20 endpoints across five routers in
  [`backend/app/routers/`](../backend/app/routers/), exceeding the minimum
  requirement of 18.
- **Authentication:** Implemented Argon2id password hashing, server-side
  sessions, and HttpOnly cookies with SameSite=Lax. The system supports four
  user roles.
- **Access control:** Implemented endpoint-level authorization in
  [`app/deps.py`](../backend/app/deps.py) and row-level authorization in
  [`app/services/access.py`](../backend/app/services/access.py).
- **AI integration:** Integrated John's `match_course` function through
  [`app/services/matching.py`](../backend/app/services/matching.py), making it
  the only backend module that directly calls the matching function.
- **Documentation:** Completed the [`README.md`](../README.md) (D4) and
  [`docs/spec.md`](spec.md) (D5).

One important design decision was separating endpoint-level authorization from
row-level authorization. Checking a user's role alone is not enough to determine
whether they should have access to specific information. For example, a staff
member may have permission to view the request queue, but that does not mean
they should be able to access a student's unsubmitted draft. Having both layers
prevents users from accessing records outside their permitted scope.

Another decision was returning a 404 instead of a 403 when a user attempts to
access a record they are not authorized to view. Returning a 403 would confirm
that the record exists, potentially exposing information about another user's
requests.

I also designed the request creation process so that the request is saved and
flushed before the AI matching function is called. This allows a request to
remain in an `ai_pending` state if the model times out rather than losing the
syllabus information the student already entered.

Throughout development, I worked against the existing frontend contract defined
by Isaiah in `frontend/src/api/http.ts` and `types/request.ts`. Instead of
creating my own API structure and expecting the frontend to adapt, I designed
the backend around the existing paths and response formats.

## 2. Which AI Sessions I Used

I used Claude Code to assist with the backend implementation during one working
session on December 6, 2026. The session is documented across the following
three log files on `main`:

- `ai_log/2026-12-06_20-05-58_0e528152.md`
- `ai_log/2026-12-06_20-44-15_0e528152.md`
- `ai_log/2026-12-06_20-53-47_0e528152.md`

Claude Code first reviewed the frontend's existing API contract and John's
matching interface to understand how the backend needed to interact with the
other components of the project. It then assisted in implementing the database
models, API routers, services, and automated tests.

## 3. How I Checked That the AI's Work Was Correct

I verified the backend through automated testing, linting, deployment checks,
and comparison against the frontend's existing API contract.

### Automated Verification

- All 114 automated tests passed using `pytest tests/ -q`.
- `ruff check backend` completed without errors.
- The CI pipeline passed on the merge request (pipeline `#1871207` on MR !21).

### Deployment Verification

After the backend was merged and deployed, the following endpoints and
authentication behavior were checked:

- `/api/health` returned a 200 response, confirming that the application was
  running.
- `/api/requests` returned a 401 response without authentication, confirming
  that authentication was being enforced.
- `/api/openapi.json` showed all 20 implemented API endpoints.
- An intentionally incorrect password returned a 401 response with the expected
  error message rather than a 500 server error.

These deployment checks provided evidence that the backend was running against
the real database and that its initialization and authentication processes were
functioning.

I also checked that every API path defined in `http.ts` was implemented and that
the backend response structures matched those defined in `types/request.ts`.

### Corrections Made During Verification

Two of the initial automated tests failed because they incorrectly assumed that
a student could edit or submit a request while it was in the `ai_pending` state.
After comparing this behavior against the frontend contract, I determined that
the tests were incorrect rather than the implementation. The tests were
rewritten to reflect the intended recovery process.

Ruff also initially reported 38 B008 violations related to FastAPI's `Depends`
pattern. Instead of weakening the linting configuration, which would violate
requirement T5.3, I corrected the dependency declarations using `Annotated`.
This resolved the violations while maintaining the required code quality
standards.

### Limitations

Although the backend passed all automated tests and the deployment checks, there
are still limitations to what has been verified:

- Local testing was performed using SQLite rather than MySQL.
- The backend has not yet been exercised through the actual frontend because the
  frontend does not currently have a sign-in screen that allows the browser to
  authenticate.
- The actual AI model has not been called through the application. All automated
  tests used `MODEL_PROVIDER=mock`.

These limitations mean that while the backend's individual components and basic
deployment functionality have been verified, complete end-to-end testing with
the authenticated frontend and real AI model is still necessary.
