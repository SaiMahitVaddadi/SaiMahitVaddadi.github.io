#!/usr/bin/env bash
# Copy a built InteractiveRxn site (its site/dist, or a .tgz of it) into the dev target under /interactiverxn/.
# Dev only: prod never contains the app.  Re-run after rebuilding InteractiveRxn.
#   scripts/sync_interactiverxn.sh ~/Documents/GitHub/InteractiveRxn/site/dist   [dist/dev]
#   scripts/sync_interactiverxn.sh interactiverxn-dist.tgz                       [dist/dev]
set -euo pipefail
src="${1:?path to InteractiveRxn site/dist or a .tgz of it}"
dev="${2:-$(dirname "$0")/../dist/dev}"
dest="$dev/interactiverxn"
rm -rf "$dest"; mkdir -p "$dest"
if [[ "$src" == *.tgz || "$src" == *.tar.gz ]]; then tar xzf "$src" -C "$dest"; else cp -R "$src"/. "$dest"/; fi
# the RDKit wasm bundle is large and optional (the app falls back without it), as in the app's own artifact
rm -rf "$dest/rdkit" "$dest/_bundle.tgz"
echo "InteractiveRxn synced into $dest ($(find "$dest" -type f | wc -l | tr -d ' ') files, $(du -sh "$dest" | cut -f1))"
