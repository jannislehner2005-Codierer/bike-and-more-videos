#!/usr/bin/env bash
# Stills (3 parallel browsers) + one overview: scripts/sheet.sh <Comp> <columns> <sec,sec,...>
set -e
D=out/st_$1; rm -rf "$D"; mkdir -p "$D"
B=out/bundle_$1; npx remotion bundle src/index.ts --out-dir "$B" >/dev/null 2>&1; export BUNDLE="$B"
for k in 0 1 2; do
  F=$(python3 -c "import sys;print(','.join(str(round(float(x)*30)) for x in sys.argv[1].split(',')[int(sys.argv[2])::3]))" "$3" $k)
  [ -n "$F" ] && { node scripts/stills.mjs "$1" "$D" 0.35 "$F" 2>&1 | { grep -iE "error|not found" || true; } | head -10; } &
done
wait
N=$(ls $D | wc -l); R=$(( (N + $2 - 1) / $2 ))
ffmpeg -v error -y -pattern_type glob -i "$D/*.png" -vf "tile=$2x$R:padding=6" -frames:v 1 out/sheet_$1.png; echo "$N stills"
