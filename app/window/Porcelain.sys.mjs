// What the browser does once, for all its windows. Loaded by the hooks in hooks.manifest.
const lazy = {};
ChromeUtils.defineESModuleGetters(lazy, {
  AboutNewTab: "resource:///modules/AboutNewTab.sys.mjs",
  PlacesUtils: "resource://gre/modules/PlacesUtils.sys.mjs",
  setTimeout: "resource://gre/modules/Timer.sys.mjs",
  setInterval: "resource://gre/modules/Timer.sys.mjs",
});

const PAGES = "chrome://porcelain/content/";
const NEW = PAGES + "new.html";
// Pages Firefox has for what ours do. The last tabs keep their name: Firefox puts them into that page.
const INSTEAD = { preferences: "settings", settings: "settings", logins: "passwords", firefoxview: "history", home: "new", newtab: "new", welcome: "new", sessionrestore: "restore", welcomeback: "restore" };
const GLASS = [PAGES, ...["neterror", "certerror", "blocked", "privatebrowsing", "tabcrashed", "restartrequired", "httpsonlyerror", ...Object.keys(INSTEAD)].map((n) => "about:" + n)];
const pref = (n) => Services.prefs.getBoolPref(n, false);

function instead(name, page) {
  const about = {
    QueryInterface: ChromeUtils.generateQI(["nsIAboutModule", "nsIFactory"]),
    createInstance: (id) => about.QueryInterface(id),
    getURIFlags: () => Ci.nsIAboutModule.ALLOW_SCRIPT | Ci.nsIAboutModule.HIDE_FROM_ABOUTABOUT,
    getChromeURI: () => Services.io.newURI(`${PAGES}${page}.html`),
    newChannel(uri, info) { const c = Services.io.newChannelFromURIWithLoadInfo(this.getChromeURI(), info); if (page === "restore") c.originalURI = uri; return c; },
  };
  Components.manager.QueryInterface(Ci.nsIComponentRegistrar).registerFactory(Services.uuid.generateUUID(), "about:" + name, "@mozilla.org/network/protocol/about;1?what=" + name, about);
}

