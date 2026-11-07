#!/usr/bin/env sh
# Run from any directory, including a Nexus folder whose path contains spaces.
set -eu
nexus_setup_directory=$(CDPATH= cd -P "$(dirname "$0")" && pwd -P)
cd "$nexus_setup_directory"
if ! command -v node >/dev/null 2>&1; then
  printf '%s\n' 'Node.js is missing. Install a supported Node.js version, then run this script again.' >&2
  exit 1
fi
node scripts/require-node.js
printf '%s\n' 'Stop Nexus before setting up or refreshing the Skypixel Framework community.'
printf '%s\n' 'A deleted earlier import will be recreated from the prepared community bundle.'
exec node --env-file-if-exists=.env scripts/setup-community.js --recreate "$@"
