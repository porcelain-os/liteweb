#!/bin/sh
# Prints the newest Firefox of our generation if it isn't the one in `firefox` yet. Mozilla starts a new
# generation once a year. Moving to it takes a person: our changes have to fit it. `newest.sh next` prints it.
set -eu; cd "$(dirname "$0")"; have=$(cat firefox)
l=$(curl -fsSL --retry 5 --retry-all-errors "${LIST:-https://product-details.mozilla.org/1.0/firefox_versions.json}")
named() { printf %s "$l" | sed -n 's/.*"'"$1"'": *"\([0-9.]*\)esr".*/\1/p' | head -1; }
new=$(named FIREFOX_ESR); next=$(named FIREFOX_ESR_NEXT)
[ -n "$new" ] || { echo "Mozilla's list of versions looks different" >&2; exit 1; }
if [ "${1:-}" = next ]; then [ "${next%%.*}" = "${have%%.*}" ] || echo "$next"; exit; fi
[ "${new%%.*}" = "${have%%.*}" ] || { echo "Firefox $new is a new generation, and ${have%%.*} gets no more fixes. Somebody has to move Liteweb to it." >&2; exit 1; }
[ "$new" = "$have" ] || [ "$(printf '%s\n%s\n' "$have" "$new" | sort -V | tail -1)" = "$have" ] || echo "$new"