export const Porcelain = {
  NEW,
  pages: { history: PAGES + "history.html", passwords: PAGES + "passwords.html", settings: PAGES + "settings.html" },

  start() {
    lazy.AboutNewTab.newTabURL = NEW;
    Blocking.start();
    Sleep.start();
    Ready.start();
    ChromeUtils.registerWindowActor("PorcelainError", {
      parent: { esModuleURI: PAGES + "ErrorParent.sys.mjs" },
      child: { esModuleURI: PAGES + "ErrorChild.sys.mjs", events: { DOMDocElementInserted: {}, PorcelainAsk: { wantUntrusted: true } } },
      matches: ["neterror", "certerror", "blocked", "tabcrashed", "framecrashed", "restartrequired", "httpsonlyerror"].map((n) => `about:${n}*`), allFrames: true,
    });
    Facts.start();
    for (const [name, page] of Object.entries(INSTEAD)) instead(name, page);
    Colors.look();
    // Those only an expert opens, by their address, stay Firefox's but get our colors.
    const sheets = Cc["@mozilla.org/content/style-sheet-service;1"].getService(Ci.nsIStyleSheetService);
    sheets.loadAndRegisterSheet(Services.io.newURI("chrome://porcelain-shared/content/theirs-pages.css"), sheets.USER_SHEET);
  },

  /** Before the window has tabs. */
  early(win) {
    win.isGlassPage = (u) => typeof u === "string" && GLASS.some((g) => u.startsWith(g));
    // Its size must not become the size of the next window.
    if (Ready.opening) { const r = win.document.documentElement; r.setAttribute("title", Ready.TITLE); r.removeAttribute("persist"); }
    win.gInitialPages.push(NEW, ...Object.values(Porcelain.pages), ...Object.keys(INSTEAD).map((n) => "about:" + n));
  },
  window(win) {
    if (Ready.opening) { win.gBrowser.updateTitlebar = () => {}; win.document.title = Ready.TITLE; } else Ready.used = true;
    if (win.document.documentElement.getAttribute("chromehidden")?.includes("toolbar")) win.document.documentElement.setAttribute("porcelain-small", "");
    for (const f of ["window-kit.js", "window.js", "panels.js"]) Services.scriptloader.loadSubScript(PAGES + f, win);
  },

  /** A site's own sign, or null. */
  async sign(url) {
    try { return (await lazy.PlacesUtils.favicons.getFaviconForPage(Services.io.newURI(url), 32))?.dataURI.spec ?? null; } catch { return null; }
  },

  // Favorites are bookmarks in one flat list.
  favorites: {
    get folder() { return lazy.PlacesUtils.bookmarks.toolbarGuid; },
    async all() {
      const l = [];
      await lazy.PlacesUtils.bookmarks.fetch({ parentGuid: this.folder }, (b) => { if (b.url) l.push({ guid: b.guid, url: b.url.href, title: b.title || b.url.host, index: b.index }); });
      return l.sort((a, b) => a.index - b.index);
    },
    async has(url) { let r = null; try { await lazy.PlacesUtils.bookmarks.fetch({ url }, (b) => { r = b; }); } catch {} return r; },
    add(url, title) { return lazy.PlacesUtils.bookmarks.insert({ parentGuid: this.folder, url, title }); },
    remove(guid) { return lazy.PlacesUtils.bookmarks.remove(guid); },
    rename(guid, title) { return lazy.PlacesUtils.bookmarks.update({ guid, title }); },
    move(guid, index) { return lazy.PlacesUtils.bookmarks.update({ guid, parentGuid: this.folder, index }); },
    /** Calls `f` whenever they change, as long as `win` is there. */
    watch(win, f) {
      const o = lazy.PlacesUtils.observers, kinds = ["bookmark-added", "bookmark-removed", "bookmark-moved", "bookmark-title-changed"];
      o.addListener(kinds, f); win.addEventListener("unload", () => o.removeListener(kinds, f), { once: true });
    },
  },
};

/** The browser stays in memory without a window, so that the next click opens one at once. */
export const Ready = {
  // The desktop never shows a window with this title (system/niri-browser.kdl).
  TITLE: "porcelain-browser-ready", held: false, opening: false,
  start() {
    const on = () => {
      const want = pref("porcelain.ready"); if (want === this.held) return; this.held = want;
      if (want) Services.startup.enterLastWindowClosingSurvivalArea(); else Services.startup.exitLastWindowClosingSurvivalArea();
    };
    this.listen(); on(); Services.prefs.addObserver("porcelain.ready", on); if (this.held) lazy.setTimeout(() => this.warm(), 1000);
    Services.obs.addObserver((s, t) => { if (t === "domwindowclosed") lazy.setTimeout(() => this.closed(), 0); }, "domwindowclosed");
  },
  /** `--quit` from the start program. */
  listen() {
    const h = { QueryInterface: ChromeUtils.generateQI(["nsICommandLineHandler"]), helpInfo: "", handle(c) { if (!c.handleFlag("quit", false)) return; c.preventDefault = true; Services.startup.quit(Ci.nsIAppStartup.eForceQuit); } };
    Components.manager.QueryInterface(Ci.nsIComponentRegistrar).registerFactory(Components.ID("{0d2c6c9e-5a0b-4f0e-9d5d-3c1f0e6b7a21}"), "Browser: quit", "@porcelain/quit;1", { createInstance: (i) => h.QueryInterface(i), QueryInterface: ChromeUtils.generateQI(["nsIFactory"]) });
    Services.catMan.addCategoryEntry("command-line-handler", "a-porcelain-quit", "@porcelain/quit;1", false, true);
  },
  windows() { return [...Services.wm.getEnumerator("navigator:browser")].filter((w) => !w.closed); },
  /** Opens a window nobody sees, once, and closes it when it has been drawn: everything a window needs is then loaded. A private one, so that it leaves no trace and "Last tabs" waits for the first real one. */
  warm() {
    if (this.windows().length) return;
    const a = Cc["@mozilla.org/supports-string;1"].createInstance(Ci.nsISupportsString); a.data = "about:blank";
    this.opening = true;
    const w = Services.ww.openWindow(null, "chrome://browser/content/browser.xhtml", "_blank", "chrome,all,dialog=no,private,width=640,height=400", a);
    this.window = w;
    Services.obs.addObserver(function f(x, t) {
      if (x !== w) return; Services.obs.removeObserver(f, t); Ready.opening = false;
      lazy.setTimeout(() => { w.close(); Ready.window = null; Ready.warmed = true; Services.obs.notifyObservers(null, "porcelain-ready"); }, 1200);
    }, "browser-delayed-startup-finished");
  },
  /** What otherwise happens when the browser ends. */
  async closed() {
    if (!this.held || this.windows().length || !this.used) return; this.used = false;
    if (pref("privacy.sanitize.sanitizeOnShutdown")) await ChromeUtils.importESModule("resource:///modules/Sanitizer.sys.mjs").Sanitizer.runSanitizeOnShutdown().catch(console.error);
  },
};

