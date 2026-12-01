#!/usr/bin/env bash
# Start the verified website and its existing persistent backend.
set -euo pipefail
cd -- "$(dirname -- "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo '[Nexus runtime] Node.js was not found on PATH. Install Node.js 26.x or Node 24.15+.' >&2
  exit 1
fi
echo "[Nexus] Installation: $PWD"
node scripts/require-node.js
node scripts/verify-release.js

# Optional .env settings: NEXUS_HEAP_MB, UV_THREADPOOL_SIZE, NEXUS_CPU_PRIORITY.
resources="$(node --env-file-if-exists=.env scripts/runtime-options.js)"
read -r resource_tag heap_mib worker_count <<< "$resources"
if [[ "$resource_tag" != NEXUS_RESOURCES || ! "$heap_mib" =~ ^[0-9]+$ || ! "$worker_count" =~ ^[0-9]+$ ]]; then
  echo '[Nexus runtime] Could not read the resource settings.' >&2
  exit 1
fi
export UV_THREADPOOL_SIZE="$worker_count"

if ! node scripts/verify-release.js --dependencies; then npm ci; fi
echo "[Nexus] V8 old-space ceiling: $heap_mib MiB."
exec node --max-old-space-size="$heap_mib" --env-file-if-exists=.env server.js
