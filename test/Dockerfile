# The machine the browser is tried in: our own desktop, with a screen that isn't there.
FROM ghcr.io/porcelain-os/porcelain-os:latest
RUN dnf5 -y --setopt=install_weak_deps=0 --setopt=tsflags=nodocs install weston grim swaybg procps-ng python3 gnupg2 dbus-daemon wtype && dnf5 clean all
RUN useradd -m u
