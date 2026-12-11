#!/bin/bash
# Renders one story end to end.  usage: build.sh <A|B> <speed> <out.mp4> [workdir]
# Needs: `npm install` in ../tools, three.module.min.js (three@0.170) next to this file, and A.html/B.html from gen.js.
set -e
N=$1; SP=$2; OUT=$3; W=${4:-/tmp/story-build}; HERE=$(cd "$(dirname "$0")" && pwd); T=$HERE/../tools; PORT=8177
mkdir -p "$W"; [ -f "$W/audio/lofi.wav" ] || python3 "$T/synth_audio.py" "$W/audio"
curl -s -o /dev/null "http://localhost:$PORT/$N.html" || (cd "$HERE" && nohup python3 -m http.server $PORT >/dev/null 2>&1 &) ; sleep 1
URL="http://localhost:$PORT/$N.html?speed=$SP"; F="$W/f$N-$SP"; rm -rf "$F"
cd "$T"; C=$(node cues.js "$URL"); D=$(node -pe "($C).dur.toFixed(3)"); FR=$(node -pe "Math.round(($C).dur*30)")
POPS=$(node -pe "($C).pops.join(' ')"); CASH=$(node -pe "($C).cash"); CH=$(node -pe "($C).chime")
Q=$(( (FR + 3) / 4 )); for i in 0 1 2 3; do node render3d.js "$URL" "$F" $((i * Q)) $(( (i + 1) * Q )) & done; wait
# narration is sped up without changing pitch; music stays at its own tempo; final audio is always 48 kHz stereo
n=$(echo $POPS | wc -w); FC="[1]atempo=$SP,aresample=48000,loudnorm=I=-15:TP=-1.5,aresample=48000,apad[vo];[2]aresample=48000,loudnorm=I=-30,aresample=48000,atrim=0:$D,asetpts=PTS-STARTPTS,afade=t=out:st=$(echo "$D-1.2" | bc):d=1.2[m];[3]aresample=48000,volume=0.16,asplit=$n"
i=0; for p in $POPS; do FC="$FC[p$i]"; i=$((i+1)); done; FC="$FC;"; i=0; L=""
for p in $POPS; do FC="$FC[p$i]adelay=$p|$p[a$i];"; L="$L[a$i]"; i=$((i+1)); done
FC="$FC[4]aresample=48000,volume=0.25,adelay=$CASH|$CASH[c];[5]aresample=48000,volume=0.25,adelay=$CH|$CH[h];[vo][m]$L[c][h]amix=inputs=$((n+4)):normalize=0:duration=first,atrim=0:$D,alimiter=limit=0.95,aformat=sample_rates=48000:channel_layouts=stereo[a]"
A=$W/audio; ffmpeg -v error -y -framerate 30 -i "$F/%05d.jpg" -i "$HERE/vo$N.mp3" -i $A/lofi.wav -i $A/pop.wav -i $A/cash.wav -i $A/chime.wav -filter_complex "$FC" -map 0:v -map "[a]" -t $D -r 30 -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -ar 48000 -movflags +faststart "$OUT"
echo "built $OUT  dur=$D frames=$FR pops=$n cash=$CASH chime=$CH"
