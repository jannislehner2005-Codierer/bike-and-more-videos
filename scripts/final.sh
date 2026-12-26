#!/usr/bin/env bash
# Render + glitch check + master + contact sheet: scripts/final.sh <Comp> <slug> <date> <n> <frames>
# swangle is single-threaded, so 4 independent browsers (ONE tab each) render a quarter each;
# PCM audio keeps the joints gapless.
set -e
cd "$(dirname "$0")/.."
B=out/rb_$2; P=out/parts_$2; mkdir -p "$P"; rm -f "$P"/*
npx remotion bundle src/index.ts --out-dir "$B" >/dev/null 2>&1
N=$5; J=4; pids=()
for k in $(seq 0 $((J-1))); do
  a=$((N*k/J)); b=$((N*(k+1)/J-1))
  npx remotion render "$B" "$1" "$P/$k.mkv" --frames=$a-$b --gl=swangle --concurrency=1 --crf=17 --audio-codec=pcm-16 --browser-executable=/opt/pw-browsers/chromium >"$P/$k.log" 2>&1 & pids+=($!)
done
for p in "${pids[@]}"; do wait $p || { tail -n 4 "$P"/*.log; exit 1; }; done
for k in $(seq 0 $((J-1))); do echo "file '$k.mkv'"; done > "$P/list.txt"
ffmpeg -v error -y -f concat -safe 0 -i "$P/list.txt" -c copy out/$2.mkv
python3 scripts/find_glitches.py out/$2.mkv
F=out/$3_$4_$2.mp4
ffmpeg -v error -y -i out/$2.mkv -c:v copy -af "alimiter=limit=0.85:level=false" -ar 48000 -c:a aac -b:a 192k -movflags +faststart $F
ffmpeg -v error -y -i $F -vf "fps=1/3,scale=270:-1,tile=8x2" -frames:v 1 out/contact_$2.png
ffmpeg -hide_banner -i $F -af loudnorm=print_format=summary -f null - 2>&1 | grep -E "Input (Integrated|True)"
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,duration -of csv=p=0 $F
