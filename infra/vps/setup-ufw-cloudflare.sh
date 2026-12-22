#!/usr/bin/env bash
# =============================================================================
# Mir'at Oud — UFW Firewall Setup (SSH rate-limited + 80/443 Cloudflare-only)
# =============================================================================
# Restricts HTTP/HTTPS (80/443) to official Cloudflare IPv4 & IPv6 ranges so
# attackers cannot bypass Cloudflare WAF/DDoS by hitting the VPS IP directly.
#
# Usage:
#   sudo bash infra/vps/setup-ufw-cloudflare.sh
#   sudo bash infra/vps/setup-ufw-cloudflare.sh --public-http   # fallback without Cloudflare proxy
# =============================================================================

set -euo pipefail

PUBLIC_HTTP=false
if [[ "${1:-}" == "--public-http" ]]; then
  PUBLIC_HTTP=true
fi

if [[ "${EUID}" -ne 0 ]]; then
  echo "Error: run this script with sudo." >&2
  exit 1
fi

echo "[1/4] Setting strict UFW default policies..."
ufw --force reset
ufw default deny incoming
ufw default allow outgoing

echo "[2/4] Allowing SSH (port 22/tcp, protected by Fail2ban aggressive mode + key-only auth)..."
ufw allow 22/tcp comment "SSH"

if [[ "${PUBLIC_HTTP}" == "true" ]]; then
  echo "[3/4] Allowing public HTTP/HTTPS (80/443) — direct Traefik mode..."
  ufw allow 80/tcp comment "Traefik HTTP"
  ufw allow 443/tcp comment "Traefik HTTPS"
else
  echo "[3/4] Fetching official Cloudflare IPv4 & IPv6 ranges..."
  CF_IPV4=$(curl -fsSL --max-time 15 https://www.cloudflare.com/ips-v4)
  CF_IPV6=$(curl -fsSL --max-time 15 https://www.cloudflare.com/ips-v6)

  if [[ -z "${CF_IPV4}" || -z "${CF_IPV6}" ]]; then
    echo "Error: failed to fetch Cloudflare IP lists. Aborting before enabling UFW." >&2
    exit 1
  fi

  while IFS= read -r cidr; do
    [[ -z "${cidr}" ]] && continue
    ufw allow proto tcp from "${cidr}" to any port 80,443 comment "Cloudflare IPv4"
  done <<< "${CF_IPV4}"

  while IFS= read -r cidr; do
    [[ -z "${cidr}" ]] && continue
    ufw allow proto tcp from "${cidr}" to any port 80,443 comment "Cloudflare IPv6"
  done <<< "${CF_IPV6}"
fi

echo "[4/4] Enabling UFW..."
ufw --force enable
ufw status verbose
