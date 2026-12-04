#!/usr/bin/env bash
set -euo pipefail

: "${SUPABASE_URL:?Set SUPABASE_URL to your Supabase project URL}"
: "${SUPABASE_ANON_KEY:?Set SUPABASE_ANON_KEY to your project's anon/publishable key}"

# Read the public pricing row. This is a lightweight authenticated API request
# that exercises the project's database without changing any data.
curl --fail --silent --show-error \
  --max-time 30 \
  --get "${SUPABASE_URL%/}/rest/v1/pricing" \
  --data-urlencode 'select=id' \
  --data-urlencode 'id=eq.1' \
  --data-urlencode 'limit=1' \
  --header "apikey: ${SUPABASE_ANON_KEY}" \
  --header "Authorization: Bearer ${SUPABASE_ANON_KEY}" \
  --output /dev/null

printf 'Supabase keep-alive request succeeded.\n'
