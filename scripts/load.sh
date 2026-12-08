#!/usr/bin/env bash
# Test de charge sur la pile Docker Compose, à travers la gateway.
#   JMeter : USERS étudiants simultanés (défaut 500) qui s'inscrivent, se connectent et lisent le référentiel.
#   hey    : débit brut sur une lecture authentifiée, et sur la connexion.
#
# Usage : ./scripts/load.sh                    500 étudiants, pile lancée puis éteinte par le script
#         USERS=100 RAMP=10 ./scripts/load.sh  charge réduite (CI, poste modeste)
#         SKIP_UP=1 ./scripts/load.sh          suppose la pile déjà démarrée (avec docker-compose.load.yml)
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
USERS="${USERS:-500}" RAMP="${RAMP:-30}" HEY_SECONDS="${HEY_SECONDS:-20}" HEY_CONCURRENCY="${HEY_CONCURRENCY:-50}"
GATEWAY="${GATEWAY:-http://localhost:8080}"
REPORTS="$ROOT/reports/load"; TOOLS="$ROOT/.tools"
JMETER_VERSION=5.6.3
mkdir -p "$REPORTS" "$TOOLS"
if [ -f .env ]; then set -a; . ./.env; set +a; fi
COMPOSE=(docker compose -f docker-compose.yml -f docker-compose.load.yml)

cleanup() {
  status=$?
  [ "$status" -ne 0 ] && "${COMPOSE[@]}" logs --no-color --tail=150 > "$REPORTS/compose-logs.txt" 2>&1 || true
  [ -z "${KEEP_UP:-}" ] && [ -z "${SKIP_UP:-}" ] && "${COMPOSE[@]}" down -v --remove-orphans >/dev/null 2>&1 || true
  exit "$status"
}
trap cleanup EXIT

jmeter_bin() {
  command -v jmeter 2>/dev/null && return
  local dir="$TOOLS/apache-jmeter-$JMETER_VERSION"
  if [ ! -x "$dir/bin/jmeter" ]; then
    echo "==> Téléchargement de JMeter $JMETER_VERSION" >&2
    curl -fsSL "https://archive.apache.org/dist/jmeter/binaries/apache-jmeter-$JMETER_VERSION.tgz" | tar -xz -C "$TOOLS"
  fi
  echo "$dir/bin/jmeter"
}

hey_bin() {
  command -v hey 2>/dev/null && return
  if [ ! -x "$TOOLS/hey" ]; then
    echo "==> Téléchargement de hey" >&2
    curl -fsSL -o "$TOOLS/hey" https://hey-release.s3.us-east-2.amazonaws.com/hey_linux_amd64 && chmod +x "$TOOLS/hey"
  fi
  echo "$TOOLS/hey"
}

wait_for() { # <nom> <url> <code> <secondes>
  local waited=0
  until [ "$(curl -s -o /dev/null -w '%{http_code}' "$2" || true)" = "$3" ]; do
    [ "$waited" -ge "$4" ] && { echo "$1 ne répond pas $3 après ${4}s" >&2; exit 1; }
    sleep 3; waited=$((waited + 3))
  done
}

if [ -z "${SKIP_UP:-}" ]; then
  echo "==> Démarrage de la pile (inscriptions sans vérification d'email)"
  "${COMPOSE[@]}" up -d --build --wait --wait-timeout 900
fi
wait_for "auth via la gateway"    "$GATEWAY/api/auth/ping" 200 180
wait_for "student via la gateway" "$GATEWAY/api/faculties"  401 180

echo "==> JMeter : $USERS étudiants sur ${RAMP}s"
rm -rf "$REPORTS/jmeter" "$REPORTS/results.jtl"
"$(jmeter_bin)" -n -t load-tests/campusconnect.jmx -l "$REPORTS/results.jtl" -e -o "$REPORTS/jmeter" \
  -Jusers="$USERS" -Jramp="$RAMP" -Jrun="$(date +%s)" \
  -Jhost="$(echo "$GATEWAY" | sed -E 's#https?://([^:/]+).*#\1#')" -Jport="$(echo "$GATEWAY" | sed -E 's#.*:([0-9]+).*#\1#')" \
  > "$REPORTS/jmeter.log" 2>&1 || { tail -30 "$REPORTS/jmeter.log" >&2; exit 1; }
python3 load-tests/check_results.py "$REPORTS/results.jtl"

echo "==> hey : lecture authentifiée puis connexion, ${HEY_SECONDS}s à ${HEY_CONCURRENCY} connexions simultanées"
TOKEN=$(curl -fsS -X POST "$GATEWAY/api/auth/login" -H 'Content-Type: application/json' \
  -d "{\"email\":\"${ADMIN_EMAIL:-admin@campusconnect.dev}\",\"password\":\"${ADMIN_PASSWORD:-Admin123!}\"}" \
  | python3 -c 'import json,sys; print(json.load(sys.stdin)["accessToken"])')
HEY="$(hey_bin)"
run_hey() { # <nom> <fichier> <args...>
  local name=$1 out="$REPORTS/$2.txt"; shift 2
  "$HEY" -z "${HEY_SECONDS}s" -c "$HEY_CONCURRENCY" "$@" > "$out"
  python3 - "$name" "$out" <<'PY'
import re, sys
name, path = sys.argv[1:]
text = open(path).read()
rps = re.search(r"Requests/sec:\s+([\d.]+)", text)
p95 = re.search(r"95% in ([\d.]+) secs", text)
codes = {int(c): int(n) for c, n in re.findall(r"\[(\d+)\]\s+(\d+) responses", text)}
total = sum(codes.values()) or 1
errors = sum(n for c, n in codes.items() if c >= 500)
print(f"{name:<24} {rps.group(1) if rps else '?':>9} req/s   p95 {float(p95.group(1))*1000 if p95 else 0:>7.0f} ms   codes {codes}")
sys.exit(1 if errors / total > 0.01 else 0)
PY
}
run_hey "GET /api/faculties" hey-read -H "Authorization: Bearer $TOKEN" "$GATEWAY/api/faculties"
run_hey "POST /api/auth/login" hey-login -m POST -H 'Content-Type: application/json' \
  -d "{\"email\":\"${ADMIN_EMAIL:-admin@campusconnect.dev}\",\"password\":\"${ADMIN_PASSWORD:-Admin123!}\"}" "$GATEWAY/api/auth/login"
echo "Charge supportée : aucun seuil dépassé. Rapport HTML : reports/load/jmeter/index.html"
