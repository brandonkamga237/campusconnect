#!/usr/bin/env bash
# Test de bout en bout : inscription, vérification par email, connexion, administration, référentiel académique
# et déconnexion, joués par la collection Postman à travers la gateway, sur la vraie pile Docker Compose.
#
# Usage : ./scripts/e2e.sh            lance la pile, joue la collection, éteint la pile
#         KEEP_UP=1 ./scripts/e2e.sh  laisse la pile allumée (pour déboguer)
#         SKIP_UP=1 ./scripts/e2e.sh  suppose la pile déjà démarrée
# Le dossier « reconnaissance faciale » est exclu : il demande une vraie photo (voir README).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
COLLECTION=CampusConnect.postman_collection.json
REPORTS="$ROOT/reports"
mkdir -p "$REPORTS"

if [ -f .env ]; then set -a; . ./.env; set +a; fi

cleanup() {
  status=$?
  if [ "$status" -ne 0 ]; then
    docker compose ps -a > "$REPORTS/compose-ps.txt" 2>&1 || true
    docker compose logs --no-color --tail=200 > "$REPORTS/compose-logs.txt" 2>&1 || true
    echo "Échec : état et logs des conteneurs dans reports/" >&2
  fi
  if [ -z "${KEEP_UP:-}" ] && [ -z "${SKIP_UP:-}" ]; then docker compose down -v --remove-orphans >/dev/null 2>&1 || true; fi
  exit "$status"
}
trap cleanup EXIT

wait_for() { # <nom> <url> <code attendu> <secondes> [jeton]
  local waited=0
  until [ "$(curl -s -o /dev/null -w '%{http_code}' ${5:+-H "Authorization: Bearer $5"} "$2" || true)" = "$3" ]; do
    [ "$waited" -ge "$4" ] && { echo "$1 ne répond pas $3 sur $2 après ${4}s" >&2; exit 1; }
    sleep 3; waited=$((waited + 3))
  done
  echo "ok  $1"
}

if [ -z "${SKIP_UP:-}" ]; then
  echo "==> Démarrage de la pile"
  # Le chargement de démonstration est joué à la fin, pour ne pas se mêler aux tests.
  docker compose up -d --build --wait --wait-timeout 900 --scale seed=0
fi

echo "==> Attente des routes de la gateway (découverte Eureka)"
wait_for "auth via la gateway"    "http://localhost:8080/api/auth/ping" 200 180
# Un 401 ne prouve rien : la gateway le renvoie sans avoir trouvé le service. On exige une vraie réponse.
token="$(curl -fsS http://localhost:8080/api/auth/login -H 'Content-Type: application/json' \
  -d "{\"email\":\"${ADMIN_EMAIL:-admin@campusconnect.dev}\",\"password\":\"${ADMIN_PASSWORD:-Admin123!}\"}" |
  python3 -c 'import json, sys; print(json.load(sys.stdin)["accessToken"])')"
wait_for "student via la gateway" "http://localhost:8080/api/faculties"  200 180 "$token"
# Les métriques passent par la configuration centralisée : seul un test sur la pile réelle le vérifie.
wait_for "métriques de student"   "http://localhost:8083/actuator/prometheus" 200 60

folders=()
while IFS= read -r name; do folders+=(--folder "$name"); done < <(
  python3 - "$COLLECTION" <<'PY'
import json, sys
for item in json.load(open(sys.argv[1]))["item"]:
    if "reconnaissance faciale" not in item["name"]:
        print(item["name"])
PY
)

echo "==> Collection Postman (Newman)"
NEWMAN=(newman)
command -v newman >/dev/null || NEWMAN=(npx --yes newman@6)
"${NEWMAN[@]}" run "$COLLECTION" "${folders[@]}" \
  --reporters cli,junit --reporter-junit-export "$REPORTS/e2e-newman.xml" \
  --timeout-request 20000 --color on
echo "==> Parcours campus (événements entre les services)"
python3 scripts/campus-flow.py
echo "==> Données de démonstration (service seed)"
docker compose run --rm --no-deps seed
echo "Parcours complet réussi."
