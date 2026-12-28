#!/bin/sh
# Installs a package in the test machine and checks that one: test/package.sh <rpm> [image]
set -eu; cd "$(dirname "$0")/.."; mkdir -p work/shots
exec docker run --rm --init --pull=never -v "$PWD":/pb:ro -v "$PWD/work/shots":/pb/work/shots "${2:-browser-box}" sh -c "
  # Everything it needs is in Porcelain OS. rpm says so if it isn't.
  rpm -U --nosignature --force --replacepkgs '/pb/$1' && ls /usr/lib64/porcelain-browser/nothing && timeout -k 2 100 python3 /pb/test/check.py && APP=/usr/lib64/porcelain-browser timeout -k 2 60 python3 /pb/test/calm.py"
