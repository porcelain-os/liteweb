// Visited sites, newest first, by day. More come as you scroll.
const { PlacesUtils } = ChromeUtils.importESModule("resource://gre/modules/PlacesUtils.sys.mjs");
const list = h("div", { class: "column", style: "gap:6px" }), field = Kit.field({ hint: "Search history", icon: "search", clear: true, change: (v) => { words = v; clearTimeout(soon); soon = setTimeout(start, 120); } });
let words = "", soon, from = 0, over = false, busy = false, day = null, box = null, turn = 0;
const view = Kit.scroller(h("div", {}, h("div", { class: "column" }, h("div", { class: "bar-row" }, field, Kit.button("Clear", { onclick: () => B.clear() })), list)), { cls: "page" });
$main.append(view);
const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "long" }), dates = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }), clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const called = (d) => { const n = Math.round((midnight(new Date()) - midnight(d)) / 864e5); return n === 0 ? "Today" : n === 1 ? "Yesterday" : n < 7 ? weekday.format(d) : dates.format(d); };
async function more() {
  if (over || busy) return; busy = true; const mine = turn, w = words.trim();
  const db = await PlacesUtils.promiseDBConnection(), like = "%" + w.replace(/[\\%_]/g, "\\$&") + "%";
  const rows = await db.executeCached(`SELECT v.id, h.url, h.title, v.visit_date FROM moz_historyvisits v JOIN moz_places h ON h.id = v.place_id
    WHERE h.hidden = 0 AND v.visit_type NOT IN (4, 7, 8) ${w ? "AND (h.title LIKE :like ESCAPE '\\' OR h.url LIKE :like ESCAPE '\\')" : ""} ORDER BY v.visit_date DESC LIMIT 100 OFFSET :from`, w ? { like, from } : { from });
  if (mine !== turn) return void (busy = false);
  from += rows.length; over = rows.length < 100;
  let before = null;
  for (const r of rows) {
    const url = r.getResultByName("url"), title = r.getResultByName("title") || host(url), at = PlacesUtils.toDate(r.getResultByName("visit_date")), d = called(at);
    if (before === url) continue; before = url;
    if (d !== day) { day = d; box = card(); list.append(h("div", { class: "heading" }, d), box); }
    const row = Kit.row({ icon: sign(url), text: title, end: h("span", { style: "display:flex;gap:12px;align-items:center;flex:none" }, small(host(url), "where elide"), small(clock.format(at), "when")), run: () => {} });
    row.addEventListener("click", (ev) => go(url, ev)); row.addEventListener("auxclick", (ev) => ev.button === 1 && go(url, ev));
    row.addEventListener("contextmenu", (ev) => Kit.menu([{ text: "Open in new tab", run: () => go(url, { ctrlKey: true }) }, { text: "Copy address", run: () => navigator.clipboard.writeText(url) }, "-", { text: "Remove", run: () => PlacesUtils.history.remove(url).then(start) }, { text: "Remove whole site", run: () => PlacesUtils.history.removeByFilter({ host: new URL(url).host }).then(start) }], { x: ev.clientX, y: ev.clientY }));
    if (box.childElementCount) box.append(line()); box.append(row);
  }
  if (!from) list.replaceChildren(h("div", { class: "state quiet", style: "padding-top:120px" }, w ? "Nothing found" : "Nothing yet"));
  busy = false;
  const v = view.querySelector(".view"); if (!over && v.scrollHeight < v.clientHeight + 200) more();
}
function start() { turn++; from = 0; over = busy = false; day = box = null; list.replaceChildren(); more(); }
view.querySelector(".view").addEventListener("scroll", (ev) => { const v = ev.target; if (v.scrollTop + v.clientHeight > v.scrollHeight - 600) more(); }, { passive: true });
start(); watch("porcelain-cleared", start); field.querySelector("input").focus();
