#!/usr/bin/env sh
# Run from any directory, including a Nexus folder whose path contains spaces.
set -eu
nexus_setup_directory=$(CDPATH= cd -P "$(dirname "$0")" && pwd -P)
cd "$nexus_setup_directory"
if ! command -v bun >/dev/null 2>&1; then
  printf '%s\n' 'Bun is missing. Install Bun 1.5.0 or later, then run this script again.' >&2
  exit 1
fi
bun scripts/require-bun.js
printf '%s\n' 'Stop Nexus before setting up or refreshing the Skypixel Framework community.'
printf '%s\n' 'A deleted earlier import will be recreated from the prepared community bundle.'
exec bun scripts/setup-community.js --recreate "$@"
