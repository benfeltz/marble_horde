#!/bin/sh
# Puts a version of the game at marblehorde.app/play. release-web.sh [COMMIT], the newest main without one. To go back, name an older one: release-web.sh web-3
# Each release is a new tag, web-1, web-2 and so on, and the newest is the live one. Tags starting with v are the app's. DRY=1 stops before making the tag.
cd "$(dirname "$0")/.." || exit 1
stop() { echo "$1" >&2; exit 1; }
gh auth status >/dev/null 2>&1 </dev/null || stop "gh isn't logged in, so the website couldn't be published. Nothing was changed"
git fetch -q --tags origin main || stop "Couldn't fetch from GitHub. Nothing was changed"
commit=$(git rev-parse -q --verify "${1:-origin/main}^{commit}") || stop "No such version: $1"
git merge-base --is-ancestor "$commit" origin/main || stop "Not on main yet: ${1:-$commit}"
last=$(scripts/live-tag.sh) || exit 1
tag=web-$((${last#web-} + 1))

# A tag that can't be built would stop every later publish too, so try it first, the way GitHub will
try=$(mktemp -d)
mkdir "$try/main" "$try/live"
git archive origin/main | tar -x -C "$try/main" && git archive "$commit" | tar -x -C "$try/live" &&
  (cd "$try/main" && LIVE_DIR=../live LIVE_TAG=$tag node scripts/web.mjs)
built=$?
rm -r "$try"
[ $built -eq 0 ] || stop "The website can't be built with this version. Nothing was changed"

echo "$tag, now $last: $(git log -1 --format='%h %s' "$commit")"
[ -z "$DRY" ] || exit 0
git push -q origin "$commit:refs/tags/$tag" || stop "Couldn't make $tag. Nothing was changed"
gh workflow run web.yml --ref main </dev/null ||
  stop "$tag exists but isn't published, and the next merge would do it. Try again with: gh workflow run web.yml --ref main"
echo "Publishing, about a minute. To follow it: gh run list --workflow=web.yml"
