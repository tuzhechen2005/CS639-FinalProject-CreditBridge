# Jelly Tu (ztu29): member document

> These notes refer to the original GitLab project. Merge request numbers and commit IDs are from that repository. Private session transcripts and deployment addresses are omitted here.

My area: **DevOps and quality.** That covers containers, CI/CD, deployment to
Google Cloud, the threat model, security scanning and the fairness test.

## What I built

| Task | What | Files | Status |
|---|---|---|---|
| B8 | Docker Compose stack: nginx + FastAPI + MySQL. `docker compose up --build` works on a new clone with no `.env` (model mocked). Production compose runs the CI-built images; health checks on every service so `--wait` means "really ready" | `docker-compose.yml`, `docker-compose.prod.yml`, `docker-compose.vertex.yml`, `backend/Dockerfile`, `backend/docker-entrypoint.sh`, `nginx/`, `.env.template` | Merged (MR !7) |
| — | `GET /api/health` and the first FastAPI app object, used by Docker, the smoke test and the deploy job | `backend/app/main.py`, `backend/tests/test_health.py` | Merged (MR !7) |
| D1 | `compose-smoke-test` CI job: starts the whole stack from a clean checkout and calls the health endpoint through nginx | `.gitlab-ci.yml` | Merged (MR !8) |
| D2 | `build_and_push` and `deploy` jobs: deploy from `main` with Workload Identity Federation, no stored secret; fails if a container is unhealthy | `.gitlab-ci.yml` | Merged (MR !8, !15); deploys `main` to `creditbridge-vm` |
| B7, P2 | Idempotent Google Cloud setup script: teammates' Vertex AI access, the VM's own service account, WIF limited to this repo's protected `main`, a least-privilege deployer account, static IP, firewall (80 public, SSH only through IAP), the VM. VM startup script generates the MySQL passwords on the VM | `deploy/gcp-setup.sh`, `deploy/vm-startup.sh`, `docs/deployment.md` | Merged (MR !8). Run by John on his project `course-project` |
| D3 | Deployed URL [original deployment URL omitted] (`/api/health` returns ok) | `README.md` | Live since 2026-12-03 (MR !15; John added the URL to the README) |
| E5 | Fairness test: the same syllabus under a community college / regional public / elite private school name, and with 5 synthetic student names, plus a repeat run as a noise control. Reports the mean signed confidence change per school tier, to catch a bias that every single variant would pass | `eval/fairness.py`, `backend/tests/test_fairness.py`, `docs/evaluation.md` (Fairness) | Merged (MR !9, !16). Real run: 189/189 variants kept the same top course and recommendation; no prestige ordering |
| E6 | Threat model: assets, data flow with trust boundaries, every prompt-injection path to the model with its defenses, other threats with status and owner | `docs/threat-model.md` | Merged (MR !10) |
| E7, D8 | Local SAST (Semgrep) over all code: no high or critical findings, one medium explained; full-history gitleaks scan: no leaks | `docs/threat-model.md` | Done (final scan and gitleaks recorded by John, branch `e7-d3-security-readme`) |

## AI sessions I used

All sessions were with Claude Code in this repository; the logs are in `ai_log/`.

| Session | Log | What it was for |
|---|---|---|
| `67ae0801` (Nov 23 – Dec 1) | `ai_log/2026-12-01_18-35-37_67ae0801.md` | Read the project and the P3 deployment guide; wrote B8, D1/D2, the GCP setup script, E5, E6/E7; diagnosed a failed CI job; planned the remaining work |




How I used the AI: I gave it the task list from `schedule.md`. It read
`requirements.md`, the existing matching module and my P3 deployment guide, and
proposed and wrote the code. I decided what to build in which branch, which
steps need my Google Cloud account, and what gets pushed. Things that need
access to my accounts (running the GCP script, signing in to GitLab, the
history secret scan) I ran myself.

## How I checked the AI's work

I did not accept code only because the AI said it worked. Each piece was run
before it was committed:

- **Compose stack.** Started for real on my laptop from a clean state with no
  `.env`, and checked `/api/health`, `/api/docs` and the page through nginx. The
  production compose file was started with locally built images and a throwaway
  `.env`. That included the failure case: no Vertex access, where the app must
  still start and report matching as unavailable.
- **Smoke test.** The CI job's exact commands, run locally 3 times from a clean
  state, all passed. I also checked that the CI image (`docker:27.5-cli`) has
  Compose 2.33 and `wget`, which the job relies on.
- **Tests and lint.** `pytest` (70 tests with all branches merged together) and
  `ruff` passed before each push. I also merged all four branches in a scratch
  worktree to check that they do not conflict.
- **CI file.** Parsed the YAML and listed the jobs and stages. Checked that the
  deploy jobs are skipped, not failed, until the project values are set, so
  `main` stays green.
- **Security.** Ran Semgrep with the Python, Dockerfile, compose, nginx and
  secrets rule sets. Its one finding is explained in the threat model.

Problems the checks caught, which the first version got wrong:

1. **nginx returned 502 right after `docker compose up --wait`.** `--wait`
   only waited for the containers to *start*, not for uvicorn to listen. Fixed
   by adding real health checks to the backend and nginx, and making nginx wait
   for a healthy backend. Without the local run, the CI smoke test would have
   failed at random.
2. **Port 8000 was already in use on my laptop**, so the stack would not start
   on a machine with anything else on that port. Fixed by publishing only
   nginx's port.
3. **Wrong commit email.** The first commit used my GitHub no-reply address,
   but the course credits work by `@wisc.edu` email. I set my university email address for
   this repository and fixed the commit before pushing.
4. **The catalog index is not in Git**, so a production image could never match
   courses. The backend entrypoint now builds it on startup when it is missing.
   If that fails the app still starts, and matching reports itself unavailable.
5. **A CI job failed** on Nov 23 with `Connection reset by peer` while fetching
   the repository. The log showed it failed before any of our code ran (a
   shared-runner network problem), so the fix was to retry the job, not to
   change the code.

What I could not check with the AI alone, and checked or still have to check
myself:

- **The deploy** was checked from outside: `/api/health`
  returns `{"status":"ok"}` and the page loads.
- **The fairness run.** Before the full run (about 50 minutes) I ran one
  syllabus and read every variant by hand. After the run I looked for more than
  pass/fail. Every school tier lowered confidence a little (26 of 63 variants down,
  7 up, against 2 down and 4 up for the repeat control), and the run-to-run noise
  reached the 0.1 threshold. Both are reported in `docs/evaluation.md`. I also
  removed a sentence the AI wrote about how the reviewer screen shows confidence,
  because I had not checked the frontend.

## What I learned

A container that has started is not the same as a service that is ready. The
502 errors after `docker compose up --wait` taught me to write health checks
that test the real endpoint, and to make each service wait for the one it
depends on. Workload Identity Federation was new to me. CI gets a short-lived
token only for a pipeline on this repository's protected `main`, so there is no
key file that could leak or that someone would have to rotate. In the fairness
test I learned that a result is only meaningful next to a baseline. Without the
repeat run, the small drop in confidence for every school name would have
looked like bias, but the model's own noise was about as large. Finally, the AI
was good at writing code and documents, but things outside the repository, like
what the frontend actually shows, I had
to check myself.
