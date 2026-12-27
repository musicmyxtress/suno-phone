#!/bin/sh
# Runs every test, and only if all pass: commits, publishes and waits until it is live.
# Usage: sh tools/release.sh "Commit message"
cd "$(dirname "$0")/.." || exit 1
[ -n "$1" ] || { echo "Give a commit message"; exit 1; }
node build.mjs || exit 1
version=$(sed -n "s/.*const VERSION = '\([0-9.]*\)'.*/\1/p" player.js)
for t in test test-bar test-comments test-menus test-create test-genre; do
  out=$(node "tools/$t.mjs"); code=$?
  echo "$t: $(echo "$out" | tail -1)"
  if [ $code -ne 0 ]; then echo "$out" | grep '^FAIL' | cut -c1-300; echo "Not published."; exit 1; fi
done
git add -A 2>/dev/null
git commit -q -m "$1" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>" || exit 1
git push -q origin main || exit 1
for i in $(seq 1 25); do
  curl -s "https://musicmyxtress.github.io/suno-phone/player.js?t=$i$$" | grep -q "VERSION = '$version'" && { echo "$version live"; exit 0; }
  sleep 8
done
echo "$version pushed, but not live yet"
exit 1
