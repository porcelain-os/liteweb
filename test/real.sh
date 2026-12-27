#!/bin/sh
# test/real.sh <docker volume or folder with debug/porcelain-files> <the image's list of decoders>
cd "$(dirname "$0")/.." || exit
docker run --rm --init --privileged --pull=never -v "$PWD":/pb:ro -v "$PWD/work":/pb/work -v "$1":/t:ro -v "$2":/list:ro browser-box sh -c 'dnf5 -y -q --setopt=install_weak_deps=0 install flatpak >/dev/null 2>&1; cp /t/debug/porcelain-files /usr/bin/; cp /t/debug/porcelain-video-decoder /t/debug/libporcelain_video_nothing.so /usr/libexec/; mkdir -p /usr/share/porcelain; cp /list /usr/share/porcelain/video-decoder; ldd /usr/bin/porcelain-files | grep "not found"; cp -a /pb/work/out-$(uname -m) /app; export APP=/app; timeout 560 python3 /pb/test/real.py'
