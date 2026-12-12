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
if [[ -z "${OPENROUTER_API_KEY:-}" && -s .state/openrouter-key ]]; then
 export OPENROUTER_API_KEY
 OPENROUTER_API_KEY=$(<.state/openrouter-key)
fi
if [[ -z "${OPENROUTER_API_KEY:-}" ]]; then
 NODE_USE_ENV_PROXY=1 node horde.mjs &
 adapter_pid=$!
 trap 'kill "$adapter_pid" 2>/dev/null || true' EXIT
fi
node config.mjs
oc=node_modules/.bin/openclaw
"$oc" config validate
for attempt in 1 2 3; do
 "$oc" gateway run && exit 0
 sleep 5
done
exit 1
