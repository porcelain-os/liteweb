// After the browser ended badly several times in a row: maybe one of the tabs is why, so it asks which to open.
const { SessionStore } = ChromeUtils.importESModule("resource:///modules/sessionstore/SessionStore.sys.mjs");
const data = document.getElementById("sessionData");

function show() {
  let state = null; try { state = JSON.parse(data.value); } catch {}
  const tabs = (state?.windows ?? []).flatMap((w) => w.tabs.map((t) => ({ w, t, on: true, at: t.entries?.[(t.index || 1) - 1] }))).filter((x) => x.at && !/^(about:(blank|sessionrestore|newtab|home)|chrome:)/.test(x.at.url));
  // Kept for the case that the browser ends again before anything was chosen.
  if (state) data.dispatchEvent(new UIEvent("input", { bubbles: true }));
  const fresh = Kit.button("New tab", { onclick: () => go(Porcelain.NEW), main: !tabs.length });
  if (!tabs.length) return $main.replaceChildren(h("div", { class: "empty" }, h("div", { class: "state" }, Kit.icon("rotate-ccw", 24, "quiet"), h("div", { class: "large strong", style: "margin-top:6px" }, "No tabs to open"), h("div", { class: "ends" }, fresh))));
  const all = Kit.button("Open", { main: true, onclick: () => open(state, tabs) }), mark = () => { all.disabled = !tabs.some((x) => x.on); };
  const rows = tabs.map((x) => {
    const box = h("input", { type: "checkbox", class: "check hot", checked: true, "aria-label": x.at.title || x.at.url, onchange: () => { x.on = box.checked; mark(); } });
    return h("label", { class: "row tall still" }, sign(x.at.url), h("span", { class: "grow elide", style: "display:block" }, Kit.words(x.at.title || x.at.url, "main"), h("span", { class: "small quiet elide", style: "display:block;margin-top:3px" }, host(x.at.url))), box);
  });
  $main.replaceChildren(Kit.scroller(h("div", {}, h("div", { class: "column" },
    h("div", { class: "large strong", style: "padding:12px var(--settings-card-inset) 6px" }, "Open the last tabs?"), card(rows), h("div", { class: "ends", style: "margin-top:12px" }, fresh, all))), { cls: "page" }));
}

function open(state, tabs) {
  Services.obs.notifyObservers(null, "sessionstore-initiating-manual-restore");
  for (const w of state.windows) w.tabs = w.tabs.filter((t) => tabs.some((x) => x.t === t && x.on));
  state.windows = state.windows.filter((w) => w.tabs.length); for (const w of state.windows) w.selected = Math.min(w.selected || 1, w.tabs.length);
  const text = JSON.stringify(state), here = top_.gBrowser;
  if (here.tabs.length === 1) return SessionStore.setWindowState(top_, text, true);
  const win = top_.openDialog(top_.location, "_blank", "chrome,dialog=no,all"), tab = here.getTabForBrowser(window.docShell.chromeEventHandler);
  Services.obs.addObserver(function f(w, t) { if (w !== win) return; Services.obs.removeObserver(f, t); SessionStore.setWindowState(win, text, true); here.removeTab(tab); }, "browser-delayed-startup-finished");
}
addEventListener("load", show);
