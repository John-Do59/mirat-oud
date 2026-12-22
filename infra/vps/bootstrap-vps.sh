#!/usr/bin/env bash
# =============================================================================
# Mir'at Oud — OVH VPS Hardening & Docker Bootstrap (Ubuntu 24.04 / 26.04 LTS)
# =============================================================================
# Safety invariants:
#   - Refuses to disable SSH password login unless /home/deploy/.ssh/authorized_keys
#     exists and is non-empty (prevents accidental lockout!).
#   - Installs Docker Engine + Compose v2 from official Docker repo.
#   - Configures Fail2ban (systemd backend), UFW (Cloudflare-only 80/443 + SSH),
#     unattended security upgrades, and /opt/mirat-oud directory with acme.json (600).
#
# Prerequisites:
#   1. You have already created user `deploy` and verified SSH key login:
#      ssh -i ~/.ssh/id_ed25519_miratoud deploy@<IP_VPS>
#   2. Repository is cloned or infra/vps/ copied on the VPS.
#
# Usage:
#   sudo bash infra/vps/bootstrap-vps.sh
# =============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEPLOY_USER="${DEPLOY_USER:-deploy}"
DEPLOY_DIR="${DEPLOY_DIR:-/opt/mirat-oud}"

if [[ "${EUID}" -ne 0 ]]; then
  echo "Error: run this script with sudo." >&2
  exit 1
fi

if ! id "${DEPLOY_USER}" >/dev/null 2>&1; then
  echo "Error: user '${DEPLOY_USER}' does not exist yet. Create it and copy your SSH key first." >&2
  exit 1
fi

AUTH_KEYS="/home/${DEPLOY_USER}/.ssh/authorized_keys"
if [[ ! -s "${AUTH_KEYS}" ]]; then
  echo "SAFETY ABORT: ${AUTH_KEYS} is missing or empty!" >&2
  echo "Copy your SSH public key to ${AUTH_KEYS} and test key login before running this script." >&2
  exit 1
fi

echo "[1/6] Updating system packages & installing security tools..."
apt-get update -y
apt-get upgrade -y
apt-get install -y --no-install-recommends \
  ca-certificates curl git ufw fail2ban unattended-upgrades rsync

echo "[2/6] Enabling automatic unattended security upgrades..."
cat > /etc/apt/apt.conf.d/20auto-upgrades << 'EOF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT::Periodic::AutocleanInterval "7";
EOF
systemctl enable --now unattended-upgrades

echo "[3/6] Hardening SSH (key-only authentication, root login disabled)..."
install -m 644 "${SCRIPT_DIR}/99-miratoud-ssh-hardening.conf" /etc/ssh/sshd_config.d/99-miratoud-hardening.conf
sshd -t
systemctl restart ssh

echo "[4/6] Configuring Fail2ban (systemd backend + UFW banaction)..."
install -m 644 "${SCRIPT_DIR}/jail.local" /etc/fail2ban/jail.local
systemctl enable --now fail2ban
systemctl restart fail2ban
fail2ban-client status sshd || true

echo "[5/6] Configuring UFW firewall (SSH rate-limited + Cloudflare-only 80/443)..."
bash "${SCRIPT_DIR}/setup-ufw-cloudflare.sh"

echo "[6/6] Installing Docker Engine + Compose v2 & preparing ${DEPLOY_DIR}..."
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
fi
usermod -aG docker "${DEPLOY_USER}"
systemctl enable --now docker

mkdir -p "${DEPLOY_DIR}/infra/traefik/acme" \
         "${DEPLOY_DIR}/services/ml-pipeline/data/gold" \
         "${DEPLOY_DIR}/services/ml-pipeline/models"

touch "${DEPLOY_DIR}/infra/traefik/acme/acme.json"
chmod 600 "${DEPLOY_DIR}/infra/traefik/acme/acme.json"
chown -R "${DEPLOY_USER}:${DEPLOY_USER}" "${DEPLOY_DIR}"

echo ""
echo "====================================================================="
echo "VPS hardening & Docker bootstrap completed successfully!"
echo "Next steps:"
echo "  1. Keep this terminal open and test SSH key login in a NEW terminal."
echo "  2. Copy .env.prod (chmod 600), mirat_oud.duckdb & models/ to ${DEPLOY_DIR}."
echo "  3. Start production stack:"
echo "     cd ${DEPLOY_DIR} && docker compose -f docker-compose.prod.yml --env-file .env.prod up -d"
echo "====================================================================="
