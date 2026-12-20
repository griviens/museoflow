#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"
umask 077

if [[ ! -f .env ]]; then
  cp .env.example .env
  echo "Creato .env locale dal modello sicuro."
fi

read_env_value() {
  awk -F= -v key="$1" '$1 == key { sub(/^[^=]*=/, ""); print; exit }' .env
}

set_if_empty() {
  local key="$1" value="$2" current
  current="$(read_env_value "$key")"
  if [[ -n "$current" ]]; then return; fi
  local temp_file
  temp_file="$(mktemp)"
  awk -F= -v key="$key" -v value="$value" '
    BEGIN { OFS = "="; found = 0 }
    $1 == key { $0 = key "=" value; found = 1 }
    { print }
    END { if (!found) print key, value }
  ' .env > "$temp_file"
  cat "$temp_file" > .env
  rm -f "$temp_file"
}

random_secret() { openssl rand -hex 24; }
random_password() { printf 'MF-%s!' "$(openssl rand -hex 12)"; }

set_if_empty POSTGRES_USER museoflow
set_if_empty POSTGRES_PASSWORD "$(random_secret)"
set_if_empty POSTGRES_DB museoflow
set_if_empty APP_PORT 3000
set_if_empty APP_ENV local
set_if_empty SWAGGER_ENABLED true
set_if_empty JWT_ACCESS_SECRET "$(random_secret)"
set_if_empty QR_HMAC_SECRET "$(random_secret)"
set_if_empty JWT_ISSUER museoflow
set_if_empty JWT_AUDIENCE museoflow-api
set_if_empty ADMIN_EMAIL admin@localhost.it
set_if_empty ADMIN_DISPLAY_NAME "Amministratore MuseoFlow"
set_if_empty ADMIN_PASSWORD "$(random_password)"
set_if_empty OPERATOR_EMAIL operator@localhost.it
set_if_empty OPERATOR_DISPLAY_NAME "Operatore MuseoFlow"
set_if_empty OPERATOR_PASSWORD "$(random_password)"
set_if_empty VISITOR_EMAIL visitor@localhost.it
set_if_empty VISITOR_DISPLAY_NAME "Visitatore MuseoFlow"
set_if_empty VISITOR_PASSWORD "$(random_password)"
chmod 600 .env

printf '\nAvvio MuseoFlow. Le credenziali locali vengono conservate in .env.\n\n'
docker compose up --build -d --wait --wait-timeout 180
docker compose run --rm backend npm run db:seed
docker compose cp gateway:/data/caddy/pki/authorities/local/root.crt ./museoflow-local-ca.crt

printf '\nMuseoFlow è pronto su https://localhost:%s\n' "$(read_env_value APP_PORT)"
scripts/show-local-credentials.sh
printf 'CA HTTPS locale esportata in museoflow-local-ca.crt. Segui il README per renderla attendibile.\n'
printf 'Le credenziali sono solo per sviluppo locale. Non condividerle e non usare questo setup in produzione.\n'
