#!/usr/bin/env bash
# shellcheck disable=SC2001  # sed reads better than ${var//} for indenting multi-line output
# Save source edits (from Open Design, an editor or by hand) as a pull request to main.
#
#   scripts/save_pr.sh "Tighten the About intro"            # check, branch, commit, push, open a PR
#   scripts/save_pr.sh --dry-run "message"                  # show what would be committed and the PR body; change nothing
#   scripts/save_pr.sh --no-push "message"                  # commit on a new branch locally, no push or PR
#   scripts/save_pr.sh --no-qa "message"                    # skip the slow overlap check (qa_layout.py)
#
# Only the source is committed: src/, DESIGN.md and docs/. Built output (the repo root, dist/, the dev branch)
# is never committed from here; after the PR merges, the build workflow rebuilds prod and dev.
set -euo pipefail
cd "$(dirname "$0")/.."
PY="${PYTHON:-python3}"
DRY=0; PUSH=1; QA=1; MSG=""
while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run) DRY=1 ;;
    --no-push) PUSH=0 ;;
    --no-qa) QA=0 ;;
    -h|--help) sed -n '3,12p' "$0"; exit 0 ;;
    -*) echo "unknown option $1" >&2; exit 2 ;;
    *) MSG="$1" ;;
  esac
  shift
done
[ -n "$MSG" ] || { echo 'usage: scripts/save_pr.sh [--dry-run|--no-push|--no-qa] "what you changed"' >&2; exit 2; }

PATHS=()
for p in src DESIGN.md docs; do [ -e "$p" ] && PATHS+=("$p"); done
branch="$(git rev-parse --abbrev-ref HEAD)"
changed="$(git status --porcelain --untracked-files=all -- "${PATHS[@]}")"
other="$(git status --porcelain --untracked-files=normal | grep -v -E '^.. (src/|DESIGN\.md|docs/)' || true)"
if [ -z "$changed" ]; then
  if [ "$branch" = "main" ]; then echo "Nothing to save: no changes under ${PATHS[*]} on main." >&2; exit 1; fi
  echo "Nothing to save: no changes under ${PATHS[*]}." >&2; exit 1
fi
echo "Changes to save:"; echo "$changed" | sed 's/^/  /'
if [ -n "$other" ]; then
  echo "Not included (outside src/, DESIGN.md, docs/ — built output or tooling; commit those separately if you meant to):"
  echo "$other" | sed 's/^/  /'
fi

# ---- checks: the same gates the build workflow runs -------------------------------------------------------
echo; echo "Checking…"
"$PY" scripts/content.py check
have_pw=0; "$PY" -c "import playwright" 2>/dev/null && have_pw=1
for t in prod dev; do
  "$PY" scripts/build.py --target "$t" >/dev/null
  scripts/attach_interactiverxn.sh "$t" "dist/$t"
  if [ "$have_pw" = 1 ]; then
    "$PY" scripts/prerender.py "dist/$t" >/dev/null
    if [ "$t" = prod ]; then "$PY" scripts/check.py "dist/$t" --old-urls scripts/old-urls.txt
    else "$PY" scripts/check.py "dist/$t"; fi
    if [ "$QA" = 1 ]; then "$PY" scripts/qa_layout.py "dist/$t"; fi
  fi
done
if [ "$have_pw" = 0 ]; then
  echo "  (Playwright isn't installed, so the browser checks were skipped; the workflow runs them after merge."
  echo "   To run them here: pip install -r requirements.txt && python -m playwright install chromium)"
fi
echo "Checks passed."

# ---- PR body: which content keys and posts changed ---------------------------------------------------------
body="$(mktemp)"; trap 'rm -f "$body"' EXIT
"$PY" - "$MSG" > "$body" <<'PYEOF'
import json, subprocess, sys
msg = sys.argv[1]
def show(path):
    r = subprocess.run(["git", "show", f"HEAD:{path}"], capture_output=True, text=True)
    return r.stdout if r.returncode == 0 else None
files = subprocess.run(["git", "status", "--porcelain", "--untracked-files=all", "--", "src", "DESIGN.md", "docs"],
                       capture_output=True, text=True).stdout.splitlines()
paths = [l[3:].split(" -> ")[-1] for l in files]
out = [msg, "", "Saved with `scripts/save_pr.sh`. Merging rebuilds prod (`main`) and dev (the `dev` branch).", ""]
keys, posts, other = [], [], []
for p in paths:
    if p.startswith("src/content/pages/") and p.endswith(".json"):
        try:
            new = {b["key"]: b["text"] for b in json.load(open(p))["blocks"]}
            old_s = show(p); old = {b["key"]: b["text"] for b in json.loads(old_s)["blocks"]} if old_s else {}
            ch = [k for k in sorted(set(new) | set(old)) if new.get(k) != old.get(k)]
            keys += ch or [p]
        except Exception:
            other.append(p)
    elif p.startswith("src/posts/") and p.endswith(".md"):
        title = p
        try:
            fm = open(p).read().split("---")[1]; title = f'{json.loads(fm).get("title", p)} (`{p}`)'
        except Exception:
            pass
        posts.append(title)
    else:
        other.append(p)
if keys: out += ["**Page text changed** (content keys):", *[f"- `{k}`" for k in keys], ""]
if posts: out += ["**Posts changed:**", *[f"- {t}" for t in posts], ""]
if other: out += ["**Other source files:**", *[f"- `{p}`" for p in other], ""]
print("\n".join(out))
PYEOF

slug="$(printf '%s' "$MSG" | tr '[:upper:]' '[:lower:]' | tr -cs 'a-z0-9' '-' | sed 's/^-//; s/-$//' | cut -c1-40)"
new_branch="edit/$(date +%Y-%m-%d)-${slug:-change}"
n=2; base="$new_branch"
while git show-ref --verify --quiet "refs/heads/$new_branch" || git ls-remote --exit-code --heads origin "$new_branch" >/dev/null 2>&1; do
  new_branch="$base-$n"; n=$((n + 1))
done
[[ "$branch" == edit/* ]] && new_branch="$branch"   # already on an edit branch: add to it

if [ "$DRY" = 1 ]; then
  echo; echo "Dry run — nothing changed. Would commit on branch: $new_branch"
  git add --dry-run -A -- "${PATHS[@]}"
  echo; echo "PR body:"; sed 's/^/  | /' "$body"
  exit 0
fi

[ "$new_branch" != "$branch" ] && git switch -c "$new_branch"
git add -A -- "${PATHS[@]}"
git commit -q -m "$MSG" -m "Saved with scripts/save_pr.sh."
echo "Committed on $new_branch: $(git log --oneline -1)"
if [ "$PUSH" = 0 ]; then echo "Not pushed (--no-push)."; exit 0; fi

git -c push.negotiate=true push -u origin "$new_branch"
if command -v gh >/dev/null 2>&1 && gh auth status >/dev/null 2>&1; then
  gh pr create --base main --head "$new_branch" --title "$MSG" --body-file "$body"
else
  url="$(git remote get-url origin | sed -E 's#(git@github\.com:|https://github\.com/)#https://github.com/#; s#\.git$##')"
  echo "Open the PR here: $url/compare/main...$new_branch?expand=1"
fi
