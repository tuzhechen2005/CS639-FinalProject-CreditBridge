# Deployment

CreditBridge runs on one Google Compute Engine VM with `docker compose`
(nginx, FastAPI, MySQL). A GitLab CI job deploys every merge to `main`. The job
holds no stored secret: it signs in to Google Cloud through Workload Identity
Federation (requirements T6).

```
merge to main ──► build_and_push ──► GitLab Container Registry (backend, nginx images)
                       │
                       ▼
                    deploy ── GitLab ID token ──► Workload Identity Federation
                       │                          (accepts only this repo's protected main)
                       │                                   │
                       │                       acts as gitlab-deployer SA
                       ▼                                   │
          gcloud compute ssh --tunnel-through-iap ◄────────┘
                       │
                       ▼
     creditbridge-vm  /srv/app: docker compose pull && up --wait
     ├─ nginx :80  (only public port)
     ├─ backend    ── creditbridge-vm SA (metadata server) ──► Vertex AI (Gemini, embeddings)
     └─ mysql      (named volume mysql_data)
```

| What | Where it lives | Secret? |
|---|---|---|
| Project ID and number | `.gitlab-ci.yml` → `variables:` | No |
| MySQL passwords | `/srv/app/.env` on the VM, generated there on first boot by `deploy/vm-startup.sh` | Yes, never leaves the VM |
| Vertex AI credentials | The VM's attached service account `creditbridge-vm` | No key file exists |
| Deploy credentials | Short-lived token per job, exchanged through Workload Identity Federation | No key file exists |
| Registry pull credential | The job's own `CI_REGISTRY_PASSWORD`, valid only while the job runs | Yes, passed over stdin, logged out after |

## One-time setup (project owner)

1. **Credit and project.** Redeem the course GCP coupon and create a project
   linked to the education billing account (P3 deployment guide, Part 1).
2. **Run the setup script** from the repository root on your laptop:

   ```bash
   gcloud auth login
   bash deploy/gcp-setup.sh <project-id> <teammate-google-account> ...
   ```

   Pass the Google accounts your teammates use for Google Cloud (often their
   `@wisc.edu` address, but whichever account they sign in to `gcloud` with).
   The script can be run again at any time, for example to add a teammate. It:
   - enables the APIs;
   - gives each teammate Vertex AI access (`roles/aiplatform.user`) — schedule B7;
   - creates the VM's service account `creditbridge-vm` with Vertex AI access;
   - creates the Workload Identity pool `gitlab`, accepting tokens only from
     `cdis/cs/courses/aicoding/fa26/student-repos/final-project/project-57-final-project-1`
     on the protected branch `main`, and the `gitlab-deployer` service account
     (OS Login admin, IAP tunnel, compute viewer, and use of `creditbridge-vm`);
   - reserves the static IP `creditbridge-ip`, opens port 80, allows SSH only
     from Google's IAP range, and creates `creditbridge-vm` (e2-medium, Ubuntu 24.04).
3. **Paste the two printed values** into the top of `.gitlab-ci.yml` and merge
   that through a merge request:

   ```yaml
   GCP_PROJECT_ID: "<project-id>"
   GCP_PROJECT_NUMBER: "<project-number>"
   ```

   Until these are set, `build_and_push` and `deploy` are skipped (not failed).
4. **Wait 2–3 minutes** after creating the VM before the first deploy: its
   startup script installs Docker and writes `/srv/app/.env`.

## Every deploy

Merge to `main`. The pipeline builds both images, tags them with the commit
SHA, and the `deploy` job runs `docker compose up --wait` on the VM, then checks
`http://localhost/api/health` there. The job fails if any container does not
become healthy.

Check it yourself: `curl http://<static-ip>/api/health` → `{"status":"ok"}`.

On the first start with a real model the backend builds the catalog index with
Vertex AI embeddings (a few seconds). If that fails, the app still starts and
matching reports itself unavailable; see the backend logs:

```bash
gcloud compute ssh creditbridge-vm --zone us-central1-a --tunnel-through-iap \
  --command "cd /srv/app && sudo docker compose logs --tail=50 backend"
```

## Local use of the real model (teammates)

After the setup script has granted you access:

```bash
gcloud auth application-default login
gcloud auth application-default set-quota-project <project-id>
cp .env.template .env      # then set MODEL_PROVIDER=vertex and GOOGLE_CLOUD_PROJECT=<project-id>
docker compose -f docker-compose.yml -f docker-compose.vertex.yml up --build
```

Or, without Docker, from `backend/`:
`GOOGLE_CLOUD_PROJECT=<project-id> python -m app.matching.catalog.load_catalog comp_sci`.

## Cost

An e2-medium costs about $0.03 an hour (about $0.80 a day) while running; a
stopped VM still pays a little for its disk and static IP. Vertex AI calls for
Gemini Flash cost a fraction of a cent each. The same $50 credit has to last
through the expo on **Dec 11**, so stop the VM on days nobody needs it
(**Compute Engine → VM instances → Stop**) and start it again before a deploy.
It must be running at the Dec 8 deadline and through the expo.

## When the pipeline fails

- `build_and_push` fails pulling an image (`toomanyrequests`, timeouts): the
  shared runner is busy. Retry the job once or twice; do not push empty commits.
- `deploy` fails at `gcloud auth login` with a permission error: the Workload
  Identity condition did not match. Check that the job ran on `main`, that
  `main` is protected, and that `GCP_PROJECT_NUMBER` is the number, not the ID.
- `deploy` fails at `gcloud compute ssh`: is the VM running? Did the setup
  script finish the `serviceAccountUser` and firewall steps?
- `deploy` fails at `docker compose up --wait`: a container is unhealthy. Read
  its logs with the command above.

## After the course

When course staff say the deployment can be shut down, delete the VM and
release the static IP so nothing keeps billing:

```bash
gcloud compute instances delete creditbridge-vm --zone us-central1-a
gcloud compute addresses delete creditbridge-ip --region us-central1
```
