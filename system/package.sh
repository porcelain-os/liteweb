#!/bin/bash
# Makes the RPM from what run.sh packed, into work/rpm: system/package.sh aarch64|x86_64. Runs in Fedora.
set -euo pipefail; cd "$(dirname "$0")/.."; cpu=$1; t=$(mktemp -d); trap 'rm -rf "$t"' EXIT
mkdir -p "$t/packed" work/rpm; cp -a "work/root-$cpu/." "$t/packed/"
rm "$t/packed/usr/lib64/porcelain-browser"; cp -a "work/out-$cpu" "$t/packed/usr/lib64/porcelain-browser"
find "$t/packed" -type d -exec chmod 755 {} +; chmod -R a+rX,go-w "$t/packed"
own=$(cd "work/out-$cpu"; ls -- *.so nothing | grep '\.so' | sed 's/[.+]/\\\\&/g' | paste -sd'|')
rpmbuild -bb --quiet --target "$cpu" --define "_topdir $t" --define "packed $t/packed" --define "own $own" \
  --define "ours $(cat version)" --define "firefox $(cat firefox)" --define '_source_payload w19.zstdio' --define '_binary_payload w19.zstdio' system/porcelain-browser.spec
cp "$t"/RPMS/*/*.rpm work/rpm/; ls -l work/rpm
