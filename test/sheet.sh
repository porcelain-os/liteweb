#!/bin/sh
# Puts screenshots on one sheet: test/sheet.sh <sheet> <columns> <names...>
cd "$(dirname "$0")/../work/shots"; s=$1; n=$2; shift 2
docker run --rm --pull=never -v "$PWD":/s -w /s browser-box magick montage $(for i; do echo "$i.png"; done) -tile "${n}x" -geometry 1000x+6+6 "$s.png"
