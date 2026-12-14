mix () 
{ 
    N=$1;
    D=$2;
    POPS="$3";
    CASH=$4;
    CH=$5;
    n=$(echo $POPS | wc -w);
    F="[1]aresample=48000,loudnorm=I=-15:TP=-1.5,aresample=48000,apad[vo];[2]aresample=48000,loudnorm=I=-31,aresample=48000,atrim=0:$D,asetpts=PTS-STARTPTS,afade=t=out:st=$(echo "$D-1.2" | bc):d=1.2[m];[3]aresample=48000,volume=0.2,asplit=$n";
    i=0;
    for p in $POPS;
    do
        F="$F[p$i]";
        i=$((i+1));
    done;
    F="$F;";
    i=0;
    L="";
    for p in $POPS;
    do
        F="$F[p$i]adelay=$p|$p[a$i];";
        L="$L[a$i]";
        i=$((i+1));
    done;
    F="$F[4]aresample=48000,volume=0.3,adelay=$CASH|$CASH[c];[5]aresample=48000,volume=0.28,adelay=$CH|$CH[h];[vo][m]$L[c][h]amix=inputs=$((n+4)):normalize=0:duration=first,atrim=0:$D,alimiter=limit=0.95,aformat=sample_rates=48000:channel_layouts=stereo[a]";
    ffmpeg -v error -y -framerate 30 -i f$N/%05d.jpg -i vo$N.mp3 -ss 6 -t 60 -i $S/audio/lofi_modern.wav -i $S/audio/pop.mp3 -i $S/audio/cash.mp3 -i $S/audio/chime.mp3 -filter_complex "$F" -map 0:v -map "[a]" -t $D -r 30 -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -ar 48000 -movflags +faststart $6
}
