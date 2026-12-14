#!/bin/bash
set -e
S=$1; W=$S/work; G=$W/gfx; I=$S/icloud; R=$S/rar; O=$W/seg; mkdir -p $O
ENC="-r 30 -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -c:a aac -ar 48000 -ac 2 -b:a 160k -shortest"
SIL="-f lavfi -i anullsrc=r=48000:cl=stereo"
still(){ ffmpeg -v error -y -loop 1 -t $2 -i $G/$1.png $SIL -vf "fps=30,format=yuv420p" $ENC -t $2 $O/$3.mp4; }
# land: file ss dur speed cropX cap out
land(){ ffmpeg -v error -y -ss $2 -t $3 -i "$1" -loop 1 -i $G/$6.png $SIL -filter_complex "[0:v]setpts=PTS/$4,fps=30,split[a][b];[a]crop=1080:1080:$5:0,scale=1080:1080[fg];[b]crop=608:1080:$5+236:0,scale=1080:1920,gblur=sigma=28,eq=brightness=-0.22[bg];[bg][fg]overlay=0:520[v];[v][1:v]overlay=0:0:shortest=1[o]" -map "[o]" -map 2:a $ENC $O/$7.mp4; }
# vert: file ss dur speed cap out
vert(){ ffmpeg -v error -y -ss $2 -t $3 -i "$1" -loop 1 -i $G/$5.png $SIL -filter_complex "[0:v]setpts=PTS/$4,fps=30,scale=1080:1920[v];[v][1:v]overlay=0:0:shortest=1[o]" -map "[o]" -map 2:a $ENC $O/$6.mp4; }
# photo: file dur cap out
photo(){ ffmpeg -v error -y -loop 1 -t $2 -i "$1" -loop 1 -i $G/$3.png $SIL -filter_complex "[0:v]crop=3213:5712:535:0,scale=2160:3840,zoompan=z='1+0.0012*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1080x1920:fps=30[v];[v][1:v]overlay=0:0:shortest=1[o]" -map "[o]" -map 2:a $ENC -t $2 $O/$4.mp4; }
still a1 0.9 01; still a2 0.8 02; still a3 2.0 03
still b1 0.9 04; still b2 1.3 05; still b3 1.4 06
photo $I/IMG_1542.JPG 1.8 c1 07; photo $I/IMG_1543.JPG 2.0 c2 08
land $R/print_a.mp4 0 18.4 4.6 350 d1 09
vert $I/IMG_1697.MOV 1.2 4.8 2.4 d2 10
still e1 1.1 11; still e2 1.3 12; still e3 1.3 13
land $R/print_b.mp4 0 9.8 4.2 340 e4 14
vert $I/IMG_1699.MOV 0.6 3.2 1.6 e4 15
land $I/IMG_1725.MOV 2.0 3.0 2.2 800 f1 16
land $I/IMG_1727.MOV 47 4.2 3.5 516 f1 17
land $I/IMG_1728.MOV 4.5 4.2 3.5 460 f1 18
land $I/IMG_1727.MOV 78 2.6 2.2 610 f1 19
land $I/IMG_1731.MOV 20.5 3.6 2.2 480 f1 20
# thank-you: frames 90..270 of blurred set
SR=$(ffprobe -v error -select_streams a:0 -show_entries stream=sample_rate -of csv=p=0 $S/icloud3/a60204af-0249-49e4-a820-415470f27226.mp4)
ffmpeg -v error -y -loop 1 -i $G/g1.png -framerate 30 -start_number 91 -i $W/tyb/%04d.jpg -loop 1 -i $G/gmask.png -ss 3 -i $S/icloud3/a60204af-0249-49e4-a820-415470f27226.mp4 -filter_complex "[1:v]scale=740:1327[v];[0:v][v]overlay=170:420[x];[x][2:v]overlay=0:0[o];[3:a]asetrate=$SR*0.9,aresample=48000,atempo=1.1111,volume=1.5[a]" -map "[o]" -map "[a]" $ENC -t 6 $O/21.mp4
still h1 3.6 22; still i1 2.6 23
ls $O/*.mp4 | sort | sed "s/^/file '/;s/$/'/" > $W/list.txt
ffmpeg -v error -y -f concat -safe 0 -i $W/list.txt -c:v libx264 -preset medium -crf 19 -pix_fmt yuv420p -c:a aac -b:a 160k -movflags +faststart $W/nahal_v1.mp4
ffprobe -v error -show_entries format=duration,size -of csv=p=0 $W/nahal_v1.mp4
