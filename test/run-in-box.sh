#!/bin/sh
# Runs a test in a machine of its own: test/run-in-box.sh <file> [args]. Several can run at once.
cd "$(dirname "$0")/.."; f=$1; shift
docker run --rm -e PROF -e SOLID -e N -e GNOME_ACCESSIBILITY -e AT --init --pull=never -v "$PWD":/pb:ro -v "$PWD/work":/pb/work browser-box timeout -k 2 "${T:-60}" python3 "/pb/test/$f.py" "$@" 2>&1 | cut -c1-900
