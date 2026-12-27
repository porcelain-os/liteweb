# Built by system/package.sh from what run.sh packed. Nothing is compiled here.
%global debug_package %{nil}
%global _build_id_links none
# Mozilla's programs stay exactly as Mozilla built them.
%global __os_install_post %{nil}
# The libraries it brings are for itself. Other programs must not find them, and the system needn't have them.
%global __provides_exclude_from ^%{_prefix}/lib64/porcelain-browser/.*$
%global __requires_exclude ^(%{own})

Name:           porcelain-browser
# Ours, then Mozilla's: 1.0-153.9.0
Version:        %{ours}
Release:        %{firefox}%{?dist}
Summary:        The Porcelain OS web browser
License:        MPL-2.0 AND MIT AND ISC AND CC-BY-SA-3.0 AND LicenseRef-Porcelain-Artwork
URL:            https://github.com/porcelain-os/liteweb

Requires:       redhat-display-fonts
# Opened while it runs, so rpm doesn't see it: sound, and the graphics chip.
Requires:       pulseaudio-libs
Requires:       mesa-libEGL
Requires:       mesa-dri-drivers

%description
The Porcelain OS web browser, with ads and trackers blocked. It waits in the background from login on, so a click opens it at once.

%install
cp -a %{packed}/. %{buildroot}/

%posttrans
# What the downloaded video decoder misses is only a stand-in for libraries the system lacks. The real ones win.
for l in %{_prefix}/lib64/porcelain-browser/nothing/*; do
  [ -e "%{_prefix}/lib64/${l##*/}" ] && rm -f "$l"
done
exit 0

%files
%license /usr/share/licenses/porcelain-browser
/usr/bin/porcelain-browser
/usr/lib64/porcelain-browser
/usr/lib/systemd/user/porcelain-browser.service
/usr/lib/systemd/user/graphical-session.target.wants/porcelain-browser.service
/usr/share/applications/porcelain-browser.desktop
/usr/share/icons/hicolor/scalable/apps/porcelain-browser.svg
