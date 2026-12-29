/* Notes on a download where it came from, as Chrome does on Linux: Porcelain asks before it installs an app that isn't from its maker. */
import { ctypes } from "resource://gre/modules/ctypes.sys.mjs";

/** Only as much as says where: what follows a "?" can be a key, and a name and password are nobody's business. */
export function plain(address) {
  const u = URL.parse(address);
  return u && /^https?:$/.test(u.protocol) ? u.origin + u.pathname : "";
}

let set;
export const Origin = {
  note(download) {
    const { source, target } = download, from = plain(source.url);
    if (source.isPrivate || !from) return;
    set ??= ctypes.open("libc.so.6").declare("setxattr", ctypes.default_abi, ctypes.int, ctypes.char.ptr, ctypes.char.ptr, ctypes.char.ptr, ctypes.size_t, ctypes.int);
    // A disk that can't keep notes, like a USB stick's, says so. That's fine.
    set(target.path, "user.xdg.origin.url", from, from.length, 0);
  },
};
