#!/bin/sh
# Mix Amira's secret tape: the separate lines (c-tape-0.mp3 ...), joined with pauses, made to sound like an old
# cassette (narrow band, hiss, a click at start and end). Output: c-tape-recording.mp3
set -e
d=public/assets/voice/characters
tmp="$(mktemp -d)"
n=0; list=""
for f in $(ls $d/c-tape-[0-9]*.mp3 | sort -V); do
  ffmpeg -loglevel error -y -i "$f" -af "aresample=24000,apad=pad_dur=0.55" -ac 1 "$tmp/l$n.wav"
  list="$list -i $tmp/l$n.wav"; n=$((n+1))
done
inputs=""; i=0; while [ $i -lt $n ]; do inputs="$inputs[$i:a]"; i=$((i+1)); done
ffmpeg -loglevel error -y $list -filter_complex "${inputs}concat=n=$n:v=0:a=1[v]" -map "[v]" -ac 1 "$tmp/talk.wav"
ffmpeg -loglevel error -y -f lavfi -i "anoisesrc=color=pink:amplitude=0.02:sample_rate=24000:duration=0.4" "$tmp/lead.wav"
ffmpeg -loglevel error -y -i "$tmp/lead.wav" -i "$tmp/talk.wav" -i "$tmp/lead.wav" -filter_complex "[0:a][1:a][2:a]concat=n=3:v=0:a=1[a]" -map "[a]" "$tmp/all.wav"
ffmpeg -loglevel error -y -i "$tmp/all.wav" -f lavfi -i "anoisesrc=color=pink:amplitude=0.035:sample_rate=24000" -filter_complex \
 "[0:a]highpass=f=180,lowpass=f=4200,acompressor=threshold=0.15:ratio=4:makeup=2,vibrato=f=0.7:d=0.02[v];[1:a]highpass=f=1500,lowpass=f=7000[n];[v][n]amix=inputs=2:duration=first:weights=1 0.5,alimiter=limit=0.9" \
 -ac 1 -b:a 64k "$d/c-tape-recording.mp3"
rm -r "$tmp"
