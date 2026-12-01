#!/usr/bin/env bash
# Publish the dev target to the `dev` branch (built output only; GitHub Pages serves `main`).
# Usage: scripts/deploy_dev.sh <path to InteractiveRxn site/dist>
set -euo pipefail
IRXN_DIST="${1:?path to InteractiveRxn site/dist}"
ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT"
python scripts/build.py --target dev
scripts/sync_interactiverxn.sh "$IRXN_DIST" dist/dev
python scripts/prerender.py dist/dev
python scripts/check.py dist/dev
WT="$(mktemp -d)"
git fetch --depth=1 origin dev
git worktree add "$WT" origin/dev --detach
find "$WT" -mindepth 1 -maxdepth 1 ! -name .git ! -name README.md -exec rm -rf {} +
cp -r dist/dev/. "$WT"/
rm -f "$WT"/findings.json "$WT"/qa.json
SRC="$(git rev-parse --short HEAD)"
git -C "$WT" add -A
git -C "$WT" commit -m "dev build from ${SRC}" || echo "no changes"
git -C "$WT" -c push.negotiate=true push origin HEAD:dev
git worktree remove --force "$WT"
