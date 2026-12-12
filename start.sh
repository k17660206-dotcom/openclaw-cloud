#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
umask 077
unset GH_TOKEN GITHUB_TOKEN
export OPENCLAW_STATE_DIR="$PWD/.state"
mkdir -p .state
exec 9>.state/run.lock
flock -n 9 || exit 0
retry(){ "$@" || { sleep 4; "$@"; }; }
if ! sha256sum -c .state/deps >/dev/null 2>&1 || ! node_modules/.bin/openclaw --version >/dev/null; then
 retry npm ci --ignore-scripts --no-fund --no-audit
 sha256sum package-lock.json >.state/deps
fi
if [[ -z "${CHROME_BIN:-}" ]]; then
 retry node_modules/.bin/playwright install chromium
fi
if [[ -n "${CODESPACE_NAME:-}" && -z "${OPENROUTER_API_KEY:-}" ]]; then
 if [[ ! -s .state/openrouter-key ]]; then
  node authorize.mjs
 fi
 export OPENROUTER_API_KEY
 OPENROUTER_API_KEY=$(<.state/openrouter-key)
fi
node config.mjs
if [[ -z "${OPENROUTER_API_KEY:-}" ]]; then echo "Missing Codespaces secret OPENROUTER_API_KEY"; fi
oc=node_modules/.bin/openclaw
"$oc" config validate
for attempt in 1 2 3; do
 "$oc" gateway run && exit 0
 sleep 5
done
exit 1
