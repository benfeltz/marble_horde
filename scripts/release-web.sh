#!/bin/sh
# Puts a version of the game at marblehorde.app/play. release-web.sh [COMMIT], the newest main without one. To go back, name an older one: release-web.sh web-3
# Each release is a new tag, web-1, web-2 and so on, and the newest is the live one. Tags starting with v are the app's.
cd "$(dirname "$0")/.." || exit 1
stop() { echo "$1" >&2; exit 1; }
git fetch -q --tags origin main || stop "Can't reach GitHub"
commit=$(git rev-parse -q --verify "${1:-origin/main}^{commit}") || stop "No such version: $1"
git merge-base --is-ancestor "$commit" origin/main || stop "Not on main yet: ${1:-$commit}"
last=$(git tag -l 'web-*' | sed -n 's/^web-\([0-9][0-9]*\)$/\1/p' | sort -n | tail -1)
tag=web-$((${last:-0} + 1))
git tag "$tag" "$commit" && git push -q origin "refs/tags/$tag" || stop "Couldn't make $tag"
echo "$tag is $(git log -1 --format='%h %s' "$commit")"
gh workflow run web.yml --ref main </dev/null