/** The accent the person chose in Porcelain's Settings, whose daemon works out every color that follows it. Over all the browser's own pages and windows, and never a website's. */
export const Colors = {
  last: "", sheet: null,
  async look() {
    let text = ""; try { text = await IOUtils.readUTF8(PathUtils.join(Services.env.get("XDG_RUNTIME_DIR"), "porcelain", "colors.json")); } catch {}
    if (text === this.last) return; this.last = text;
    const service = Cc["@mozilla.org/content/style-sheet-service;1"].getService(Ci.nsIStyleSheetService), before = this.sheet; this.sheet = null;
    try {
      const all = text ? JSON.parse(text) : null, set = (mode) => Object.entries(all[mode]).filter(([k, v]) => /^[a-z-]+$/.test(k) && /^rgb\([\d. /]+\)$/.test(v)).map(([k, v]) => `--color-${k}:${v}!important`).join(";");
      if (all) this.sheet = Services.io.newURI("data:text/css," + encodeURIComponent(`@-moz-document regexp("(chrome|about):(?!blank|srcdoc).*") { :root:not([data-mode]), [data-mode="light"] { ${set("light")} } [data-mode="dark"] { ${set("dark")} } @media (prefers-color-scheme: dark) { :root:not([data-mode]) { ${set("dark")} } } }`));
    } catch (e) { console.error("Colors", String(e)); }
    if (this.sheet) service.loadAndRegisterSheet(this.sheet, service.USER_SHEET);
    if (before) service.unregisterSheet(before, service.USER_SHEET);
  },
};
Porcelain.Colors = Colors;

/** What an error page wants to know. Kept ready in every process, so that it shows at once. */
const Facts = {
  last: "",
  start() {
    this.tell(); for (const t of ["network:link-status-changed", "network:offline-status-changed"]) Services.obs.addObserver(() => this.tell(), t);
  },
  async tell() {
    const link = Cc["@mozilla.org/network/network-link-service;1"].getService(Ci.nsINetworkLinkService), offline = Services.io.offline || (link.linkStatusKnown && !link.isLinkUp);
    const wifi = offline ? ((await ChromeUtils.importESModule(PAGES + "ErrorParent.sys.mjs").nm("-t", "radio", "wifi")) === "disabled" ? "off" : "on") : "on";
    const f = { offline, wifi }; if (JSON.stringify(f) === this.last) return; this.last = JSON.stringify(f);
    Services.ppmm.sharedData.set("porcelain-facts", f); Services.ppmm.sharedData.flush();
  },
};

