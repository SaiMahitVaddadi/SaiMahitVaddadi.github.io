#!/usr/bin/env bash
# Put the InteractiveRxn app into a local build, the way the build workflow does, without rebuilding it.
#   prod: the committed copy at the repo root (interactiverxn/), licence-filtered and public
#   dev:  the copy on the `dev` branch (fetched once and cached in dist/.irxn-dev)
# Usage: scripts/attach_interactiverxn.sh prod|dev <build dir> [--link]
#   --link  symlink instead of copying (fast; fine for local previews)
set -euo pipefail
target="${1:?prod or dev}"; out="${2:?build dir, e.g. dist/prod}"; mode="${3:-copy}"
root="$(cd "$(dirname "$0")/.." && pwd)"
case "$target" in
  prod)
    src="$root/interactiverxn" ;;
  dev)
    src="$root/dist/.irxn-dev/interactiverxn"
    if [ ! -d "$src" ]; then
      mkdir -p "$root/dist/.irxn-dev"
      if git -C "$root" fetch -q --depth=1 origin dev 2>/dev/null; then
        git -C "$root" archive FETCH_HEAD interactiverxn | tar -x -C "$root/dist/.irxn-dev" 2>/dev/null || true
      fi
    fi ;;
  *) echo "first argument must be prod or dev" >&2; exit 2 ;;
esac
if [ ! -d "$src" ]; then
  echo "attach_interactiverxn: no $target copy of the app found ($src); /interactiverxn/ links will 404 in this build" >&2
  exit 0
fi
rm -rf "$out/interactiverxn"
if [ "$mode" = "--link" ]; then ln -s "$src" "$out/interactiverxn"; else cp -R "$src" "$out/interactiverxn"; fi
