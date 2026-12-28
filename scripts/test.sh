#!/bin/sh
# Runs the suites in test/, four at a time (JOBS=n to change). Name some to run only those: scripts/test.sh boss arena
cd "$(dirname "$0")/.." || exit 1
[ $# -gt 0 ] || set -- $(ls test/*.py | sed 's|test/||; s|\.py$||' | grep -vx page)
log=$(mktemp -d)
printf '%s\n' "$@" | xargs -P "${JOBS:-4}" -I{} sh -c '
  if python3 test/{}.py >"$0/{}" 2>&1; then echo "ok    {}"; else echo "FAIL  {}"; touch "$0/{}.failed"; fi' "$log"
bad=0
for f in "$log"/*.failed; do
  [ -e "$f" ] || continue
  bad=1; echo; echo "--- $(basename "$f" .failed)"; tail -40 "${f%.failed}"
done
rm -r "$log"
exit $bad