/** Ads and trackers: Firefox's Rust blocker with our lists. */
export const Blocking = {
  start() {
    const on = () => {
      const b = pref("porcelain.block");
      Services.prefs.setBoolPref("privacy.trackingprotection.content.protection.enabled", b);
      Services.prefs.setBoolPref("privacy.trackingprotection.enabled", b);
    };
    on(); Services.prefs.addObserver("porcelain.block", on);
    // The service has to be there before it is told which lists to read.
    Services.obs.addObserver(function f(s, topic) {
      Services.obs.removeObserver(f, topic);
      Cc["@mozilla.org/content-classifier-service;1"].getService(Ci.nsIContentClassifierService);
      Blocking.tell().then(() => lazy.setTimeout(() => Blocking.renew(), 90_000)); lazy.setInterval(() => Blocking.renew(), 3_600_000);
    }, "browser-delayed-startup-finished");
  },
  // Lists come with the browser. Once a day newer ones are fetched from those who make them, into the profile.
  LISTS: ["easylist", "easyprivacy"],
  own: PathUtils.join(PathUtils.profileDir, "lists"),
  async tell() {
    const urls = [];
    for (const n of this.LISTS) {
      const p = PathUtils.join(this.own, n + ".txt"), ours = PathUtils.join(Services.dirsvc.get("GreD", Ci.nsIFile).path, "lists", n + ".txt");
      const [a, b] = await Promise.all([p, ours].map((x) => IOUtils.stat(x).catch(() => null))), use = a && (!b || a.lastModified > b.lastModified) ? [p, a] : b && [ours, b];
      if (use) urls.push(PathUtils.toFileURI(use[0]) + "?" + use[1].lastModified);
    }
    Services.prefs.getDefaultBranch("").setStringPref("privacy.trackingprotection.content.protection.test_list_urls", urls.join("|"));
  },
  // The blocker only knows the main part of an address and takes `fetch` for something of its own: src/lists.rs says more
  // and does the same with the lists that come along.
  fit(list) {
    const out = [];
    list.replace(/\n$/, "").split("\n").forEach((l, n) => {
      l = l.trim();
      if (/^[![]/.test(l)) { if (n < 24) out.push(l); return; }
      if (!l || /#[@?$%]?#/.test(l)) return;
      const o = l.includes("$") ? l.slice(l.lastIndexOf("$") + 1).split(",") : [];
      if (o.includes("xmlhttprequest") && !o.includes("other")) l += ",other"; else if (o.includes("~xmlhttprequest") && !o.includes("~other")) l += ",~other";
      const m = /^(@@)?\|\|(?:www\.)?(([A-Za-z0-9._-]*).*)$/.exec(l);
      if (!m || m[3].split(".").filter(Boolean).length < 3) out.push(l); else out.push(`${m[1] ?? ""}://${m[2]}`, `${m[1] ?? ""}.${m[2]}`);
    });
    return out.join("\n") + "\n";
  },
  async renew() {
    if (!pref("porcelain.block") || Services.io.offline || Date.now() - Services.prefs.getIntPref("porcelain.lists.asked", 0) * 1000 < 86_400_000) return;
    let all = true;
    for (const n of this.LISTS) {
      try {
        const r = await fetch(`https://easylist.to/easylist/${n}.txt`, { credentials: "omit", cache: "no-store" }), t = await r.text();
        // Only a whole list replaces the one in use.
        if (!r.ok || !t.startsWith("[Adblock Plus") || t.length < 500_000) throw new Error(`${n}: ${r.status}`);
        await IOUtils.makeDirectory(this.own); await IOUtils.writeUTF8(PathUtils.join(this.own, n + ".txt"), this.fit(t), { tmpPath: PathUtils.join(this.own, n + ".new") });
      } catch (e) { all = false; console.error("Blocking list", String(e)); }
    }
    Services.prefs.setIntPref("porcelain.lists.asked", Math.floor(Date.now() / 1000) - (all ? 0 : 82_800)); await this.tell();
  },
};

/** Tabs nobody looked at for a while give their memory back. Never one that plays, or that has something typed in. */
export const Sleep = {
  start() { lazy.setInterval(() => this.look(), 60_000); },
  look() {
    if (!pref("porcelain.sleep")) return;
    const after = Services.prefs.getIntPref("porcelain.sleep.minutes", 10) * 60_000;
    for (const win of Services.wm.getEnumerator("navigator:browser")) {
      for (const t of win.gBrowser?.tabs ?? []) {
        if (t.selected || !t.linkedPanel || t.soundPlaying || t.hasAttribute("busy") || t.hasAttribute("sharing") || t.hasAttribute("pictureinpicture") || Date.now() - t.lastAccessed < after) continue;
        this.one(win, t);
      }
    }
  },
  async one(win, t) {
    const b = t.linkedBrowser;
    if (!/^https?:/.test(b.currentURI.spec) || await typed(b)) return;
    if (!t.selected) win.gBrowser.discardBrowser(t, true);
  },
};
/** Would sleeping lose something? What the page itself wants to ask about before closing, or a form with words in it. */
async function typed(b) {
  try {
    if (b.browsingContext.currentWindowContext?.needsBeforeUnload) return true;
    const { SessionStore } = ChromeUtils.importESModule("resource:///modules/sessionstore/SessionStore.sys.mjs"), { TabStateFlusher } = ChromeUtils.importESModule("resource:///modules/sessionstore/TabStateFlusher.sys.mjs");
    await TabStateFlusher.flush(b); // What is known without asking the page can be seconds old.
    const words = (f) => !!f && (Object.values(f.id || {}).concat(Object.values(f.xpath || {})).some((v) => typeof v === "string" && v.trim()) || !!f.innerHTML || (f.children || []).some(words));
    return words(JSON.parse(SessionStore.getTabState(b.documentGlobal.gBrowser.getTabForBrowser(b))).formdata);
  } catch { return true; }
}
Porcelain.Sleep = Sleep;

/** The video decoder is somebody else's and patented, so it never comes with the system. Files downloads it for whoever wants one. */
export const Decoder = {
  asked: new Set(),
  get there() { return IOUtils.exists(PathUtils.join(Services.env.get("XDG_DATA_HOME") || PathUtils.join(Services.dirsvc.get("Home", Ci.nsIFile).path, ".local", "share"), "porcelain", "video-decoder", "libavcodec.so.61")); },
  /** Its size as the system's list has it. */
  async size() {
    const kind = Services.sysinfo.getProperty("arch"), t = await IOUtils.readUTF8("/usr/share/porcelain/video-decoder").catch(() => "");
    return Number(t.split("\n").map((l) => l.split(" ")).find((l) => l[0] === kind)?.[2]) || 15_000_000;
  },
  /** Says how much is there, and gives "done" or why not. `stop.now()` ends it. */
  async get(say, stop) {
    const { Subprocess } = ChromeUtils.importESModule("resource://gre/modules/Subprocess.sys.mjs");
    let p, rest = "", last = "no-internet"; try { p = await Subprocess.call({ command: "/usr/bin/porcelain-files", arguments: ["--get-video-decoder"] }); } catch { return "unfit"; }
    stop.now = () => { last = "stopped"; p.kill(5000); };
    for (let s; (s = await p.stdout.readString());) {
      const l = (rest + s).split("\n"); rest = l.pop();
      for (const [k, v] of l.map((x) => x.split(" "))) { if (k === "at") say(Number(v)); else if (last !== "stopped" && (k === "done" || k === "failed")) last = v || k; }
    }
    await p.wait(); return last;
  },
  /** Firefox looks for a decoder once. The tabs come back. */
  restart() {
    const no = Cc["@mozilla.org/supports-PRBool;1"].createInstance(Ci.nsISupportsPRBool); Services.obs.notifyObservers(no, "quit-application-requested", "restart"); if (no.data) return;
    Services.prefs.setBoolPref("browser.sessionstore.resume_session_once", true);
    // Not an attempt: waiting in the background is there to outlast those.
    Services.startup.quit(Ci.nsIAppStartup.eForceQuit | Ci.nsIAppStartup.eRestart);
  },
};
Porcelain.Decoder = Decoder;
