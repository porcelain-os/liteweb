// What every page of ours needs. These pages belong to the browser itself: nothing from a website is ever
// put into them as HTML, only as text.
const top_ = window.browsingContext.topChromeWindow, B = top_.P, Porcelain = top_.Porcelain;
const $main = document.querySelector("main"), line = () => h("div", { class: "line" }), small = (t, c = "") => h("span", { class: "small quiet " + c }, t);
const card = (...rows) => h("div", { class: "card" }, rows.flat().filter(Boolean).flatMap((r, i) => (i ? [line(), r] : [r])));
const sign = (url) => h("img", { class: "favicon", alt: "", src: "page-icon:" + url });
const host = (url) => { try { return new URL(url).host.replace(/^www\./, ""); } catch { return url; } };
{
  const dark = matchMedia("(prefers-color-scheme: dark)"), look = () => { document.documentElement.dataset.mode = B?.hidden || dark.matches ? "dark" : "light"; };
  look(); dark.addEventListener("change", look); document.documentElement.toggleAttribute("data-solid", top_.document.documentElement.hasAttribute("data-solid"));
  // Ctrl or the middle button opens a new tab, like on any page.
  window.go = (url, ev) => top_.openTrustedLinkIn(url, ev && (ev.ctrlKey || ev.button === 1) ? "tabshifted" : "current");
  addEventListener("contextmenu", (ev) => { if (!ev.target.closest("input")) ev.preventDefault(); });
}
const watch = (topic, f) => { Services.obs.addObserver(f, topic); addEventListener("unload", () => Services.obs.removeObserver(f, topic), { once: true }); };
