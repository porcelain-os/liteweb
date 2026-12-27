// The first page: the address (the window's own, see window.css) and the favorites under it.
const favs = h("div", { class: "favs" }); $main.append(h("div", { class: "first" }, favs));
let held = null;
async function draw() {
  const l = B?.hidden ? [] : (await Porcelain.favorites.all()).slice(0, 18);
  const tiles = await Promise.all(l.map(async (f) => {
    const s = await Porcelain.sign(f.url), name = f.title || host(f.url);
    const b = h("button", { onclick: (ev) => go(f.url, ev), onauxclick: (ev) => ev.button === 1 && go(f.url, ev), draggable: true }, h("span", { class: "tile" }, s ? h("img", { src: s, alt: "", draggable: false }) : h("span", { class: "letter" }, name[0].toUpperCase())), h("span", { class: "words elide" }, name));
    b.addEventListener("contextmenu", (ev) => Kit.menu([{ text: "Open in new tab", run: () => go(f.url, { ctrlKey: true }) }, { text: "Rename", run: () => rename(f) }, { text: "Remove", run: () => Porcelain.favorites.remove(f.guid) }], { x: ev.clientX, y: ev.clientY }));
    b.addEventListener("dragstart", (ev) => { held = f; b.classList.add("held"); ev.dataTransfer.effectAllowed = "move"; ev.dataTransfer.setData("text/plain", f.url); });
    b.addEventListener("dragend", () => { held = null; b.classList.remove("held"); });
    b.addEventListener("dragover", (ev) => { if (held) ev.preventDefault(); });
    b.addEventListener("drop", (ev) => { ev.preventDefault(); if (held && held !== f) Porcelain.favorites.move(held.guid, f.index); });
    return b;
  }));
  favs.replaceChildren(...tiles);
}
function rename(f) { let v = f.title; Kit.dialog({ title: "Rename", inside: h("div", { class: "inside" }, Kit.field({ value: v, change: (t) => { v = t; } })), buttons: [{ text: "Cancel" }, { text: "Rename", main: true, run: () => v.trim() && Porcelain.favorites.rename(f.guid, v.trim()) }] }); }
draw(); Porcelain.favorites.watch(window, draw); if (!B?.hidden) B?.ask();
