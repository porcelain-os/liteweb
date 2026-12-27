// Saved passwords. They stay in Firefox's own encrypted store.
const L = Services.logins, side = h("div", { style: "display:flex;flex-direction:column;flex:1;min-height:0" }), detail = h("div", { class: "detail" });
let all = [], chosen = null, words = "";
const field = Kit.field({ hint: "Search", icon: "search", change: (v) => { words = v.toLowerCase(); draw(); } });
$main.append(h("div", { class: "login" }, h("div", { class: "listside" }, h("div", { class: "bar-row", style: "gap:6px" }, field, Kit.tip(Kit.iconButton("plus", "Add", { onclick: () => edit(null) }), "Add")), side), h("div", { class: "line upright" }), detail));
const meta = (l) => l.QueryInterface(Ci.nsILoginMetaInfo), day = (n) => { const d = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(n).setHours(0, 0, 0, 0)) / 864e5); return d <= 0 ? "Today" : d === 1 ? "Yesterday" : new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(n); };
async function load(keep) { all = (await L.getAllLogins()).filter((l) => /^https?:/.test(l.origin)).sort((a, b) => host(a.origin).localeCompare(host(b.origin)) || a.username.localeCompare(b.username)); const id = keep || chosen && meta(chosen).guid; chosen = all.find((l) => meta(l).guid === id) || all[0] || null; draw(); }
function draw() {
  const l = all.filter((x) => (x.origin + " " + x.username).toLowerCase().includes(words));
  if (!l.includes(chosen)) chosen = l[0] || null;
  side.replaceChildren(l.length ? Kit.scroller(Kit.picks(l.map((x) => ({ icon: sign(x.origin), text: host(x.origin) })), l.indexOf(chosen), (i) => { chosen = l[i]; one(); })) : ""); one();
}
const copy = (t, hide) => { const s = Cc["@mozilla.org/widget/transferable;1"].createInstance(Ci.nsITransferable); s.init(null); s.isPrivateData = !!hide; s.addDataFlavor("text/plain"); const w = Cc["@mozilla.org/supports-string;1"].createInstance(Ci.nsISupportsString); w.data = t; s.setTransferData("text/plain", w); Services.clipboard.setData(s, null, Services.clipboard.kGlobalClipboard); };
function one() {
  const x = chosen; if (!x) return detail.replaceChildren(h("div", { class: "empty quiet" }, words ? "Nothing found" : "Nothing saved yet"));
  let open = false; const word = h("span", { class: "quiet elide" }, "••••••••••••"), eye = Kit.iconButton("eye", "Show", { onclick: () => { open = !open; word.textContent = open ? x.password : "••••••••••••"; eye.replaceChildren(Kit.icon(open ? "eye-off" : "eye", 16)); } });
  const kv = (k, ...v) => Kit.row({ text: k, end: h("span", { class: "value" }, ...v) });
  detail.replaceChildren(h("div", { class: "who" }, h("span", { class: "tile" }, sign(x.origin)), h("span", { class: "large strong elide" }, host(x.origin))),
    card(kv("User name", h("span", { class: "quiet elide" }, x.username || "None"), x.username && Kit.iconButton("copy", "Copy", { onclick: () => copy(x.username) })), kv("Password", word, eye, Kit.iconButton("copy", "Copy", { onclick: () => copy(x.password, true) })), kv("Last used", h("span", { class: "quiet" }, day(meta(x).timeLastUsed)))),
    h("div", { class: "ends", style: "margin-top:6px" }, Kit.button("Delete", { red: true, onclick: () => Kit.dialog({ title: `Delete the password for ${host(x.origin)}?`, buttons: [{ text: "Cancel" }, { text: "Delete", red: true, run: () => { L.removeLoginAsync(x); chosen = null; load(); } }] }) }), Kit.button("Edit", { onclick: () => edit(x) }), Kit.button("Open site", { onclick: (ev) => go(x.origin, { ctrlKey: true }) })));
}
function edit(x) {
  let site = x ? x.origin : "", user = x?.username || "", word = x?.password || "";
  Kit.dialog({
    title: x ? host(x.origin) : "Add password", inside: h("div", { class: "inside" }, !x && Kit.field({ hint: "Site", icon: "globe", change: (v) => { site = v; } }), Kit.field({ hint: "User name", icon: "user", value: user, change: (v) => { user = v; } }), Kit.field({ hint: "Password", icon: "key", secret: true, value: word, change: (v) => { word = v; } })),
    buttons: [{ text: "Cancel" }, { text: "Save", main: true, run: async () => {
      let origin; try { origin = new URL(/^https?:/.test(site) ? site : "https://" + site.trim()).origin; } catch { return; } if (!word) return;
      const n = Cc["@mozilla.org/login-manager/loginInfo;1"].createInstance(Ci.nsILoginInfo); n.init(origin, x ? x.formActionOrigin : "", x ? x.httpRealm : null, user, word, x?.usernameField || "", x?.passwordField || "");
      let keep; if (x) { await L.modifyLoginAsync(x, n); keep = meta(x).guid; } else keep = meta(await L.addLoginAsync(n)).guid; load(keep);
    } }],
  });
}
load(); watch("passwordmgr-storage-changed", () => load());
