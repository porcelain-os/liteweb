/* Notes on a download where it came from, as Chrome does on Linux: Porcelain asks before it installs an app that isn't from its maker. */
import { ctypes } from "resource://gre/modules/ctypes.sys.mjs";

/** Everybody can put files on these. Whose it is are the first two parts of the address. */
const SHARED = ["github.com", "release-assets.githubusercontent.com"];

/** Only the site: the rest of an address can be a key to somebody's own files. */
export function site(address) {
  const u = URL.parse(address);
  if (!u || !/^https?:$/.test(u.protocol)) return "";
  return u.origin + (SHARED.includes(u.host) ? u.pathname.split("/").slice(0, 3).join("/") : "");
}

let set;
export const Origin = {
  note(download) {
    const { source, target } = download, from = site(source.url);
    if (source.isPrivate || !from) return;
    set ??= ctypes.open("libc.so.6").declare("setxattr", ctypes.default_abi, ctypes.int, ctypes.char.ptr, ctypes.char.ptr, ctypes.char.ptr, ctypes.size_t, ctypes.int);
    // A disk that can't keep notes, like a USB stick's, says so. That's fine.
    set(target.path, "user.xdg.origin.url", from, from.length, 0);
  },
};
