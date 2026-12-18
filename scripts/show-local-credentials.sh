#!/usr/bin/env bash
set -Eeuo pipefail
ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"
if [[ ! -f .env ]]; then
  echo "File .env assente. Esegui prima ./scripts/start-local.sh." >&2
  exit 1
fi
read_env_value() { awk -F= -v key="$1" '$1 == key { sub(/^[^=]*=/, ""); print; exit }' .env; }
printf 'Credenziali locali MuseoFlow\n'
printf 'ADMIN    %s    %s\n' "$(read_env_value ADMIN_EMAIL)" "$(read_env_value ADMIN_PASSWORD)"
printf 'OPERATOR %s    %s\n' "$(read_env_value OPERATOR_EMAIL)" "$(read_env_value OPERATOR_PASSWORD)"
printf 'VISITOR  %s    %s\n' "$(read_env_value VISITOR_EMAIL)" "$(read_env_value VISITOR_PASSWORD)"
