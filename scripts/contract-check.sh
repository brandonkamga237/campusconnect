#!/usr/bin/env bash
# Vérification croisée du contrat du jeton : auth-service (Python) émet de vrais jetons,
# student-service (Java) les relit avec sa vraie chaîne de sécurité.
# Usage : ./scripts/contract-check.sh      (sans Docker ni base)
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export CONTRACT_TOKENS_DIR="${CONTRACT_TOKENS_DIR:-$ROOT/contracts/generated}"
rm -rf "$CONTRACT_TOKENS_DIR"

echo "==> Producteur : auth-service respecte les contrats et exporte des jetons"
(cd "$ROOT/authservice" && CONTRACT_EXPORT_DIR="$CONTRACT_TOKENS_DIR" "${PYTHON:-.venv/bin/python}" -m pytest -q -m contract)

echo "==> Consommateur : student-service accepte ces jetons avec les bons droits"
(cd "$ROOT/student-service" && ./mvnw -B -q test -Dtest='*ContractTest')
echo "Contrat respecté des deux côtés."
