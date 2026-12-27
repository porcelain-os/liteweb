#!/bin/sh
# Packs the browser into work/out-<cpu>, and everything the system gets into work/root-<cpu>: ./run.sh [aarch64|x86_64]
set -e; cd "$(dirname "$0")"; cpu=${1:-aarch64}; out=work/out-$cpu; root=work/root-$cpu
cargo build -q --release --bin pack
cargo build -q --release --bin porcelain-browser --target "$cpu-unknown-linux-musl"
rm -rf "$out" "$root"; ./target/release/pack "work/ff-$cpu" "$out"; rm -f "$out"/*.sig
put() { mkdir -p "$(dirname "$root/$2")"; cp "$1" "$root/$2"; chmod "${3:-644}" "$root/$2"; }
put "target/$cpu-unknown-linux-musl/release/porcelain-browser" usr/bin/porcelain-browser 755
put system/porcelain-browser.desktop usr/share/applications/porcelain-browser.desktop
sed -i.bak "s/@NAME@/$(cat brand/name)/" "$root/usr/share/applications/porcelain-browser.desktop"; rm "$root"/usr/share/applications/*.bak
put system/porcelain-browser.service usr/lib/systemd/user/porcelain-browser.service
mkdir "$root/usr/lib/systemd/user/graphical-session.target.wants"; ln -s ../porcelain-browser.service "$root/usr/lib/systemd/user/graphical-session.target.wants/"
put system/porcelain-browser.svg usr/share/icons/hicolor/scalable/apps/porcelain-browser.svg
l=usr/share/licenses/porcelain-browser
put LICENSE $l/LICENSE; put ASSETS-LICENSE.md $l/ASSETS-LICENSE.md; put LICENSES/feather.txt $l/feather.txt; put LICENSES/lucide.txt $l/lucide.txt; put system/SOURCE $l/SOURCE
sed -i.bak "s/@NAME@/$(cat brand/name)/; s/@FIREFOX@/$(cat firefox)/" "$root/$l/SOURCE"; rm "$root/$l/SOURCE.bak"
# What the downloaded video decoder misses. The package links these names to it, where the system has none.
rustc --crate-name nothing --crate-type cdylib --target "$cpu-unknown-linux-musl" -C target-feature=-crt-static -C panic=abort -C opt-level=z -C strip=symbols -C linker=rust-lld -o "$out/nothing.so" src/nothing.rs
mkdir "$out/nothing"; for l in libspeex.so.1 libtheoradec.so.2 libtheoraenc.so.2 libvdpau.so.1 libvpx.so.11; do ln -s ../nothing.so "$out/nothing/$l"; done
mkdir -p "$root/usr/lib64"; ln -s "../../../out-$cpu" "$root/usr/lib64/porcelain-browser"
