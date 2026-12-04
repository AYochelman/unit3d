#!/bin/bash
# Builds the full-bleed base video track (no graphics) for v2. Segment durations must match overlay.js.
set -e
S=$1; W=$S/work; I=$S/icloud; R=$S/rar; O=$W/seg2; rm -rf $O; mkdir -p $O
ENC="-r 30 -c:v libx264 -preset medium -crf 17 -pix_fmt yuv420p -an"
PUNCH="scale=w='2*trunc(540*(1+0.10*max(0,1-t/0.22)))':h=-2:eval=frame,crop=1080:1920"
# filler: name dur
fill(){ ffmpeg -v error -y -f lavfi -i color=c=0x070b09:s=1080x1920:r=30 -t $2 $ENC $O/$1.mp4; }
# vert: file ss srcdur speed outdur name
vert(){ ffmpeg -v error -y -ss $2 -t $3 -i "$1" -vf "setpts=PTS/$4,fps=30,scale=1080:1920,$PUNCH" $ENC -t $5 $O/$6.mp4; }
# land: file ss srcdur speed cropXexpr outdur name   (full-bleed 9:16 crop from a landscape clip)
land(){ ffmpeg -v error -y -ss $2 -t $3 -i "$1" -vf "setpts=PTS/$4,fps=30,crop=608:1080:$5:0,scale=1080:1920:flags=lanczos,unsharp=5:5:0.6,$PUNCH" $ENC -t $6 $O/$7.mp4; }
# photo: file dur name
photo(){ ffmpeg -v error -y -loop 1 -t 6 -i "$1" -vf "crop=3213:5712:535:0,scale=2160:3840,zoompan=z='1.18-0.004*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1080x1920:fps=30" $ENC -t $2 $O/$3.mp4; }
vert  $I/IMG_1697.MOV 1.6 4.0 2.5 1.6 01          # hook 0-1.6
fill  02 6.3                                       # chat 1.6-7.9
photo $I/IMG_1542.JPG 1.5 03                       # 7.9-9.4 colour render
photo $I/IMG_1543.JPG 1.6 04                       # 9.4-11.0 grey render
land  $R/print_a.mp4 0 18.4 5.41 "420+340*t/3.4" 3.4 05   # 11.0-14.4 timelapse, slow pan
vert  $I/IMG_1697.MOV 2.2 3.0 2.5 1.2 06           # 14.4-15.6 plate pull
fill  07 2.6                                       # 15.6-18.2 chat 2
land  $R/print_b.mp4 0 9.8 5.44 576 1.8 08         # 18.2-20.0 ashtray timelapse
vert  $I/IMG_1699.MOV 0.8 2.8 1.75 1.6 09          # 20.0-21.6 ashtray pull
land  $I/IMG_1725.MOV 2.0 2.0 2.17 1036 0.9 10    # pack x5, 21.6-26.2
land  $I/IMG_1727.MOV 47.5 3.2 3.5 752 0.9 11
land  $I/IMG_1728.MOV 5.0 3.2 3.5 696 0.9 12
land  $I/IMG_1727.MOV 78.5 2.0 2.17 846 0.9 13
land  $I/IMG_1731.MOV 20.5 2.4 2.17 686 1.0 14
# thank-you 26.2-31.2: blurred fill behind, sharp copy inside the phone frame
ffmpeg -v error -y -framerate 30 -start_number 91 -i $W/tyb/%04d.jpg -filter_complex "[0:v]split[a][b];[a]scale=1080:1920,gblur=sigma=40,eq=brightness=-0.35:saturation=0.8[bg];[b]scale=740:1327:flags=lanczos[fg];[bg][fg]overlay=170:420" $ENC -t 5.0 $O/15.mp4
fill 16 5.4                                        # price + end 31.2-36.6
ls $O/*.mp4 | sort | sed "s/^/file '/;s/$/'/" > $W/list2.txt
ffmpeg -v error -y -f concat -safe 0 -i $W/list2.txt -c copy $W/base2.mp4
ffprobe -v error -show_entries format=duration -of csv=p=0 $W/base2.mp4
