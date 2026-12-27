#!/bin/sh
# Stands in for Files' download of the video decoder: takes it from the folder beside it.
trap 'exit 1' TERM; echo "size 15000000"
[ -e /tmp/offline ] && { sleep .3; echo "failed no-internet"; rm /tmp/offline; exit 1; }
for i in 0.1 0.3 0.6 0.9; do echo "at $i"; sleep .5; done
mkdir -p "$HOME/.local/share/porcelain"; cp -a /pb/work/decoder "$HOME/.local/share/porcelain/video-decoder"; echo done
