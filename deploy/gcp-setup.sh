#!/bin/bash
# One-time Google Cloud setup for CreditBridge. Run from the repository root by the
# owner of the GCP project, after `gcloud auth login`:
#
#   bash deploy/gcp-setup.sh <project-id> [teammate-google-account ...]
#
# It is safe to run again: every step skips what already exists. It creates:
#   1. Vertex AI access for each teammate account given (schedule B7).
#   2. creditbridge-vm: the VM's own service account, allowed to call Vertex AI.
#   3. Workload Identity Federation so the GitLab deploy job, and only a job on this
#      repository's protected `main` branch, can act as gitlab-deployer. No key file
#      and no stored CI secret (requirements T6).
#   4. A static IP, firewall rules and the VM (e2-medium, Ubuntu 24.04, OS Login).
# At the end it prints the two values to paste into .gitlab-ci.yml.
set -euo pipefail

PROJECT_ID=${1:?usage: bash deploy/gcp-setup.sh <project-id> [teammate-google-account ...]}
shift
MEMBERS=("$@")

GITLAB_HOST=git.doit.wisc.edu
GITLAB_PROJECT=cdis/cs/courses/aicoding/fa26/student-repos/final-project/project-57-final-project-1
REGION=us-central1
ZONE=us-central1-a
VM=creditbridge-vm
VM_SA=creditbridge-vm@$PROJECT_ID.iam.gserviceaccount.com
DEPLOY_SA=gitlab-deployer@$PROJECT_ID.iam.gserviceaccount.com
IP_NAME=creditbridge-ip

gcloud config set project "$PROJECT_ID"
PROJECT_NUMBER=$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')

# A new service account can take a minute to become usable, so retry IAM grants.
retry() { for _ in $(seq 12); do "$@" && return; echo "  not ready yet, retrying in 10s..."; sleep 10; done; return 1; }
grant_project() { retry gcloud projects add-iam-policy-binding "$PROJECT_ID" --member="$1" --role="$2" --condition=None --format=none; }
ensure_sa() { gcloud iam service-accounts describe "$1@$PROJECT_ID.iam.gserviceaccount.com" >/dev/null 2>&1 \
  || gcloud iam service-accounts create "$1" --display-name="$2"; }

echo "== APIs"
gcloud services enable compute.googleapis.com aiplatform.googleapis.com iam.googleapis.com \
  iamcredentials.googleapis.com sts.googleapis.com iap.googleapis.com oslogin.googleapis.com

echo "== Vertex AI access for teammates"
for member in "${MEMBERS[@]}"; do
  grant_project "user:$member" roles/aiplatform.user
  # lets `gcloud auth application-default set-quota-project` bill calls to this project
  grant_project "user:$member" roles/serviceusage.serviceUsageConsumer
done

echo "== VM service account (calls Vertex AI)"
ensure_sa creditbridge-vm "CreditBridge VM"
grant_project "serviceAccount:$VM_SA" roles/aiplatform.user
grant_project "serviceAccount:$VM_SA" roles/logging.logWriter

echo "== Workload Identity Federation for the GitLab deploy job"
gcloud iam workload-identity-pools describe gitlab --location=global >/dev/null 2>&1 \
  || gcloud iam workload-identity-pools create gitlab --location=global
gcloud iam workload-identity-pools providers describe gitlab --location=global --workload-identity-pool=gitlab >/dev/null 2>&1 \
  || gcloud iam workload-identity-pools providers create-oidc gitlab --location=global --workload-identity-pool=gitlab \
    --issuer-uri="https://$GITLAB_HOST/" --allowed-audiences="https://$GITLAB_HOST" \
    --attribute-mapping='google.subject=assertion.project_id + ":" + assertion.ref,attribute.project_path=assertion.project_path' \
    --attribute-condition="assertion.project_path == '$GITLAB_PROJECT' && assertion.ref == 'main' && assertion.ref_protected == 'true'"

ensure_sa gitlab-deployer "GitLab deploy job"
for role in compute.osAdminLogin iap.tunnelResourceAccessor compute.viewer; do
  grant_project "serviceAccount:$DEPLOY_SA" "roles/$role"
done
# OS Login to a VM that runs as a service account also needs permission to use that account.
retry gcloud iam service-accounts add-iam-policy-binding "$VM_SA" --format=none \
  --member="serviceAccount:$DEPLOY_SA" --role=roles/iam.serviceAccountUser
retry gcloud iam service-accounts add-iam-policy-binding "$DEPLOY_SA" --format=none \
  --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/$PROJECT_NUMBER/locations/global/workloadIdentityPools/gitlab/attribute.project_path/$GITLAB_PROJECT"

echo "== Network"
gcloud compute addresses describe "$IP_NAME" --region="$REGION" >/dev/null 2>&1 \
  || gcloud compute addresses create "$IP_NAME" --region="$REGION"
IP=$(gcloud compute addresses describe "$IP_NAME" --region="$REGION" --format='value(address)')
gcloud compute firewall-rules describe creditbridge-allow-http >/dev/null 2>&1 \
  || gcloud compute firewall-rules create creditbridge-allow-http --network=default \
    --allow=tcp:80 --target-tags=creditbridge --source-ranges=0.0.0.0/0
# SSH only through Google's IAP proxy (the deploy job uses --tunnel-through-iap).
gcloud compute firewall-rules describe creditbridge-allow-iap-ssh >/dev/null 2>&1 \
  || gcloud compute firewall-rules create creditbridge-allow-iap-ssh --network=default \
    --allow=tcp:22 --target-tags=creditbridge --source-ranges=35.235.240.0/20

echo "== VM"
gcloud compute instances describe "$VM" --zone="$ZONE" >/dev/null 2>&1 \
  || gcloud compute instances create "$VM" --zone="$ZONE" \
    --machine-type=e2-medium --image-family=ubuntu-2404-lts-amd64 --image-project=ubuntu-os-cloud \
    --boot-disk-size=20GB --address="$IP" --tags=creditbridge \
    --service-account="$VM_SA" --scopes=cloud-platform \
    --metadata=enable-oslogin=TRUE --metadata-from-file=startup-script=deploy/vm-startup.sh

cat <<EOF

Done. Paste these into the top-level variables of .gitlab-ci.yml (they are not secret):

  GCP_PROJECT_ID: "$PROJECT_ID"
  GCP_PROJECT_NUMBER: "$PROJECT_NUMBER"

The app will be at http://$IP/ after the first deploy from main.
The VM installs Docker on first boot (2-3 minutes) before the first deploy can succeed.
EOF
