// The browser's settings. Every row does what it says at once.
const { SitePermissions } = ChromeUtils.importESModule("resource:///modules/SitePermissions.sys.mjs"), { Subprocess } = ChromeUtils.importESModule("resource://gre/modules/Subprocess.sys.mjs");
const bool = (n) => Services.prefs.getBoolPref(n, false), put = (n, v) => Services.prefs.setBoolPref(n, v);
const tool = async (name, ...args) => { try { const p = await Subprocess.call({ command: await Subprocess.pathSearch(name), arguments: args, stderr: "ignore" }); let s = "", x; while ((x = await p.stdout.readString())) s += x; return { ok: (await p.wait()).exitCode === 0, text: s.trim() }; } catch { return { ok: false, text: "" }; } };
const tog = (text, n, change) => Kit.row({ text, end: Kit.toggle(typeof n === "boolean" ? n : bool(n), change || ((v) => put(n, v)), { label: text }) });
const drop = (text, list, at, change) => Kit.row({ text, end: Kit.dropdown(list, at, change, { label: text }) });
const count = (n) => (n === 0 ? "None" : n === 1 ? "1 site" : `${n} sites`), head = (t) => h("div", { class: "heading" }, t);
const opens = (icon, text, n, run) => Kit.row({ icon, text, end: h("span", { class: "value" }, small(n), Kit.icon("chevron-right", 14, "quiet")), run });
const ID = "porcelain-browser.desktop", UNIT = "porcelain-browser.service";

/** The sites with a rule, to take back one by one. */
function sites(title, kinds) {
  const all = () => Services.perms.all.filter((p) => kinds.includes(p.type) && p.expireType !== Services.perms.EXPIRE_SESSION && /^https?/.test(p.principal.scheme));
  const box = h("div", { class: "inside" }), draw = () => { const l = all(); box.replaceChildren(l.length ? h("div", { style: "max-height:300px;overflow:auto;scrollbar-width:none" }, card(l.map((p) => Kit.row({ icon: sign(p.principal.spec), text: host(p.principal.spec), end: h("span", { class: "value" }, kinds[0].endsWith("AllowList") ? null : small(p.capability === Services.perms.ALLOW_ACTION ? "Allowed" : "Blocked"), Kit.iconButton("x", "Remove", { size: 14, onclick: () => { Services.perms.removePermission(p); draw(); page(); } })) })))) : h("div", { class: "quiet" }, "None")); };
  draw(); Kit.dialog({ title, inside: box, buttons: [{ text: "Done", main: true }] });
}
const how = (...types) => count(new Set(Services.perms.all.filter((p) => types.includes(p.type) && /^https?/.test(p.principal.scheme)).map((p) => p.principal.origin)).size);

const cps = Cc["@mozilla.org/content-pref/service;1"].getService(Ci.nsIContentPrefService2), plain = Cu.createLoadContext();
const zoomNow = () => new Promise((r) => { let v = 1; cps.getGlobal("browser.content.full-zoom", plain, { handleResult: (p) => { v = p.value; }, handleCompletion: () => r(Math.round(v * 100)) }); });

let facts = {};
async function learn() {
  const [d, zoom, engines] = await Promise.all([tool("xdg-settings", "get", "default-web-browser"), zoomNow(), B.engines()]);
  const { SearchService } = ChromeUtils.importESModule("moz-src:///toolkit/components/search/SearchService.sys.mjs");
  facts = { isDefault: d.text === ID, zoom, engines, engine: (await SearchService.getDefault())?.name };
}
const main = h("div", { class: "twocol" }); $main.append(Kit.scroller(h("div", { style: "padding-top:6px" }, main), { cls: "page" }));
function page() {
  const at = Math.max(0, facts.engines.findIndex((e) => e.name === facts.engine));
  main.replaceChildren(
    h("div", { class: "half" },
      head("Start"), card(
        Kit.row({ text: "Default browser", end: facts.isDefault ? h("span", { class: "quiet", style: "padding-right:6px" }, "Yes") : Kit.button("Make default", { onclick: async () => { await tool("xdg-settings", "set", "default-web-browser", ID); await learn(); page(); } }) }),
        drop("Open with", ["New tab", "Last tabs"], Services.prefs.getIntPref("browser.startup.page") === 3 ? 1 : 0, (i) => Services.prefs.setIntPref("browser.startup.page", i ? 3 : 1)),
        tog("Ready at login", "porcelain.ready", (v) => { put("porcelain.ready", v); tool("systemctl", "--user", v ? "unmask" : "mask", UNIT); })),
      head("Search"), card(
        drop("Search with", facts.engines.map((e) => e.name), at, (i) => { facts.engine = facts.engines[i].name; B.setEngine(facts.engines[i]); put("porcelain.asked", true); }),
        tog("Suggestions", "browser.search.suggest.enabled")),
      head("Pages"), card(
        Kit.row({ text: "Zoom", end: Kit.stepper(facts.zoom, 50, 300, (v) => cps.setGlobal("browser.content.full-zoom", v / 100, plain), "Zoom", { step: 10, show: (n) => n + "%" }) }),
        tog("Sleeping tabs", "porcelain.sleep"))),
    h("div", { class: "half" },
      head("Privacy"), card(
        tog("Block ads and trackers", "porcelain.block"), opens(null, "Not blocked on", how("trackingAllowList"), () => sites("Not blocked on", ["trackingAllowList"])),
        tog("Clear history on closing", "privacy.sanitize.sanitizeOnShutdown", (v) => { put("privacy.clearOnShutdown_v2.historyFormDataAndDownloads", true); put("privacy.clearOnShutdown_v2.browsingHistoryAndDownloads", true); put("privacy.clearOnShutdown_v2.cookiesAndStorage", false); put("privacy.clearOnShutdown_v2.cache", true); put("privacy.sanitize.sanitizeOnShutdown", v); })),
      head("Sites may use"), card(
        opens("video", "Camera", how("camera"), () => sites("Camera", ["camera"])), opens("mic", "Microphone", how("microphone"), () => sites("Microphone", ["microphone"])),
        opens("map-pin", "Location", how("geo"), () => sites("Location", ["geo"])), opens("bell", "Notifications", how("desktop-notification"), () => sites("Notifications", ["desktop-notification"]))),
      head("Saving"), card(
        tog("Save passwords", "signon.rememberSignons"),
        drop("Downloads go to", ["Downloads", "Ask every time"], bool("browser.download.useDownloadDir") ? 0 : 1, (i) => put("browser.download.useDownloadDir", !i)))));
}
learn().then(page); watch("perm-changed", () => { clearTimeout(page.soon); page.soon = setTimeout(() => facts.engines && !document.querySelector(".popup.menu") && page(), 80); });
