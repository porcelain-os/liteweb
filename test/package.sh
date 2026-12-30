#!/bin/sh
# Installs a package in the test machine and checks that one: test/package.sh <rpm> [image]
set -eu; cd "$(dirname "$0")/.."; mkdir -p work/shots; rpm=$1 image=${2:-browser-box}
# Each test gets a machine of its own: they would find each other's desktop.
try() {
  docker run --rm --init --pull=never -v "$PWD":/pb:ro -v "$PWD/work/shots":/pb/work/shots -e APP=/usr/lib64/porcelain-browser "$image" sh -c "
    # Everything it needs is in Porcelain OS. rpm says so if it isn't.
    rpm -U --nosignature --force --replacepkgs '/pb/$rpm' && ls /usr/lib64/porcelain-browser/nothing && timeout -k 2 100 python3 /pb/test/$1.py"
}
try check
try calm
try origin
