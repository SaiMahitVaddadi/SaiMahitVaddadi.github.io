#!/usr/bin/env bash
# Live preview of prod and dev side by side, for Open Design's preview panes (or any browser).
# Builds both targets into dist/, serves them, and rebuilds whenever src/ or the build scripts change.
#
#   scripts/preview.sh                       # prod on :4100, dev on :4200
#   PROD_PORT=5100 DEV_PORT=5200 scripts/preview.sh
#   HOST=0.0.0.0 scripts/preview.sh          # if Open Design runs in Docker (then use http://host.docker.internal:4100/)
#   INTERVAL=2 scripts/preview.sh            # seconds between checks for changes (default 1)
#
# Only src/ is the source of truth. This never touches the built site at the repo root or the dev branch.
set -euo pipefail
cd "$(dirname "$0")/.."
PY="${PYTHON:-python3}"
PROD_PORT="${PROD_PORT:-4100}"; DEV_PORT="${DEV_PORT:-4200}"
HOST="${HOST:-127.0.0.1}"; INTERVAL="${INTERVAL:-1}"
WATCH=(src scripts/build.py scripts/content.py)
STAMP="dist/.preview-stamp"
mkdir -p dist
pids=()

cleanup() {
  for p in "${pids[@]:-}"; do [ -n "$p" ] && kill "$p" 2>/dev/null || true; done
  rm -rf dist/.preview-next-prod dist/.preview-next-dev dist/.preview-old-prod dist/.preview-old-dev "$STAMP" "$STAMP.next"
  echo; echo "preview stopped."
}
trap cleanup EXIT
trap 'exit 130' INT TERM

build() {  # build one target into a scratch dir, then swap it in, so the server never serves a half-built site
  local t="$1" next="dist/.preview-next-$1" old="dist/.preview-old-$1"
  rm -rf "$next" "$old"
  if ! "$PY" scripts/build.py --target "$t" --out "$next" >/dev/null 2>"dist/.preview-$t.log"; then
    echo "  [$t] build FAILED — still serving the previous build. Details: dist/.preview-$t.log"
    tail -n 8 "dist/.preview-$t.log" | sed 's/^/    /'
    rm -rf "$next"; return 1
  fi
  scripts/attach_interactiverxn.sh "$t" "$next" --link 2>/dev/null || true
  [ -d "dist/$t" ] && mv "dist/$t" "$old"
  mv "$next" "dist/$t"
  rm -rf "$old"
}

rebuild_all() {
  local ok=1
  touch "$STAMP.next"   # anything saved while we build is newer than this, so it triggers the next round
  if ! "$PY" scripts/content.py check >dist/.preview-content.log 2>&1; then
    echo "  content keys out of sync (a data-t key in src/pages has no entry in src/content/pages, or vice versa):"
    sed -n '1,10p' dist/.preview-content.log | sed 's/^/    /'
  fi
  build prod || ok=0
  build dev || ok=0
  mv "$STAMP.next" "$STAMP"
  [ "$ok" = 1 ] && echo "  rebuilt prod + dev at $(date +%H:%M:%S)"
  return 0
}

echo "Building prod and dev…"
rebuild_all
"$PY" scripts/serve.py dist/prod "$PROD_PORT" "$HOST" & pids+=($!)
"$PY" scripts/serve.py dist/dev "$DEV_PORT" "$HOST" & pids+=($!)
sleep 0.5
shown_host="$HOST"; [ "$HOST" = "0.0.0.0" ] && shown_host="localhost"
cat <<MSG

  prod  →  http://$shown_host:$PROD_PORT/      (what github.io serves after merge)
  dev   →  http://$shown_host:$DEV_PORT/      (adds posts, consulting, Morphogen, drafts)

  Watching ${WATCH[*]} — saves rebuild both in about a second. Refresh the pane to see a change.
  When you're happy:  scripts/save_pr.sh "what you changed"      Ctrl-C to stop.

MSG
while true; do
  sleep "$INTERVAL"
  if [ -n "$(find "${WATCH[@]}" -newer "$STAMP" -type f -print -quit 2>/dev/null)" ]; then
    echo "change detected —"
    rebuild_all
  fi
done
