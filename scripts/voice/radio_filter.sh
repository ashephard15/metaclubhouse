#!/bin/sh
# Make a character line sound like it comes over a field radio (narrow band, a little drive, soft static).
# usage: scripts/voice/radio_filter.sh public/assets/voice/characters/c-nour-radio.mp3
set -e
in="$1"; tmp="$(mktemp -d)"
cp "$in" "$tmp/in.mp3"
ffmpeg -loglevel error -y -i "$tmp/in.mp3" -f lavfi -i "anoisesrc=color=pink:amplitude=0.05:sample_rate=24000" -filter_complex \
 "[0:a]aresample=24000,highpass=f=450,lowpass=f=2900,acompressor=threshold=0.1:ratio=6:makeup=3,volume=1.4,apad=pad_dur=0.4[v];[1:a]highpass=f=900,lowpass=f=5000[n];[v][n]amix=inputs=2:duration=first:weights=1 0.6,alimiter=limit=0.9" \
 -ac 1 -b:a 64k "$in"
rm -r "$tmp"
