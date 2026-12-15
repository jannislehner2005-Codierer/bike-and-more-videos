#!/usr/bin/env bash
# Publish finished videos so Metricool can fetch them by public URL.
# Usage: scripts/publish_media.sh out/2026-12-17_1_slug.mp4 [more.mp4 ...]
# Files go to the orphan branch "media" as ONE force-pushed commit (no history growth).
# Files whose name starts with a date older than 7 days are dropped.
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"
URL="$(git -C "$REPO" remote get-url origin)"
SLUG="$(echo "$URL" | sed -E 's#.*github.com[/:]##; s#\.git$##')"
ABS=()
for f in "$@"; do ABS+=("$(cd "$(dirname "$f")" && pwd)/$(basename "$f")"); done

W="$(mktemp -d)"
trap 'rm -rf "$W"' EXIT
cd "$W"
git init -q
git remote add origin "$URL"
git symbolic-ref HEAD refs/heads/media
if git fetch -q --depth=1 origin media 2>/dev/null; then
  git checkout -q FETCH_HEAD -- . 2>/dev/null || true
fi
cutoff="$(date -d '7 days ago' +%Y-%m-%d)"
for f in *.mp4; do
  [ -e "$f" ] || continue
  d="${f:0:10}"
  if [[ "$d" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ && "$d" < "$cutoff" ]]; then rm -f "$f"; fi
done
for f in "${ABS[@]}"; do cp "$f" .; done
git add -A
git commit -qm "media $(date +%F)"
for i in 1 2 3 4; do
  git -c http.postBuffer=524288000 push -q -f origin media && break
  echo "push failed, retry $i" >&2; sleep $((i * 4))
done
for f in "${ABS[@]}"; do
  echo "https://raw.githubusercontent.com/$SLUG/media/$(basename "$f")"
done
