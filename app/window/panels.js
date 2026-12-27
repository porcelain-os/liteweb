// The menu, the panels under the buttons, and what Firefox's own commands open instead of its own windows.
(() => {
  const { Kit, h, panel, sign, parts, hidden } = P, lazy = {};
  ChromeUtils.defineESModuleGetters(lazy, {
    Downloads: "resource://gre/modules/Downloads.sys.mjs", DownloadUtils: "resource://gre/modules/DownloadUtils.sys.mjs", FileUtils: "resource://gre/modules/FileUtils.sys.mjs",
    ContentBlockingAllowList: "resource://gre/modules/ContentBlockingAllowList.sys.mjs", SitePermissions: "resource:///modules/SitePermissions.sys.mjs",
    SearchService: "moz-src:///toolkit/components/search/SearchService.sys.mjs", Sanitizer: "resource:///modules/Sanitizer.sys.mjs",
  });
  const line = () => h("div", { class: "line" }), small = (t, c = "") => h("span", { class: "small quiet " + c }, t);
  const cmd = (id) => document.getElementById(id).doCommand();
  const page = (n) => switchToTabHavingURI(Porcelain.pages[n], true, { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() });
  const go = (url, ev) => openTrustedLinkIn(url, ev && (ev.ctrlKey || ev.button === 1) ? "tab" : "current");
  P.page = page; P.go = go;

  // ---- The menu
  P.menu = async () => {
    const r = parts.more.getBoundingClientRect(), favorites = await Porcelain.favorites.all(), web = !P.ours(), zoom = Math.round(ZoomManager.zoom * 100);
    Kit.menu([
      { icon: "plus", text: "New window", key: "Ctrl N", run: () => OpenBrowserWindow() },
      { icon: "eye-off", text: "Private window", key: "Ctrl Shift P", run: () => OpenBrowserWindow({ private: true }) }, "-",
      { icon: "star", text: "Favorites", off: !favorites.length, items: favorites.slice(0, 18).map((f) => ({ icon: sign(f.url), text: f.title, run: () => go(f.url) })) },
      { icon: "clock", text: "History", key: "Ctrl H", run: () => page("history") },
      { icon: "key", text: "Passwords", run: () => page("passwords") }, "-",
      { icon: "search", text: "Find", key: "Ctrl F", off: !web, run: () => gLazyFindCommand("onFindCommand") },
      { icon: "printer", text: "Print", key: "Ctrl P", off: !web, run: () => cmd("cmd_print") },
      { icon: "zoom-in", text: "Zoom", off: !web, items: [{ text: "Bigger", key: "Ctrl +", run: () => FullZoom.enlarge() }, { text: "Smaller", key: "Ctrl -", run: () => FullZoom.reduce() }, { text: zoom === 100 ? "100%" : `${zoom}% to 100%`, key: "Ctrl 0", off: zoom === 100, run: () => FullZoom.reset() }] }, "-",
      { icon: "settings", text: "Settings", run: () => page("settings") },
    ], { right: r.right, y: r.bottom + 6, closed: () => parts.more.classList.remove("lit") });
    parts.more.classList.add("lit");
  };

  // ---- Favorites
  P.star = async () => {
    const u = P.uri().spec; if (!/^https?:/.test(u)) return;
    const b = await Porcelain.favorites.has(u);
    if (b) await Porcelain.favorites.remove(b.guid); else await Porcelain.favorites.add(u, gBrowser.selectedBrowser.contentTitle || P.uri().host);
  };

  // ---- Tabs
  P.tabs = () => panel(parts.allTabs, 336, (done) => {
    const list = h("div", {}), draw = (w = "") => list.replaceChildren(...gBrowser.visibleTabs.filter((t) => t.label.toLowerCase().includes(w.toLowerCase()) || t.linkedBrowser.currentURI.spec.includes(w)).map((t) => {
      const asleep = !t.linkedPanel, sound = t.soundPlaying || t.muted;
      const b = sound && Kit.iconButton(t.muted ? "volume-x" : "volume-2", t.muted ? "Unmute" : "Mute", { size: 14, onclick: (ev) => { ev.stopPropagation(); t.toggleMuteAudio(); setTimeout(() => draw(w), 60); } });
      return h("div", { class: "row hot" + (asleep ? " asleep" : ""), onclick: () => { done(); gBrowser.selectedTab = t; } }, tabSign(t), h("span", { class: "words elide", style: "flex:1" + (t.selected ? ";font-weight:500" : "") }, t.label), b || (asleep && Kit.icon("moon", 14, "quiet")));
    }));
    draw(); const f = Kit.field({ hint: "Search tabs", icon: "search", change: draw, enter: () => list.firstElementChild?.click() }); f.querySelector("input").setAttribute("autofocus", "");
    return [h("div", { style: "padding:6px 6px 9px" }, f), Kit.scroller(list, { cls: "tablist" })];
  }, { right: true });
  const tabSign = (t) => { const i = t.getAttribute("image"), u = t.linkedBrowser.currentURI.spec, own = { [Porcelain.pages.history]: "clock", [Porcelain.pages.passwords]: "key", [Porcelain.pages.settings]: "settings", [Porcelain.NEW]: "search" }[u]; return own || !i ? Kit.icon(own || "globe", 14) : h("img", { class: "favicon", alt: "", src: i || "chrome://porcelain-shared/content/icons/globe.svg" }); };

  gBrowser.tabContainer.addEventListener("contextmenu", (ev) => {
    ev.preventDefault(); ev.stopPropagation(); const t = ev.target.closest("tab"); if (!t) return;
    const more = gBrowser.visibleTabs.length > 1, web = /^https?:/.test(t.linkedBrowser.currentURI.spec);
    Kit.menu([
      { text: "Reload", key: "Ctrl R", run: () => gBrowser.reloadTab(t) },
      { text: t.muted ? "Unmute" : "Mute", off: !web, run: () => t.toggleMuteAudio() },
      { text: "Duplicate", run: () => duplicateTabIn(t, "tab") },
      { text: "Move to new window", off: !more, run: () => gBrowser.replaceTabWithWindow(t) }, "-",
      { text: "Close", key: "Ctrl W", run: () => gBrowser.removeTab(t, { animate: true }) },
      { text: "Close others", off: !more, run: () => gBrowser.removeAllTabsBut(t) },
      { text: "Reopen closed tab", key: "Ctrl Shift T", off: !SessionStore.getClosedTabCount(window), run: () => cmd("History:RestoreLastClosedTabOrWindowOrSession") },
    ], { x: ev.clientX, y: ev.clientY });
  }, true);
  // Nothing else in the rows has a menu of Firefox's, except a text being typed.
  gNavToolbox.addEventListener("contextmenu", (ev) => { if (!ev.composedTarget?.closest?.("input, .urlbar-input")) ev.preventDefault(); }, true);

  // ---- The shield: blocking on this site, and what the site uses
  const used = () => { const { webRTC: s, geo: g } = gBrowser.selectedBrowser._sharingState ?? {}; return { camera: !!s?.camera, microphone: !!s?.microphone, screen: !!s?.screen, geo: !!g }; };
  const blockedHere = () => { let n = 0; try { for (const l of Object.values(JSON.parse(gBrowser.selectedBrowser.getContentBlockingLog()))) for (const [state, on, times] of l) if (on && state & Ci.nsIWebProgressListener.STATE_BLOCKED_TRACKING_CONTENT) n += times; } catch {} return n; };
  P.blockedHere = blockedHere;
  P.shield = () => panel(parts.shield, 300, (done) => {
    const b = gBrowser.selectedBrowser, can = lazy.ContentBlockingAllowList.canHandle(b), off = can && lazy.ContentBlockingAllowList.includes(b), n = blockedHere(), u = used(), everywhere = Services.prefs.getBoolPref("porcelain.block");
    const site = () => done();
    const rows = [Kit.row({ icon: "shield", text: "Block ads and trackers", end: Kit.toggle(everywhere && !off, async (on) => {
      if (on && !everywhere) Services.prefs.setBoolPref("porcelain.block", true);
      on ? lazy.ContentBlockingAllowList.remove(b) : lazy.ContentBlockingAllowList.add(b);
      setTimeout(() => { site(); BrowserCommands.reload(); }, 260);
    }, { label: "Block ads and trackers", disabled: !can }) }), h("div", { class: "row", style: "padding-left:40px;min-height:27px" }, small(off || !everywhere ? "Off here" : n === 1 ? "1 blocked here" : `${n} blocked here`))];
    const kinds = [["camera", "video", "Camera"], ["microphone", "mic", "Microphone"], ["geo", "map-pin", "Location"]];
    const asked = kinds.filter(([k]) => u[k] || lazy.SitePermissions.getForPrincipal(b.contentPrincipal, k, b).state !== lazy.SitePermissions.UNKNOWN);
    if (parts.shield.getAttribute("aria-label") === "Not secure") rows.unshift(h("div", { class: "row" }, Kit.icon("unlock", 16), h("span", {}, "Not secure")), line());
    if (asked.length) rows.push(line());
    for (const [k, icon, name] of asked) rows.push(Kit.row({ icon, text: name, end: Kit.toggle(lazy.SitePermissions.getForPrincipal(b.contentPrincipal, k, b).state === lazy.SitePermissions.ALLOW, (on) => {
      lazy.SitePermissions.setForPrincipal(b.contentPrincipal, k, on ? lazy.SitePermissions.ALLOW : lazy.SitePermissions.BLOCK, lazy.SitePermissions.SCOPE_PERSISTENT, b);
      if (!on && k !== "geo") { try { webrtcUI.stopSharingStreams?.([...webrtcUI.getActiveStreams(true, true, true)].filter((x) => x.browser === b), k === "camera", k === "microphone"); } catch (e) { console.error(e); } }
    }, { label: name }) }));
    return rows;
  });

  // ---- Downloads
  const kind = (n) => ({ pdf: "file-text", zip: "archive", gz: "archive", xz: "archive", "7z": "archive", rar: "archive", tar: "archive", jpg: "image", jpeg: "image", png: "image", gif: "image", webp: "image", avif: "image", mp3: "music", flac: "music", ogg: "music", wav: "music", m4a: "music", mp4: "film", mkv: "film", webm: "film", mov: "film" })[n.split(".").pop().toLowerCase()] || "file";
  const size = (n) => lazy.DownloadUtils.convertByteUnits(n).join(" ").replace("bytes", "B");
  const items = []; let redraw = null;
  const listing = lazy.Downloads.getList(hidden ? lazy.Downloads.PRIVATE : lazy.Downloads.PUBLIC);
  const going = () => items.some((d) => !d.stopped);
  const badge = () => { parts.downloads.classList.toggle("using", going()); redraw?.(); };
  listing.then((l) => {
    let ready = false; const view = { onDownloadBatchEnded: () => { ready = true; },
      onDownloadAdded: (d) => { items.unshift(d); badge(); if (ready && !d.stopped && document.hasFocus() && P.shown?.anchor !== parts.downloads) P.downloads(); },
      onDownloadChanged: badge, onDownloadRemoved: (d) => { items.splice(items.indexOf(d), 1); badge(); } };
    l.addView(view); window.addEventListener("unload", () => l.removeView(view), { once: true });
  });
  const one = (d) => {
    const name = PathUtils.filename(d.target.path), act = (icon, label, onclick) => Kit.iconButton(icon, label, { size: 14, onclick: (ev) => { ev.stopPropagation(); onclick(); } });
    const drop = async () => { await d.finalize(true).catch(() => {}); (await listing).remove(d); };
    const e = h("div", { class: "transfer hot" }), text = (a, bad) => h("div", { class: "small elide " + (bad ? "bad" : "quiet"), style: "margin-top:3px" }, a);
    const box = (...x) => h("div", { style: "flex:1;min-width:0" }, h("div", { class: "words elide" }, name), ...x);
    let bar, under, was;
    e.set = () => {
      const state = d.succeeded ? (d.target.exists === false ? "gone" : "done") : d.error?.becauseBlockedByReputationCheck || d.error?.becauseBlocked ? "danger" : d.error ? "wrong" : d.canceled ? (d.hasPartialData ? "held" : "canceled") : "going";
      if (state !== was) {
        was = state; bar = under = null; const icon = Kit.icon(state === "danger" ? "alert-triangle" : kind(name), 24, "quiet"); e.onclick = null;
        if (state === "going" || state === "held") {
          bar = d.hasProgress ? Kit.incoming(d.progress / 100) : Kit.progress(); under = text("");
          e.replaceChildren(icon, box(bar, under), act(state === "held" ? "play" : "pause", state === "held" ? "Go on" : "Pause", () => (state === "held" ? d.start().catch(() => {}) : d.cancel())), act("x", "Stop", drop));
        } else if (state === "done") { e.replaceChildren(icon, box(text(size(d.target.size))), act("folder", "Show in Files", () => new lazy.FileUtils.File(d.target.path).reveal())); e.onclick = () => { d.launch().catch(console.error); P.shown?.done(); }; }
        else if (state === "danger") e.replaceChildren(icon, box(text("Dangerous, not saved", true)), act("x", "Remove", drop));
        else e.replaceChildren(icon, box(text({ gone: "Moved or deleted", wrong: "Stopped, no connection", canceled: "Stopped" }[state])), state !== "gone" && act("rotate-cw", "Try again", () => d.start().catch(() => {})), act("x", "Remove", drop));
      }
      if (bar) {
        if (d.hasProgress) bar.set?.(d.progress / 100);
        const left = d.speed && d.totalBytes ? Math.ceil((d.totalBytes - d.currentBytes) / d.speed) : null;
        under.textContent = state === "held" ? "Paused" : (d.totalBytes ? `${size(d.currentBytes)} of ${size(d.totalBytes)}` : size(d.currentBytes)) + (left == null ? "" : left < 90 ? `, ${left} seconds` : `, ${Math.round(left / 60)} minutes`);
      }
    };
    e.set(); return e;
  };
  P.downloads = () => {
    const rows = new Map(), e = panel(parts.downloads, 372, (done) => {
      const list = h("div", {}), foot = h("button", { class: "row hot", onclick: async () => { done(); new lazy.FileUtils.File(await lazy.Downloads.getPreferredDownloadsDirectory()).launch(); } }, Kit.icon("folder", 16), h("span", { class: "words" }, "Open Downloads"));
      const none = h("div", { class: "row quiet" }, "Nothing yet");
      redraw = () => {
        const l = items.slice(0, 8); for (const d of rows.keys()) if (!l.includes(d)) { rows.get(d).remove(); rows.delete(d); }
        l.forEach((d, i) => { if (!rows.has(d)) rows.set(d, one(d)); const r = rows.get(d); r.set(); if (list.children[i] !== r) list.insertBefore(r, list.children[i] || null); });
        l.length ? none.remove() : list.append(none);
      };
      redraw(); return [list, line(), foot];
    }, { right: true });
    if (e) e.gone = () => { redraw = null; };
  };

  // ---- Clearing history
  P.clear = () => {
    const what = { history: true, cookies: false, cache: true }; let span = 1;
    const tick = (t, k) => h("div", {}, Kit.check(t, what[k], (v) => { what[k] = v; }));
    Kit.dialog({
      title: "Clear history", inside: h("div", { class: "inside" }, Kit.segments(["Last hour", "Today", "Everything"], span, (i) => { span = i; }, "From"), h("div", {}, tick("Visited sites", "history"), tick("Cookies and sign-ins", "cookies"), tick("Saved copies of pages", "cache"))),
      buttons: [{ text: "Cancel" }, { text: "Clear", red: true, run: async () => {
        const S = lazy.Sanitizer, range = S.getClearRange([S.TIMESPAN_HOUR, S.TIMESPAN_TODAY, S.TIMESPAN_EVERYTHING][span]);
        const l = [what.history && "historyFormDataAndDownloads", what.cookies && "cookiesAndStorage", what.cache && "cache"].filter(Boolean);
        if (l.length) await S.sanitize(l, { ignoreTimespan: !range, range });
        Services.obs.notifyObservers(null, "porcelain-cleared");
      } }],
    });
  };

  // ---- A video that needs the decoder
  P.decoder = async (b) => {
    const D = Porcelain.Decoder, site = b.currentURI.asciiHost || b.currentURI.spec; if (P.asksDecoder || D.asked.has(site)) return; P.asksDecoder = true;
    const over = () => { D.asked.add(site); P.asksDecoder = false; }, mb = (n) => Math.round(n / 1e6);
    const show = (o) => { const e = Kit.dialog(o), o2 = new MutationObserver(() => { if (e.isConnected && !e.dataset.gone) return; o2.disconnect(); if (!e.goes) over(); }); o2.observe(e, { attributes: true }); return e; };
    const button = (text, run) => ({ text, main: true, run });
    const ready = () => show({ title: "Restart to play videos", buttons: [{ text: "Later" }, button("Restart", () => D.restart())] });
    const all = await D.size();
    const get = async () => {
      const stop = {}, bar = Kit.incoming(0), text = h("div", { class: "quiet" }, `0 of ${mb(all)} MB`);
      const e = show({ title: "Downloading the video decoder", inside: h("div", {}, text, h("div", { style: "margin-top:12px" }, bar)), buttons: [{ text: "Cancel", run: () => stop.now?.() }] });
      const r = await D.get((v) => { bar.set(v); text.textContent = `${mb(v * all)} of ${mb(all)} MB`; }, stop); if (r === "stopped") return;
      e.goes = true; e.querySelector(".buttons button").click();
      if (r === "done") ready();
      else show({ title: "Couldn't download the video decoder", text: { "no-internet": "No internet", "no-space": "The disk is full" }[r] || "It doesn't fit this computer", buttons: [{ text: "Cancel" }, button("Try again", get)] });
    };
    if (await D.there) ready(); else show({ title: "External video decoder needed", text: `${mb(all)} MB`, buttons: [{ text: "Cancel" }, button("Download", get)] });
  };

  // ---- Which search, asked once
  P.engines = async () => { await lazy.SearchService.init(); return ["Google", "DuckDuckGo", "Seznam", "Startpage"].map((n) => lazy.SearchService.getEngineByName(n)).filter(Boolean); };
  P.setEngine = (e) => lazy.SearchService.setDefault(e, lazy.SearchService.CHANGE_REASON?.USER ?? 1);
  P.ask = async () => {
    const l = await P.engines(); if (!l.length || Services.prefs.getBoolPref("porcelain.asked")) return; let at = 0;
    Kit.dialog({ title: "Search with", inside: h("div", {}, l.map((e, i) => h("div", { style: "display:flex;align-items:center;min-height:36px" }, Kit.radio("search", e.name, i === 0, () => { at = i; })))),
      buttons: [{ text: "Continue", main: true, run: async () => { await P.setEngine(l[at]); Services.prefs.setBoolPref("porcelain.asked", true); gURLBar.focus(); } }] });
  };

  // ---- Firefox's commands lead to our pages
  const to = (o, names, f) => { for (const n of names) if (o && n in o) o[n] = f; };
  document.getElementById("key_search2")?.setAttribute("command", "Tools:Downloads"); // Ctrl J
  to(PlacesCommandHook, ["bookmarkPage"], () => P.star());
  to(PlacesCommandHook, ["showPlacesOrganizer"], () => page("history"));
  to(SidebarController, ["toggle", "show"], (id) => { if (/history/i.test(id || "")) page("history"); return Promise.resolve(false); });
  to(BrowserCommands, ["downloadsUI"], () => P.downloads());
  to(window.BrowserAddonUI, ["openAddonsMgr"], () => page("settings"));
  to(lazy.Sanitizer, ["showUI"], (w) => (w || window).P?.clear());
  window.openPreferences = () => page("settings");
  to(PanelUI, ["show", "toggle"], () => P.menu());

  // ---- The page's right click: what people use, not everything Firefox can do
  const KEEP = new Set(("openlinkintab openlink openlinkprivate savelink copylink copyemail copyphone media-play media-pause media-mute media-unmute media-loop media-playbackrate video-fullscreen video-pictureinpicture leave-dom-fullscreen " +
    "viewimage saveimage copyimage-contents copyimage savevideo saveaudio copyvideourl copyaudiourl undo redo cut copy paste paste-no-formatting delete selectall reveal-password savepage searchselect print-selection " +
    "pdfjs-undo pdfjs-redo pdfjs-cut pdfjs-copy pdfjs-paste pdfjs-delete pdfjs-select-all").split(" ").map((n) => "context-" + n));
  const pageMenu = document.getElementById("contentAreaContextMenu");
  const NAMES = { openlinkintab: "Open in new tab", openlink: "Open in new window", openlinkprivate: "Open in private window", savelink: "Save link", copylink: "Copy link", copyemail: "Copy email address", copyphone: "Copy phone number", "video-fullscreen": "Full screen", "leave-dom-fullscreen": "Leave full screen", "video-pictureinpicture": "Picture in picture",
    viewimage: "Open picture in new tab", saveimage: "Save picture", "copyimage-contents": "Copy picture", copyimage: "Copy picture's address", savevideo: "Save video", saveaudio: "Save sound", copyvideourl: "Copy video's address", copyaudiourl: "Copy sound's address", selectall: "Select all", "paste-no-formatting": "Paste as plain text", savepage: "Save page", "reveal-password": "Show password", "print-selection": "Print selection" };
  for (const [id, name] of Object.entries(NAMES)) { const e = document.getElementById("context-" + id); if (e) { e.removeAttribute("data-l10n-id"); e.setAttribute("label", name); } }
  pageMenu.addEventListener("popupshowing", (ev) => {
    if (ev.target !== pageMenu || ev.defaultPrevented) return;
    let last = null, any = false;
    for (const e of pageMenu.children) {
      if (e.localName === "menuseparator") { e.hidden = !any || !!last; if (!e.hidden) last = e; continue; }
      if (!KEEP.has(e.id) && !/^spell-(?!dictionaries|add-dictionaries)|^fill-login$/.test(e.id) && !e.classList.contains("spell-suggestion")) e.hidden = true;
      if (!e.hidden) { any = true; last = null; }
    }
    if (last) last.hidden = true; if (!any) ev.preventDefault();
  });
})();
