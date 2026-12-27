#!/bin/sh
# Gets Mozilla's Firefox, in the version the file `firefox` names, into work/ff-<cpu>: ./get.sh aarch64|x86_64
# Only what Mozilla signed gets in. Their key for signing changes now and then; the one that vouches for it doesn't.
set -eu; cd "$(dirname "$0")"; cpu=$1; v=$(cat firefox)esr; at=${FROM:-https://archive.mozilla.org/pub/firefox/releases}/$v
mozilla=14F26682D0916CDD81E37B6D61B7B526D98F0353
t=$(mktemp -d); trap 'rm -rf "$t"' EXIT; export GNUPGHOME="$t/keys"; mkdir -m 700 "$GNUPGHOME"
get() { curl -fsSL --retry 5 --retry-all-errors -o "$t/$(basename "$1")" "$at/$1"; }
f=linux-$cpu/en-US/firefox-$v.tar.xz
get KEY; get SHA256SUMS; get SHA256SUMS.asc; get "$f"
gpg -q --import "$t/KEY"
gpg --status-fd 1 --verify "$t/SHA256SUMS.asc" "$t/SHA256SUMS" 2>/dev/null | grep -q "^\[GNUPG:\] VALIDSIG .* $mozilla\$" || { echo "This isn't signed by Mozilla" >&2; exit 1; }
sum=$(awk -v f="$f" '$2 == f { print $1 }' "$t/SHA256SUMS"); [ -n "$sum" ]
echo "$sum  $t/$(basename "$f")" | sha256sum -c -
rm -rf "work/ff-$cpu"; mkdir -p "work/ff-$cpu"; tar xf "$t/$(basename "$f")" -C "work/ff-$cpu" --strip-components=1
