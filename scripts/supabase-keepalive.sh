#!/usr/bin/env bash
set -euo pipefail

: "${SUPABASE_URL:?Set SUPABASE_URL}"
: "${SUPABASE_ANON_KEY:?Set SUPABASE_ANON_KEY}"

AUTH_ARGS=()
case "$SUPABASE_ANON_KEY" in
  eyJ*) AUTH_ARGS=(--header "Authorization: Bearer ${SUPABASE_ANON_KEY}") ;;
esac

curl --fail --silent --show-error \
  --max-time 30 \
  --get "${SUPABASE_URL%/}/rest/v1/pricing" \
  --data-urlencode 'select=id' \
  --data-urlencode 'limit=1' \
  --header "apikey: ${SUPABASE_ANON_KEY}" \
  ${AUTH_ARGS[@]+"${AUTH_ARGS[@]}"} \
  --output /dev/null

printf 'Supabase keep-alive request succeeded.\n'
