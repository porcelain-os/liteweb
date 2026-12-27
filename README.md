# Liteweb

The browser of [Porcelain OS](https://github.com/porcelain-os/porcelain-os): Firefox's long-term version with our own
window, pages and settings, ads and trackers blocked, and what a light browser doesn't need left out.
Nothing is compiled: a small Rust program takes Mozilla's release apart and packs it again.

    ./get.sh aarch64|x86_64            gets Mozilla's release and checks who signed it
    ./run.sh aarch64|x86_64            packs it
    system/package.sh aarch64|x86_64   makes the RPM (in Fedora)
    test/package.sh <rpm>              tries it in Porcelain OS (docker build -t browser-box test)

| | |
|---|---|
| `recipe.txt` | what is left out, and the settings |
| `edits.txt` | changes inside Firefox's own files. One that no longer fits stops the packing |
| `app/window` | the window: tabs, address, menus, blocking, sleeping tabs, waiting in the background |
| `app/pages`, `app/shared` | new tab, history, passwords, settings, errors, printing |
| `src` | the packer, and `porcelain-browser`, the program that opens the browser |
| `system` | menu entry, service, and the desktop's window rules |
| `brand` | the name (one line, used everywhere) and what Mozilla's logos are replaced with |
| `look` | copied from the design repository, generated, never edited here |
| `test` | drives the browser in our desktop on a screen that isn't there |

## Waiting in the background
At login the service starts the browser without a window. It opens one nobody sees, once, so everything is loaded.
A click is then one short message on the bus. "Ready at login" in its settings turns this off.

## Security updates
`.github/workflows/release.yml` looks for a new Firefox four times a day. It packs it, tries it in the published
Porcelain OS on both processors, and publishes `v<version>-<firefox>`. The system image takes the newest release of its
series every day, and computers get it with their next system update. An edit that doesn't fit any more stops the packing,
a test that fails stops the release, and GitHub sends a mail.

- **Our own changes** raise `version`. That starts a new series, which the system image takes once its `build.sh` names it.
- **A bad release:** delete it together with its tag (`gh release delete <tag> --cleanup-tag`). The next image has the one before.
- **Once a year** Mozilla starts a new generation. An issue says so, about three months before the old one gets no more fixes.

## Blocking
EasyList and EasyPrivacy, by Firefox's own Rust blocker. It ignores rules for subdomains, a third of them all, so
`src/lists.rs` writes those in another way. New lists come every day from easylist.to.

## Dangerous sites
Mozilla's own lists (withdrawn certificates, harmful add-ons) come once a day, also while it only waits: `test/safety.py`.

Google's list needs a free key (Safe Browsing API), stored as the secret `GOOGLE_KEY`. Without one the list is left out.
Its terms allow only non-commercial use. Warnings say "may be", name Google and can be wrong, as the terms ask.

## Videos
H.264, H.265 and AAC need a decoder that isn't ours to give away. Files downloads it from Flathub once somebody asks for it
(`porcelain-files --get-video-decoder`). The Viewer uses the same one.

## Licenses
- Code: Mozilla Public License 2.0, as Firefox itself.
- `look/` (colors, sizes, kit) is art: © Porcelain OS, all rights reserved. The Feather and Lucide icons in it keep their own licenses (MIT, ISC).
- `beside/lists`: EasyList and EasyPrivacy, by their authors (easylist.to), GPL-3.0 or CC BY-SA 3.0.

Liteweb is based on Firefox. It is not officially associated with Mozilla or its products. Firefox and Mozilla are
trademarks of the Mozilla Foundation in the U.S. and other countries.
