#!/bin/sh
# Prints the tag of the game at marblehorde.app/play: the web-N on GitHub with the highest number.
tag=$(git ls-remote --tags --refs origin 'web-*' | sed -n 's|.*refs/tags/\(web-[0-9][0-9]*\)$|\1|p' | sort -t- -k2 -n | tail -1)
[ -n "$tag" ] || { echo "No web-N tag on GitHub, so nothing says which game is live" >&2; exit 1; }
echo "$tag"
