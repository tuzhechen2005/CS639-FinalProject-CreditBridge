#!/bin/bash
# Startup script for the CreditBridge VM (runs as root on every boot; set by gcp-setup.sh).
# Installs Docker once and, on the first boot only, writes /srv/app/.env with random
# MySQL passwords. The passwords are generated on the VM and never leave it.
set -euo pipefail

if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
fi

mkdir -p /srv/app
if [ ! -f /srv/app/.env ]; then
  project=$(curl -fsS -H 'Metadata-Flavor: Google' \
    http://metadata.google.internal/computeMetadata/v1/project/project-id)
  umask 077
  cat > /srv/app/.env <<EOF
MYSQL_ROOT_PASSWORD=$(openssl rand -hex 16)
MYSQL_PASSWORD=$(openssl rand -hex 16)
GOOGLE_CLOUD_PROJECT=${project}
GOOGLE_CLOUD_LOCATION=us-central1
EOF
fi
