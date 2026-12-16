# CreditBridge

CreditBridge helps students and university staff compare transfer courses with the UW–Madison catalog. It highlights matching and missing learning outcomes, cites the syllabus, and records the recommendation alongside the department’s final decision.

**CS639 Final Project** · Team 57 · [John Aradan](docs/aradan.md), [Isaiah Dietrich](docs/ijdietrich.md), [Max Henein](docs/henein.md), and [Jelly Tu](docs/ztu29.md)

[Watch the demo](docs/video/demo.mp4) · [Local setup](#running-it-locally) · [Evaluation results](docs/evaluation.md) · [Architecture](#architecture)

## My contributions

**Jelly Tu** · [@tuzhechen2005](https://github.com/tuzhechen2005) · [Commit history](https://github.com/tuzhechen2005/CS639-FinalProject-CreditBridge/commits/main/?author=tuzhechen2005) · [Engineering notes](docs/ztu29.md)

- Built the [Docker Compose stack](docker-compose.yml) for nginx, FastAPI, and MySQL. Added a health endpoint and [tests](backend/tests/test_health.py) so the team could check that the stack was ready to serve requests.
- Added smoke tests, image builds, and deployment jobs to the [GitLab CI pipeline](.gitlab-ci.yml). Wrote the [Google Cloud setup script](deploy/gcp-setup.sh) so deployments from `main` could use short-lived credentials.
- Built a [fairness test](eval/fairness.py) that varied school and student names across 21 syllabi. All [189 comparisons](docs/evaluation.md) kept the same top course and recommendation. Confidence scores varied.
- Wrote the [threat model](docs/threat-model.md), tracing how untrusted text could reach the model and documenting the security scan findings.

## How the review works

- **Students** submit a course, see the suggested match, and get an answer.
- **Registrar staff** triage the queue: forward a request to the owning
  department, or send it back to the student for more information.
- **Department approvers** make the decision, and can save it as precedent so
  the next student asking about the same course gets an answer immediately.
- **Administrators** oversee the catalog, review AI output that tripped a
  guardrail, retire saved rules, and read the audit log.

## Architecture

```mermaid
flowchart LR
    B["Browser<br/>React + TypeScript"] -->|"/api/*"| N["nginx"]
    N --> F["FastAPI backend"]
    F --> DB[("MySQL 8.4<br/>9 tables")]
    F --> M["matching module<br/>app/matching/"]
    M -->|"embed syllabus"| V1["Vertex AI<br/>text embeddings"]
    M -->|"top 8 candidates"| IDX[("catalog index<br/>138 COMP SCI courses")]
    M -->|"structured output"| V2["Vertex AI<br/>Gemini"]
    IDX -.->|"scraped from"| G["guide.wisc.edu"]

    style B fill:#e8f0fe
    style F fill:#e6f4ea
    style M fill:#fef7e0
```

The browser never holds model credentials. Every model call is made by the
backend, through the single entry point `match_course()` in
`backend/app/matching/service.py`; `backend/app/services/matching.py` is the only
module in the application that calls it.

## Running it locally

You need Docker and Docker Compose. Nothing else — no Google Cloud account, no
API key, no `.env` file.

```bash
git clone https://github.com/tuzhechen2005/CS639-FinalProject-CreditBridge.git
cd CS639-FinalProject-CreditBridge
docker compose up --build
```

Then open **<http://localhost:8080>**. The API documentation is at
<http://localhost:8080/api/docs>.

On a fresh clone the model is **mocked** (`MODEL_PROVIDER=mock`), so matching
returns a fixed result and makes no network calls. The whole workflow is
clickable this way. To use the real model instead, copy `.env.template` to
`.env`, set `MODEL_PROVIDER=vertex` and `GOOGLE_CLOUD_PROJECT`, then:

```bash
docker compose -f docker-compose.yml -f docker-compose.vertex.yml up --build
```

### Demo accounts

The database seeds itself on first boot. Every account below is **synthetic** —
no row in this application corresponds to a real person. The password is
`demo-password-change-me` unless `SEED_PASSWORD` is set.

| Email | Role | What they see |
|---|---|---|
| `student@example.edu` | student | Their own requests only |
| `student2@example.edu` | student | A second student, for testing isolation |
| `staff@example.edu` | staff | The registrar triage queue |
| `department@example.edu` | department | The COMP SCI approval queue |
| `admin@example.edu` | admin | Catalog, flagged AI output, rules, audit log |

### Tests and linting

```bash
(cd backend && pip install -r requirements.txt && pytest tests/ -q)
ruff check backend
(cd frontend && npm ci && npm run build)
```

## Data sources

| Data | Source | How it was obtained |
|---|---|---|
| UW–Madison COMP SCI catalog (138 courses) | [guide.wisc.edu](https://guide.wisc.edu) | Scraped by `backend/app/matching/catalog/scrape_guide.py`; stored at `backend/app/matching/catalog/data/comp_sci.json` with its `retrieved_at` timestamp. Public course descriptions. |
| Ground-truth equivalency pairs (21) | Public transfer-equivalency databases (Transferology and institutional transfer guides) | Collected by hand with the source cited per pair; used in `eval/` to score the matcher. |
| Student records, names, syllabi | **None — all synthetic** | The project stores no real personal data (requirements.md, T4). Demo accounts and student ids such as `S-20931` are invented. |

## Credits

Built for COMP SCI 639, Fall 2026, by:

- **John Aradan** — AI matching pipeline, retrieval, catalog
  scraper, evaluation set and scoring
- **Max Henein** — data model, authentication and access
  control, the API, the audit log and equivalency rules
- **Isaiah Dietrich** — React frontend, all screens,
  design system
- **Jelly Tu** — Docker, CI/CD, deployment, threat model,
  fairness testing

Third-party software: [FastAPI](https://fastapi.tiangolo.com),
[SQLAlchemy](https://www.sqlalchemy.org), [Pydantic](https://docs.pydantic.dev),
[argon2-cffi](https://argon2-cffi.readthedocs.io), [React](https://react.dev),
[Vite](https://vite.dev), [Tailwind CSS](https://tailwindcss.com),
[nginx](https://nginx.org), [MySQL](https://www.mysql.com), and Google
[Vertex AI](https://cloud.google.com/vertex-ai) for embeddings and Gemini.

The team used Claude Code during development and documented how each member verified the results in the engineering notes linked above.

## Project documents

| Document | What it covers |
|---|---|
| [docs/proposal.md](docs/proposal.md) | The original plan and user research |
| [docs/spec.md](docs/spec.md) | Stack, data model, API, screens, AI pipeline, acceptance criteria |
| [docs/evaluation.md](docs/evaluation.md) | How the matcher scores, what failed, and the fairness test |
| [docs/threat-model.md](docs/threat-model.md) | Data flows, trust boundaries, prompt-injection paths |
| [docs/deployment.md](docs/deployment.md) | How the VM and the CI deploy job are set up |
| [schedule.md](schedule.md) | Who owns what, and what is done |
