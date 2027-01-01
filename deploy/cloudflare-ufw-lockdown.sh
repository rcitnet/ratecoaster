#!/usr/bin/env bash
# Restrict UFW ports 80 and 443 to official Cloudflare IP ranges while keeping
# SSH (port 22) intact.
#
# IMPORTANT: Run this ONLY AFTER ALL sites hosted on Caddy are proxied through
# Cloudflare (orange cloud ON) and verified working over HTTPS:
#   - ratecoaster.net, www.ratecoaster.net
#   - magicmeter.net, www.magicmeter.net
#   - thrumly.work, www.thrumly.work, api.thrumly.work
#   - cunha.life, www.cunha.life (already on Cloudflare)
#   - lusion.me, www.lusion.me (already on Cloudflare)
#   - tinyelusions.com, www.tinyelusions.com (already on Cloudflare)
#
# Usage:
#   sudo bash deploy/cloudflare-ufw-lockdown.sh           # dry run (default)
#   sudo bash deploy/cloudflare-ufw-lockdown.sh --apply   # apply UFW rules
set -euo pipefail

APPLY=0
if [ "${1:-}" = "--apply" ]; then
  APPLY=1
fi

echo "==> Fetching official Cloudflare IPv4 and IPv6 ranges"
CF_V4=$(curl -fsS https://www.cloudflare.com/ips-v4)
CF_V6=$(curl -fsS https://www.cloudflare.com/ips-v6)

V4_COUNT=$(printf '%s\n' "$CF_V4" | grep -cE '^[0-9.]+/[0-9]+$')
V6_COUNT=$(printf '%s\n' "$CF_V6" | grep -cE '^[0-9a-fA-F:]+/[0-9]+$')

if [ "$V4_COUNT" -lt 10 ] || [ "$V6_COUNT" -lt 5 ]; then
  echo "Refusing to proceed: unexpected Cloudflare IP list counts (v4=$V4_COUNT, v6=$V6_COUNT)." >&2
  exit 1
fi

echo "Found $V4_COUNT IPv4 CIDRs and $V6_COUNT IPv6 CIDRs."

if [ "$APPLY" -eq 0 ]; then
  echo
  echo "[DRY RUN] Would add allow rules for ports 80,443/tcp from all Cloudflare CIDRs,"
  echo "and then remove the open 'Anywhere' rules for 80/tcp and 443/tcp (leaving OpenSSH untouched)."
  echo
  echo "Re-run with --apply once all 6 Caddy domains are confirmed proxied through Cloudflare."
  exit 0
fi

if [ "$(id -u)" -ne 0 ]; then
  echo "Run with sudo when passing --apply." >&2
  exit 1
fi

echo "==> Ensuring OpenSSH stays allowed"
ufw allow OpenSSH

echo "==> Allowing HTTP/HTTPS from Cloudflare IPv4 & IPv6 ranges"
for cidr in $CF_V4 $CF_V6; do
  ufw allow proto tcp from "$cidr" to any port 80,443 comment "Cloudflare"
done

echo "==> Removing public Anywhere rules for ports 80 and 443"
ufw delete allow 80/tcp || true
ufw delete allow 443/tcp || true

echo "==> Reloading UFW"
ufw reload
ufw status numbered
