#!/usr/bin/env bash
# Start the verified website and its existing persistent backend.
set -euo pipefail
cd -- "$(dirname -- "$0")"
if ! command -v bun >/dev/null 2>&1; then
  echo '[Nexus runtime] Bun was not found on PATH. Install Bun 1.5.0 or later.' >&2
  exit 1
fi
echo "[Nexus] Installation: $PWD"
bun scripts/require-bun.js
bun scripts/verify-release.js

# Keep the existing host preferences. Bun selects a more frequent GC on small budgets.
resources="$(bun scripts/runtime-options.js)"
read -r resource_tag profile worker_count <<< "$resources"
if [[ "$resource_tag" != NEXUS_RESOURCES || ! "$profile" =~ ^(compact|standard)$ || ! "$worker_count" =~ ^[0-9]+$ ]]; then
  echo '[Nexus runtime] Could not read the resource settings.' >&2
  exit 1
fi
export UV_THREADPOOL_SIZE="$worker_count"
if ! bun scripts/verify-release.js --dependencies; then
  bun install --frozen-lockfile --production --ignore-scripts
  bun scripts/verify-release.js --dependencies
fi
echo "[Nexus] Memory profile: $profile"
if [[ "$profile" == compact ]]; then exec bun --smol server.js; fi
exec bun server.js
