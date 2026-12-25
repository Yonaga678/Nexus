#!/usr/bin/env bash
# Run only in the private terminal of the operator hosting this Nexus instance.
set -euo pipefail
cd -- "$(dirname -- "$0")"
bun scripts/require-bun.js
bun scripts/verify-release.js
exec bun scripts/recover-account.js "$@"
