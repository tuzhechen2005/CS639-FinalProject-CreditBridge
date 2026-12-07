# CreditBridge — AI-assisted transfer credit evaluation

**Live application: <http://localhost:8080/>**. Deployed from `main` by the GitLab
CI `deploy` job to a Google Cloud VM (see [docs/deployment.md](docs/deployment.md)).
It stays up through the Dec 11 expo.

## What it does, and for whom

A student transferring to UW–Madison has taken a course somewhere else and wants
to know whether it counts here. Today that means emailing a syllabus to the
registrar and waiting, often for weeks, while a person reads it against a course
catalog by hand.

CreditBridge does the reading first. A student pastes the syllabus of the course
they took; the application pulls the learning outcomes out of it, retrieves the
UW courses that look closest, and produces a short, cited comparison: which
outcomes line up, which are missing, how confident it is, and what it recommends.
That comparison then travels through the people who actually decide — registrar
staff triage it, and a department approver accepts or rejects it.

**The AI never decides anything.** It produces a suggestion with its reasoning
attached, and a person signs off. Every suggestion and every human decision is
written to an audit log side by side, so an override is visible as an override.

Three kinds of user:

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
git clone https://git.doit.wisc.edu/cdis/cs/courses/aicoding/fa26/student-repos/final-project/project-57-final-project-1.git
cd project-57-final-project-1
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
cd backend && pip install -r requirements.txt
pytest tests/ -q          # 114 tests; model mocked, no MySQL needed
ruff check backend        # from the repository root
cd frontend && npm ci && npm run build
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

AI assistance: every Claude Code session in this repository is logged under
`ai_log/`, and each member's `docs/<netid>.md` describes what they
used it for and how they checked its work.

## Project documents

| Document | What it covers |
|---|---|
| [docs/proposal.md](docs/proposal.md) | The original plan and user research |
| [docs/spec.md](docs/spec.md) | Stack, data model, API, screens, AI pipeline, acceptance criteria |
| [docs/evaluation.md](docs/evaluation.md) | How the matcher scores, what failed, and the fairness test |
| [docs/threat-model.md](docs/threat-model.md) | Data flows, trust boundaries, prompt-injection paths |
| [docs/deployment.md](docs/deployment.md) | How the VM and the CI deploy job are set up |
| [schedule.md](schedule.md) | Who owns what, and what is done |
