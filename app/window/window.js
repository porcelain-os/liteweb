// The browser's window: our tabs row, address row and what belongs to them, around Firefox's machinery.
// Loaded into every window after the kit (window-kit.js). `gBrowser`, `gURLBar`... are Firefox's.
var Porcelain = ChromeUtils.importESModule("chrome://porcelain/content/Porcelain.sys.mjs").Porcelain;

var P = (() => {
  const doc = document, root = doc.documentElement, hidden = PrivateBrowsingUtils.isWindowPrivate(window);
  const sheet = new CSSStyleSheet(); sheet.replaceSync(kitStyles);
  const own = new CSSStyleSheet(); own.replaceSync(`
    :host { display: contents; } .porcelain { display: contents; } .group { display: flex; align-items: center; gap: 6px; flex: none; }
    .tight { gap: 0; } .in-field { display: flex; } .control { width: var(--title-bar-button-width); height: var(--title-bar-icon-box); display: flex; align-items: center; justify-content: center; color: var(--color-secondary-text); }
    .control:hover { color: var(--color-text); } .full svg:not(.halo) { fill: currentColor; } .bad { color: var(--color-red-words); } .using .icon { color: var(--color-accent); }
    .panel { padding: 6px; } .panel .row { padding: 0 12px; } .panel .pad { padding: 12px; display: grid; gap: 12px; } .ends { display: flex; justify-content: flex-end; gap: 9px; }
    .panel .icon-button { margin-right: -6px; } .panel .transfer { display: flex; align-items: center; gap: 12px; padding: 9px 12px; } .panel .line { margin: 6px var(--menu-separator-inset); }
    .asleep img { opacity: .45; } .favicon { width: 16px; height: 16px; flex: none; border-radius: 3px; object-fit: contain; } .tablist { max-height: 347px; }
    /* The kit measures its popups here, unseen; then each one moves into a desktop popup of its own (lift). */
    #popups { position: fixed; inset: 0; visibility: hidden; pointer-events: none; } #popups > .blocker { visibility: visible; pointer-events: auto; }
    .lifted { display: block; } .lifted > .popup { position: relative; inset: auto !important; translate: none !important; --filter: none; --shadow: inset 0 0 0 1px var(--color-menu-edge); } .lifted > .dialog { border-radius: var(--radius-card); } .lifted > .tip { --tint: var(--color-solid); }
    #catch { position: fixed; inset: 0; display: none; pointer-events: auto; } #catch.on { display: block; }`);

  // ---- Light and dark, Reduce transparency
  const places = [], dark = matchMedia("(prefers-color-scheme: dark)");
  const look = () => {
    const mode = hidden || dark.matches ? "dark" : "light";
    for (const e of [root, ...places]) e.dataset.mode = mode;
  };
  dark.addEventListener("change", look);
  const solid = async () => {
    let s = {}; try { s = await IOUtils.readJSON(PathUtils.join(Services.dirsvc.get("Home", Ci.nsIFile).path, ".config", "porcelain", "settings.json")); } catch {}
    const a = s.appearance || {}, on = !!(a.reduce_transparency ?? a["reduce-transparency"]);
    for (const e of [root, ...places]) e.toggleAttribute("data-solid", on);
  };
  addEventListener("activate", () => { solid(); Porcelain.Colors.look(); }); solid();

  /** A closed-off corner of the window where the kit's styles rule. */
  const corner = (id) => {
    const host = doc.createElement("div"), inside = doc.createElement("div"); host.id = id; inside.className = "porcelain";
    const s = host.attachShadow({ mode: "open" }); s.adoptedStyleSheets = [sheet, own]; s.append(inside); places.push(inside); inside.dataset.mode = root.dataset.mode || "light";
    return { host, inside, shadow: s };
  };
  const top = corner("porcelain-top"), caught = doc.createElement("div"), popups = doc.createElement("div");
  popups.id = "popups"; caught.id = "catch"; top.inside.append(caught, popups); doc.body.append(top.host);

  // The kit asks its page for things; here it gets this window's corner instead.
  const page = {
    documentElement: root,
    getElementById: (id) => top.shadow.getElementById(id),
    get activeElement() { for (const l of lifted.values()) if (l.shadow.activeElement) return l.shadow.activeElement; return top.shadow.activeElement || doc.activeElement; },
    createElement(tag) {
      const e = doc.createElementNS("http://www.w3.org/1999/xhtml", tag);
      // The only text the kit ever parses is its icons.
      if (tag === "template") return { set innerHTML(t) { this.content = new DOMParser().parseFromString(t.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"'), "image/svg+xml"); this.content = { firstChild: doc.importNode(this.content.documentElement, true) }; } };
      return e;
    },
  };
  const { Kit, h, iconShapes, close } = makeKit(page, (...a) => (a[0] === "keydown" ? doc : top.shadow).addEventListener(...a), (...a) => (a[0] === "keydown" ? doc : top.shadow).removeEventListener(...a));
  const drawn = new Map();
  Kit.icon = (name, size = 16, cls = "") => {
    if (!drawn.has(name)) {
      const s = iconShapes(name), d = new DOMParser().parseFromString(`<g xmlns="http://www.w3.org/2000/svg"><svg class="halo" viewBox="0 0 24 24">${s}</svg><svg viewBox="0 0 24 24">${s}</svg></g>`, "image/svg+xml");
      drawn.set(name, d.documentElement);
    }
    const e = h("span", { class: "icon " + cls, style: `--size:${size}px;--n:${size}`, "aria-hidden": "true" });
    e.append(...[...doc.importNode(drawn.get(name), true).children]); return e;
  };
  /** A site's own sign. Its default is our globe. */
  const sign = (url) => h("img", { class: "favicon", alt: "", src: url ? "page-icon:" + url : "chrome://porcelain-shared/content/icons/globe.svg" });

  // Firefox can't blur what lies under a part of its own window, the desktop can. So every menu, panel, dialog and
  // name label becomes a popup of the desktop, at the place the kit gave it.
  const lifted = new Map(), sheets = doc.getElementById("mainPopupSet") || doc.body;
  const lift = (e) => {
    const w = e.offsetWidth, t = e.offsetHeight, tip = e.matches(".tip"), big = e.matches(".dialog"), x = big ? (innerWidth - w) / 2 : e.offsetLeft, y = big ? Math.max(6, innerHeight * .42 - t / 2) : e.offsetTop;
    const c = corner("porcelain-lifted"), p = doc.createXULElement("panel"); p.className = "porcelain-popup"; c.inside.className += " lifted";
    c.inside.toggleAttribute("data-solid", root.hasAttribute("data-solid"));
    for (const [k, v] of [["noautofocus", "true"], ["animate", "false"], ["consumeoutsideclicks", "true"]]) p.setAttribute(k, v);
    // A name label must not catch the mouse. Firefox then makes it a plain piece of the window, without blur.
    if (tip) for (const [k, v] of [["noautohide", "true"], ["mousethrough", "always"]]) p.setAttribute(k, v);
    // The desktop closes a popup when something else is clicked.
    p.addEventListener("popuphidden", (ev) => { if (ev.target !== p || !e.isConnected || tip) return; if (!e.dataset.gone) shown?.e === e ? shown.done() : e.done ? e.done() : e.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); e.remove(); });
    p.append(c.host); const under = [...lifted].filter(([o]) => o.isConnected && !o.dataset.gone).at(-1)?.[1].p; /* one that is closing would take it along */ (under?.matches(":not([noautohide])") && !tip ? under : sheets).append(p); const focus = tip ? null : e.querySelector("[autofocus], input") || e;
    lifted.set(e, { shadow: c.shadow, p }); c.inside.append(e);
    new MutationObserver((_, o) => { if (e.isConnected) return; o.disconnect(); lifted.delete(e); places.splice(places.indexOf(c.inside), 1); p.hidePopup(); p.remove(); }).observe(c.inside, { childList: true });
    p.openPopup(root, { position: "topleft topleft", x: Math.round(x), y: Math.round(y) });
    focus?.focus({ preventScroll: true, focusVisible: false });
    new MutationObserver(cover).observe(e, { attributes: true, attributeFilter: ["data-gone"] });
  };
  // While something is open, a click anywhere else only closes it.
  const cover = () => { const on = [...lifted.keys()].some((e) => !e.matches(".tip") && !e.dataset.gone); caught.classList.toggle("on", on); if (on && gURLBar?.view?.isOpen) gURLBar.view.close(); };
  new MutationObserver(() => { for (const e of [...popups.children]) if (!e.matches(".blocker")) lift(e); cover(); }).observe(popups, { childList: true });

  /** A panel under something. `make` gets its close function and gives what is inside. */
  let shown = null;
  const panel = (anchor, wide, make, { right } = {}) => {
    if (shown?.anchor === anchor) return shown.done();
    Kit.closeMenus(); shown?.done();
    const e = h("div", { class: "popup menu glass over opening panel", role: "dialog", tabindex: "-1", style: `width:${wide}px` });
    const out = (ev) => { if (!e.contains(ev.target)) { ev.stopPropagation(); done(); } };
    const done = () => { if (shown?.e !== e) return; shown = null; anchor.classList.remove("lit"); top.shadow.removeEventListener("pointerdown", out, true); const had = e.contains(page.activeElement); close(e); e.gone?.(); if (had) gBrowser.selectedBrowser.focus(); };
    e.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { ev.stopPropagation(); done(); } });
    shown = { e, anchor, done }; anchor.classList.add("lit");
    e.append(...[make(done, e)].flat().filter(Boolean)); popups.append(e);
    const r = anchor.getBoundingClientRect(), left = right ? r.right - wide + 4 : r.left - 4;
    e.style.left = Math.max(6, Math.min(innerWidth - wide - 6, left)) + "px"; e.style.top = r.bottom + 8 + "px"; e.style.maxHeight = innerHeight - r.bottom - 14 + "px";
    e.style.transformOrigin = right ? "right top" : "left top";
    top.shadow.addEventListener("pointerdown", out, true);
    return e;
  };

  // ---- The rows
  const $ = (id) => doc.getElementById(id);
  const run = (id) => $(id).doCommand();
  const button = (icon, name, onclick, more) => Kit.iconButton(icon, name, { onclick, ...more });
  const nav = $("nav-bar"), field = gURLBar;

  const back = button("arrow-left", "Back", () => run("Browser:Back")), forward = button("arrow-right", "Forward", () => run("Browser:Forward"));
  const reload = button("rotate-cw", "Reload", (ev) => (busy ? run("Browser:Stop") : run(ev.shiftKey ? "Browser:ReloadSkipCache" : "Browser:Reload")));
  let busy = false;
  const setBusy = (on) => { if (busy === on) return; busy = on; reload.replaceChildren(Kit.icon(on ? "x" : "rotate-cw", 16)); reload.setAttribute("aria-label", on ? "Stop" : "Reload"); };
  for (const [id, b] of [["Browser:Back", back], ["Browser:Forward", forward]]) {
    const f = () => { b.disabled = $(id).hasAttribute("disabled"); }; f();
    new MutationObserver(f).observe($(id), { attributes: true, attributeFilter: ["disabled"] });
  }
  /** Where back and forward lead, on a right click. */
  const steps = (ev) => {
    ev.preventDefault(); const s = gBrowser.selectedBrowser.browsingContext.sessionHistory; if (!s || s.count < 2) return;
    const l = []; for (let i = s.count - 1; i >= 0; i--) { const e = s.getEntryAtIndex(i), u = e.URI.spec; l.push({ icon: sign(u), text: e.title || u, tick: i === s.index, run: () => gBrowser.gotoIndex(i) }); }
    const r = ev.target.getBoundingClientRect(); Kit.menu(l.slice(0, 15), { x: r.left, y: r.bottom + 6 });
  };
  back.addEventListener("contextmenu", steps); forward.addEventListener("contextmenu", steps);

  const left = corner("porcelain-left"), right = corner("porcelain-right");
  const downloads = button("download", "Downloads", () => P.downloads()), more = button("more-horizontal", "Menu", () => P.menu());
  left.inside.append(h("div", { class: "group" }, back, forward, reload)); right.inside.append(h("div", { class: "group" }, downloads, more));
  nav.prepend(left.host); nav.append(right.host);

  const shield = button("shield", "Blocking", () => P.shield()), star = button("star", "Favorite", () => P.star());
  const fl = corner("porcelain-field-left"), fr = corner("porcelain-field-right");
  // Shows as long as a site uses the camera, the microphone, the screen or the place.
  const using = button("video", "In use", () => P.shield()); using.hidden = true;
  const inUse = () => { const { webRTC: s, geo } = gBrowser.selectedBrowser._sharingState ?? {}, icon = s?.camera ? "video" : s?.microphone ? "mic" : s?.screen ? "monitor" : geo ? "map-pin" : null; using.hidden = !icon; if (icon) using.replaceChildren(Kit.icon(icon, 16)); };
  const told = gPermissionPanel.updateSharingIndicator; gPermissionPanel.updateSharingIndicator = function (...a) { inUse(); return told.apply(this, a); };
  fl.inside.append(h("div", { class: "in-field" }, shield, using)); fr.inside.append(h("div", { class: "in-field" }, star));
  const inner = field.querySelector(".urlbar-input-container"), host = doc.createElement("div"); host.id = "porcelain-host";
  inner.prepend(fl.host); inner.append(host, fr.host);

  const plus = corner("porcelain-plus");
  plus.inside.append(button("plus", "New tab", () => BrowserCommands.openTab(), { size: 14 })); $("tabbrowser-arrowscrollbox-periphery").prepend(plus.host);
  const all = corner("porcelain-all"), allTabs = button("chevron-down", "All tabs", () => P.tabs()); all.inside.append(allTabs);
  const ctl = corner("porcelain-controls"), bar = $("TabsToolbar");
  const c = (icon, size, name, f) => h("button", { class: "control hot", "aria-label": name, onclick: f }, Kit.icon(icon, size));
  ctl.inside.append(h("div", { class: "group tight" }, c("minus", 15, "Minimize", () => window.minimize()), c("square", 13, "Maximize", () => (window.windowState === window.STATE_MAXIMIZED ? window.restore() : window.maximize())), c("x", 17, "Close", () => BrowserCommands.tryToCloseWindow())));
  bar.append(all.host, ctl.host);
  if (hidden) { const p = corner("porcelain-private"); p.inside.append(h("span", { style: "display:flex;align-items:center;gap:6px;height:30px;padding:0 6px 0 4px;font-size:13px;font-weight:500;flex:none" }, Kit.icon("eye-off", 16), "Private")); bar.prepend(p.host); }

  // ---- What the rows show
  /** Is this one of our pages, so that the address stays empty? */
  const uri = () => gBrowser.selectedBrowser.currentURI;
  const ours = () => isInitialPage(uri());
  const starred = async () => { const u = uri().spec, b = /^https?:/.test(u) && await Porcelain.favorites.has(u); if (u !== uri().spec) return; star.classList.toggle("full", !!b); star.setAttribute("aria-label", b ? "Remove from favorites" : "Favorite"); };
  const FIRST = [Porcelain.NEW, "about:privatebrowsing", "about:newtab", "about:home"];
  // A new tab is at about:blank until its page is there. The address goes to its place at once, or it would jump.
  const coming = new WeakSet(), addTab = gBrowser.addTab; let adding = null;
  gBrowser.addTab = function (address, ...rest) { const before = adding; adding = String(address); try { return addTab.call(this, address, ...rest); } finally { adding = before; } };
  gBrowser.tabContainer.addEventListener("TabOpen", (ev) => { if (FIRST.includes(adding)) coming.add(ev.target.linkedBrowser); });
  const show = () => {
    const u = uri(), b = gBrowser.selectedBrowser; if (u.spec !== "about:blank") coming.delete(b);
    const blank = ours(), first = FIRST.includes(u.spec) || coming.has(b);
    const web = /^https?:$/.test(u.scheme + ":"), wrong = /^about:(neterror|certerror|blocked|httpsonlyerror)/.test(gBrowser.selectedBrowser.documentURI?.spec || "");
    root.toggleAttribute("porcelain-first", first);
    root.toggleAttribute("porcelain-blank", blank); root.toggleAttribute("porcelain-web", web && !wrong);
    let name = u.spec; try { name = u.displayHost?.replace(/^www\./, "") + (u.port > 0 ? ":" + u.port : "") || u.spec; } catch {}
    host.textContent = blank ? "" : u.schemeIs("file") ? decodeURIComponent(u.filePath.split("/").pop()) : u.schemeIs("about") ? u.spec : name;
    const open = web && u.scheme === "http" && !wrong && !["localhost", "127.0.0.1", "[::1]"].includes(u.host) && !u.host.endsWith(".localhost");
    shield.replaceChildren(Kit.icon(open ? "unlock" : "shield", 16)); shield.setAttribute("aria-label", open ? "Not secure" : "Blocking");
    starred(); inUse();
  };
  gBrowser.addProgressListener({
    QueryInterface: ChromeUtils.generateQI(["nsIWebProgressListener", "nsISupportsWeakReference"]),
    onLocationChange(p) { if (p.isTopLevel) { shown?.done(); Kit.closeMenus(); show(); } },
    onStateChange(p, r, flags) { if (p.isTopLevel && flags & Ci.nsIWebProgressListener.STATE_IS_NETWORK) { setBusy(!!(flags & Ci.nsIWebProgressListener.STATE_START)); show(); } },
  });
  gBrowser.tabContainer.addEventListener("TabSelect", () => { setBusy(gBrowser.selectedTab.hasAttribute("busy")); show(); });
  Porcelain.favorites.watch(window, starred);

  // Many tabs: only the chosen one keeps its name, and a list of all of them appears.
  const crowd = () => { const n = gBrowser.visibleTabs.length; root.style.setProperty("--tab-count", n); root.toggleAttribute("porcelain-many", n > 1 && (innerWidth - 220) / n < 84); };
  for (const e of ["TabOpen", "TabClose", "TabHide", "TabShow"]) gBrowser.tabContainer.addEventListener(e, () => setTimeout(crowd)); addEventListener("resize", crowd);

  look(); show(); crowd();
  return { Kit, h, sign, panel, button, corner, close, look, show, starred, hidden, root, uri, ours, top, lifted, parts: { back, forward, reload, downloads, more, shield, star, allTabs, fl, fr, host }, get shown() { return shown; } };
})();
