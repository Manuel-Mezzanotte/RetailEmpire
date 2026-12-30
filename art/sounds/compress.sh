#!/bin/sh
# Rifà i suoni del gioco (public/sounds/*.ogg, in Opus) dagli originali senza perdita che stanno qui accanto: `sh art/sounds/compress.sh`.
# L'audio non si ritocca: si comprime soltanto. Serve ffmpeg con libopus.
set -eu
cd "$(dirname "$0")"
to=../../public/sounds
opus() { ffmpeg -v error -y "$@"; }
for file in *.flac; do
  name=${file%.flac}
  case $name in
    # I due brusii girano in tondo per 48 secondi, 2.304.000 campioni. Un file compresso non comincia e non finisce mai proprio esatto: prima e dopo
    # il giro ce n'è un altro quarto di secondo, preso dall'altro capo, e il gioco gira solo fra 0,25 e 48,25 secondi (`LOOP` in src/audio/files.ts).
    crowd*) opus -i "$file" -filter_complex '[0]asplit=3[a][b][c];[a]atrim=start_sample=2292000,asetpts=N/SR/TB[last];[c]atrim=end_sample=12000,asetpts=N/SR/TB[first];[last][b][first]concat=n=3:v=0:a=1' -c:a libopus -b:a 96k "$to/$name.ogg" ;;
    *) case $(ffprobe -v error -show_entries stream=channels -of csv=p=0 "$file") in 1) rate=96k ;; *) rate=160k ;; esac
      opus -i "$file" -c:a libopus -b:a $rate "$to/$name.ogg" ;;
  esac
done
du -ch "$to"/*.ogg | tail -1
