// © 2026 Porcelain OS. All rights reserved. See ASSETS-LICENSE.md.
// The elements and how they behave. Each function makes one element; its look is in kit.css.

/** Makes an HTML element: h("div", {class: "row", onclick: f}, "text", other) */
function h(tag, props, ...inside) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k.startsWith("aria-") && v != null) { e.setAttribute(k, v); continue; }
    if (v == null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "style" || k === "class") e.setAttribute(k, v);
    else if (k in e && typeof v !== "string") e[k] = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...inside.flat().filter((x) => x != null && x !== false));
  return e;
}
/** A time from the design values, in milliseconds. */
const time = (name) => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0;
const length = time;
/** Where something sits on the screen. */
function place(e) { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, right: r.right, bottom: r.bottom }; }
const screenSize = () => ({ w: innerWidth, h: innerHeight });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Follows the mouse from a press until it's let go. */
function drag(ev, move, end) {
  const from = { x: ev.clientX, y: ev.clientY };
  const m = (e) => move(e.clientX - from.x, e.clientY - from.y, e);
  const u = (e) => { removeEventListener("pointermove", m); removeEventListener("pointerup", u); removeEventListener("pointercancel", u); end && end(e); };
  addEventListener("pointermove", m); addEventListener("pointerup", u); addEventListener("pointercancel", u);
}
const svg = (inside, props = "") => { const t = document.createElement("template"); t.innerHTML = `<svg ${props} aria-hidden="true">${inside}</svg>`; return t.content.firstChild; };
/** The slab behind the chosen one; it slides to the next. */
function slide(e) {
  const slab = h("div", { class: "drop" }); let on = null;
  const put = (jump) => { if (!on || !on.offsetWidth) return; if (jump) slab.style.transition = "none"; slab.style.left = on.offsetLeft + "px"; slab.style.width = on.offsetWidth + "px"; if (jump) { void slab.offsetWidth; slab.style.transition = ""; } };
  e.prepend(slab); new ResizeObserver(() => put(true)).observe(e);
  return (to) => { const first = !on; on = to; put(first); };
}
/** Runs `change`, then lets everything inside `box` glide from where it was to where it is now.
    What is new fades in. `key` says which is which when the elements themselves are new. */
function settle(box, change, { key = (e) => e, not } = {}) {
  const spot = (e) => { const o = place(box), p = place(e); return [p.x - o.x, p.y - o.y]; }, was = new Map([...box.children].map((e) => [key(e), spot(e)]));
  change(); if (still()) return;
  const how = { duration: time("--motion-window-movement-time"), easing: "cubic-bezier(.22, 1, .36, 1)" };
  for (const e of box.children) {
    if (e === not) continue;
    e.gliding?.cancel(); const a = was.get(key(e)), b = spot(e);
    if (!a) e.gliding = e.animate([{ opacity: 0, transform: "scale(.96)" }, {}], how);
    else if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) > 1) e.gliding = e.animate([{ transform: `translate(${a[0] - b[0]}px, ${a[1] - b[1]}px)` }, {}], how);
  }
}
const appear = (e) => still() || e.animate([{ opacity: 0 }, {}], { duration: time("--motion-hover-in") });
/** Plays the closing motion, then removes. */
function close(e, cls = "closing", ms = time("--motion-popup-close")) {
  if (!e || e.dataset.gone) return;
  e.dataset.gone = 1; e.classList.remove("opening", "sliding"); void e.offsetWidth; e.classList.add(cls);
  setTimeout(() => e.remove(), ms);
}

// ---- Long names. The same rules are in the kit's code, crates/porcelain-kit/src/names.rs in the shell.
const letters = new Intl.Segmenter(undefined, { granularity: "grapheme" }), ruler = document.createElement("canvas").getContext("2d");
function cutName(name, room, lines, wide) {
  const all = [...letters.segment(name)].map((s) => s.segment), n = all.length, dot = /\S\.[^\s.]{1,10}$/.test(name) ? all.lastIndexOf(".") : n;
  if (wide(name) <= room) return name;
  // A line may end after a space, - or a dot, and on both sides of _. Not in the ending, and not inside a
  // date or a number.
  const digit = (c) => /^\d$/.test(c), ends = (i) => i > 0 && i < dot && (all[i - 1] === " " || all[i - 1] === "_" || all[i] === "_" || (/^[.-]$/.test(all[i - 1]) && !(digit(all[i]) && digit(all[i - 2] || ""))));
  const split = (parts) => { // parts: [letter, may a line end before it]
    const word = (a, b) => parts.slice(a, b).map((p) => p[0]).join("").trim(), fits = (a, b) => wide(word(a, b)) <= room, m = parts.length;
    if (fits(0, m)) return word(0, m); if (lines === 1) return null;
    let at = m - 1; while (at && !(parts[at][1] && fits(0, at))) at--;
    if (!at) { at = m - 1; while (at > 1 && !fits(0, at)) at--; at = Math.max(1, Math.min(at, m - (n - dot) - 2)); }
    return fits(at, m) ? word(0, at) + "\n" + word(at, m) : null;
  };
  const whole = split(all.map((c, i) => [c, ends(i)])); if (whole) return whole;
  const ending = n - dot;
  for (let keep = n - 1; keep > ending; keep--) {
    const tail = Math.max(Math.min(ending + 2, keep - 1), Math.floor(keep * (lines === 1 ? .45 : .4))), min = Math.min(ending + 2, keep - 1); let from = n - tail, head = keep - tail;
    // Rather a whole word after the cut than the last letters of one.
    if (!ends(from)) for (let i = from + 1; i <= from + 3 && n - i >= min; i++) if (ends(i)) { head += i - from; from = i; break; }
    // What stands between words goes with the cut.
    while (head > 1 && /^[ ._-]$/.test(all[head - 1])) head--;
    while (from + 1 < dot && /^[ ._-]$/.test(all[from])) from++;
    const got = split([...all.slice(0, head).map((c, i) => [c, ends(i)]), ["…", false], ...all.slice(from).map((c, i) => [c, i === 0 || ends(from + i)])]); if (got) return got;
  }
  const kind = "…" + all.slice(dot).join(""); return ending && wide(kind) <= room ? kind : name;
}
const names = new ResizeObserver((seen) => seen.forEach(({ target: e }) => {
  const s = getComputedStyle(e); if (!e.clientWidth) return; ruler.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
  e.textContent = cutName(e.full, e.clientWidth - 1, e.lines, (t) => ruler.measureText(t).width);
}));

const Kit = {
  icon(name, size = 16, cls = "") {
    const e = h("span", { class: "icon " + cls, style: `--size:${size}px;--n:${size}`, "aria-hidden": "true" });
    const s = iconShapes(name);
    e.innerHTML = `<svg class="halo" viewBox="0 0 24 24">${s}</svg><svg viewBox="0 0 24 24">${s}</svg>`;
    return e;
  },
  /** A file's name. One that is too long is cut in the middle, so its ending can always be read. With two
   *  `lines` it goes on in the second one first. */
  fileName(text, lines = 1) { const e = Kit.words(text); e.full = text; e.lines = lines; names.observe(e); return e; },
  words(text, cls = "") { return h("span", { class: "words elide " + cls }, text); },

  // ---- Buttons
  button(text, { main, icon, arrow, red, onclick, disabled } = {}) {
    return h("button", { class: `button hot ${main ? "main" : ""} ${icon ? "has-icon" : ""} ${arrow ? "has-arrow" : ""} ${red ? "red-words" : ""}`, onclick, disabled }, icon && Kit.icon(icon, 14), Kit.words(text), arrow && Kit.icon("chevron-down", 12));
  },
  iconButton(icon, label, { onclick, disabled, size = 16 } = {}) {
    return Kit.tip(h("button", { class: "icon-button hot", "aria-label": label, onclick, disabled }, Kit.icon(icon, size)), label);
  },
  /** Explains a word nobody can know yet, next to it: rest the mouse on it, click it, or press Space.
   *  One or two short lines. `label` is read aloud, like "What is the Engine key?". */
  info(label, text) {
    return Kit.tip(h("button", { class: "icon-button hot quiet", "aria-label": label, "aria-description": text }, Kit.icon("info", 14)), text, { stays: true });
  },
  /** Shows dots while `work` (a promise) runs, then a tick. It keeps its size, so nothing jumps. */
  workButton(text, work, { main = true } = {}) {
    const e = Kit.button(text, { main, onclick: async () => {
      if (e.style.width) return;
      const words = [...e.childNodes], tick = Kit.icon("check", 14, "done");
      e.style.width = e.offsetWidth + "px"; e.style.padding = 0; e.replaceChildren(Kit.dots());
      await work(); e.replaceChildren(tick); await new Promise((r) => setTimeout(r, 900));
      e.style.width = e.style.padding = ""; e.replaceChildren(...words); words.forEach(appear);
    } });
    return e;
  },
  /** Small steps up and down, with the number between them. */
  stepper(at, from, to, change, label, { step = 1, show = String } = {}) {
    const n = h("span", { class: "number", "aria-live": "polite" }), set = (v) => { const was = at; at = clamp(v, from, to); n.textContent = show(at); if (was !== at && !still()) n.animate([{ transform: `translateY(${at > was ? 8 : -8}px)`, opacity: 0 }, {}], { duration: 180, easing: "cubic-bezier(.22, 1, .36, 1)" }); less.disabled = at === from; more.disabled = at === to; };
    const less = h("button", { class: "hot", "aria-label": `Less, ${label}`, onclick: () => { set(at - step); change && change(at); } }, Kit.icon("minus", 14));
    const more = h("button", { class: "hot", "aria-label": `More, ${label}`, onclick: () => { set(at + step); change && change(at); } }, Kit.icon("plus", 14));
    set(at); return h("div", { class: "joined" }, less, n, more);
  },
  /** Icon buttons in one piece. */
  joined(items) { return h("div", { class: "joined" }, items.map(([icon, name, run]) => Kit.tip(h("button", { class: "hot", "aria-label": name, onclick: run }, Kit.icon(icon, 14)), name))); },
  /** A round button that buds into more, like a drop pinching apart. */
  bud(icon, label, items) {
    const size = length("--button-round"), step = size + length("--button-round-gap"), n = items.length;
    const shape = svg('<path/>', `width="${size + n * step}" height="${size}"`); let at = items.map(() => 0);
    const more = items.map(([ic, name, run]) => Kit.tip(h("button", { class: "hot", "aria-label": name, tabindex: "-1", onclick: () => { set(false); run && run(); } }, Kit.icon(ic)), name));
    const first = h("button", { class: "first hot", "aria-label": label, "aria-expanded": "false", onclick: () => set(!open) }, Kit.icon(icon));
    const e = h("div", { class: "bud", style: `width:${size + n * step}px` }, shape, more, first);
    let open = false;
    const draw = () => {
      shape.firstChild.setAttribute("d", liquid([0, ...at].map((x) => ({ x, w: size, r: size / 2 })), size / 2, Math.max(.01, 18 * Math.sin(Math.PI * clamp(at.at(-1) / (n * step), 0, 1)))));
      more.forEach((b, i) => { b.style.transform = `translateX(${at[i]}px)`; b.firstChild.style.opacity = clamp((at[i] / ((i + 1) * step) - .55) / .45, 0, 1); b.style.visibility = at[i] < 2 ? "hidden" : ""; });
    };
    const flow = new Flow(at, (now) => { at = now; draw(); }); flow.scale = 20;
    const set = (to) => {
      open = to; e.classList.toggle("open", open); first.setAttribute("aria-expanded", open); more.forEach((b) => { b.tabIndex = open ? 0 : -1; });
      flow.go(items.map((_, i) => open ? (i + 1) * step : 0), items.map((_, i) => time("--workspaces-trail") + 60 + i * 50));
      if (open) setTimeout(() => addEventListener("pointerdown", out)); else removeEventListener("pointerdown", out);
    };
    const out = (ev) => { if (!e.contains(ev.target)) set(false); };
    e.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && open) { set(false); first.focus(); } });
    return e;
  },

  // ---- Choices
  /** The knob is a drop: its front leaves first and its back follows. */
  toggle(on, change, { disabled, label } = {}) {
    const e = h("input", { type: "checkbox", role: "switch", class: "switch hot", checked: !!on, disabled, "aria-label": label, onchange: () => { place(); change && change(e.checked); } });
    const wide = length("--switch-width"), knob = length("--switch-knob-width"), edge = 3, drop = new Drop((a, b, thin) => { e.style.setProperty("--a", a); e.style.setProperty("--b", b); e.style.setProperty("--thin", thin); });
    const ends = () => e.checked ? [wide - edge - knob, wide - edge] : [edge, edge + knob], place = () => drop.go(...ends());
    drop.set(...ends());
    // Pressed, the knob stretches toward where it will go.
    e.addEventListener("pointerdown", () => { const [a, b] = ends(), s = length("--menu-switch-stretch"); if (!still()) drop.go(e.checked ? a - s : a, e.checked ? b : b + s); });
    for (const x of ["pointerleave", "pointerup"]) e.addEventListener(x, () => setTimeout(place));
    e.set = (v) => { if (e.checked !== v) { e.checked = v; place(); } }; return e;
  },
  check(text, on, change, { disabled, some } = {}) {
    const box = h("input", { type: "checkbox", class: "check hot" + (some ? " some" : ""), checked: !!on, disabled, onchange: () => { box.classList.remove("some"); change && change(box.checked); } });
    const l = h("label", { class: "labelled" + (disabled ? " off" : "") }, box, h("span", {}, text));
    if (disabled) box.style.opacity = 1;
    l.box = box; return l;
  },
  radio(group, text, on, change, { disabled } = {}) {
    const r = h("input", { type: "radio", name: group, class: "radio hot", checked: !!on, disabled, onchange: () => change && change(text) });
    if (disabled) r.style.opacity = 1;
    return h("label", { class: "labelled" + (disabled ? " off" : "") }, r, h("span", {}, text));
  },
  segments(choices, current, change, label) {
    const e = h("div", { class: "segments", role: "radiogroup", tabindex: "0", "aria-label": label });
    const items = choices.map((c, i) => h("button", { role: "radio", tabindex: "-1", "aria-label": c.name, onclick: () => pick(i) }, c.icon ? Kit.icon(c.icon, 14) : c));
    e.append(...items); const move = slide(e);
    const set = (i) => { current = i; items.forEach((b, j) => b.setAttribute("aria-checked", j === i)); move(items[i]); };
    const pick = (i) => { if (i !== current) { set(i); change && change(i); } };
    e.addEventListener("keydown", (ev) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (d) { ev.preventDefault(); pick(clamp(current + d, 0, items.length - 1)); } });
    set(current); e.set = (i) => { if (i !== current) set(i); }; return e;
  },
  /** A value with an arrow; opens a list under it. */
  dropdown(choices, current, change, { label, disabled } = {}) {
    const words = h("span", {}, choices[current]);
    const e = h("button", { class: "pick hot", disabled, "aria-haspopup": "listbox", "aria-label": label }, words, Kit.icon("chevron-down", 14));
    e.addEventListener("click", () => {
      const p = place(e);
      e.classList.add("lit");
      Kit.menu(choices.map((c, i) => ({ text: c, tick: i === current, run: () => { current = i; words.textContent = c; change && change(i); } })), { right: p.right + 12, y: p.bottom, up: p.y, cls: "dropdown", start: current, closed: () => e.classList.remove("lit") });
    });
    return e;
  },

  // ---- Slider
  /** A thin line seen through a clear thumb. It follows the mouse exactly; a click or a key makes
      it glide. With `stops` it settles on the nearest one when you let go. */
  slider(at, change, { disabled, label, stops } = {}) {
    const e = h("div", { class: "slider hot" + (disabled ? " off" : ""), role: "slider", tabindex: disabled ? null : "0", "aria-label": label, "aria-valuemin": stops ? 1 : 0, "aria-valuemax": stops || 100 },
      h("div", { class: "groove" }, h("div", { class: "filled" }), h("div")), Array.from({ length: stops || 0 }, (_, i) => h("div", { class: "stop", style: `--stop:${i / (stops - 1)}` })), h("div", { class: "thumb" }));
    const knob = length("--line-thumb-width"), snap = (v) => { v = clamp(v, 0, 1); return stops ? Math.round(v * (stops - 1)) / (stops - 1) : v; };
    const flow = new Flow([at], ([v]) => e.style.setProperty("--at", v)), show = (v, ms) => ms ? flow.go([v], ms) : flow.set([v]);
    const say = () => e.setAttribute("aria-valuenow", stops ? Math.round(at * (stops - 1)) + 1 : Math.round(at * 100));
    const take = (v) => { v = snap(v); if (v === at) return; at = v; say(); change && change(at); };
    e.set = (v) => { at = snap(v); say(); show(at); }; e.set(at);
    if (disabled) return e;
    e.addEventListener("pointerdown", (ev) => {
      if (ev.button) return; ev.preventDefault(); e.focus({ focusVisible: false });
      const o = place(e), to = (x) => clamp((x - o.x - knob / 2) / (o.w - knob), 0, 1), onThumb = Math.abs(to(ev.clientX) - at) * (o.w - knob) < knob / 2;
      const glide = time("--control-slide"), off = onThumb ? to(ev.clientX) - at : 0, start = performance.now();
      if (!onThumb) { take(to(ev.clientX)); show(to(ev.clientX), glide); }
      e.classList.add("held");
      drag(ev, (dx, dy, m) => { const v = clamp(to(m.clientX) - off, 0, 1); take(v); show(v, !onThumb && performance.now() - start < glide ? 90 : 0); }, () => { e.classList.remove("held"); if (stops) show(at, glide); });
    });
    const step = (v) => { take(v); show(at, time("--control-slide")); };
    e.addEventListener("keydown", (ev) => {
      const one = stops ? 1 / (stops - 1) : .05, d = { ArrowLeft: -one, ArrowDown: -one, ArrowRight: one, ArrowUp: one, PageUp: 2 * one, PageDown: -2 * one, Home: -1, End: 1 }[ev.key];
      if (d) { ev.preventDefault(); step(at + d); }
    });
    // Scrolling changes it once you've clicked it, so a page can still scroll past.
    e.addEventListener("wheel", (ev) => { if (stops || document.activeElement !== e) return; ev.preventDefault(); step(at - Math.sign(ev.deltaY || ev.deltaX) * .02); }, { passive: false });
    return e;
  },
  /** A line that fills. Without a number it is a drop running up and down the line. */
  progress(at) {
    const e = h("div", { class: "progress" + (at == null ? " busy" : ""), role: "progressbar" }), thick = length("--line-thickness"), mid = 6;
    if (at != null) { e.append(h("div")); const flow = new Flow([at], ([v]) => e.style.setProperty("--at", v)); e.set = (v) => flow.go([v], 300); return e; }
    const s = svg("<path/>"); e.append(s); let wide = 0; new ResizeObserver(() => { wide = e.offsetWidth; }).observe(e);
    const end = (t) => { const p = ((t / 1300) % 2 + 2) % 2, q = p < 1 ? p : 2 - p; return q * q * (3 - 2 * q); };
    whileSeen(e, (t) => { const a = end(t), b = end(t - 230), x = 5 + Math.min(a, b) * (wide - 10), y = 5 + Math.max(a, b) * (wide - 10), thin = clamp((y - x) / 90, 0, 1);
      s.firstChild.setAttribute("d", liquid([{ x: x - 5, w: y - x + 10, r: 5 - thin * (5 - thick / 2) }], mid, 1)); });
    return e;
  },
  /** Something coming in: drops run along the line and join what is already there. */
  incoming(at) {
    const e = svg("<path/><path/>", 'class="incoming"'), [under, full] = e.children, mid = 7; let wide = 0;
    const flow = new Flow([at, 1], () => {}); new ResizeObserver(() => { wide = e.clientWidth || place(e).w; }).observe(e);
    whileSeen(e, (t) => {
      if (!wide) return; const [v, on] = flow.at, x = 4 + v * (wide - 8), drops = [];
      for (let i = 0; i < 3; i++) { const p = (t / 1500 + i / 3) % 1, go = p * p; const r = 2.6 * on * Math.min(1, p * 5); drops.push({ x: wide - 4 - go * (wide - 4 - x) - r, w: 2 * r, r }); }
      const swell = 1.4 * on * Math.max(0, Math.cos((t / 500) * 2 * Math.PI)) ;
      under.setAttribute("d", liquid([{ x: 0, w: wide, r: 2 }], mid, 1));
      full.setAttribute("d", liquid([{ x: 0, w: x, r: 2 }, { x: x - 8, w: 8, r: 3.4 + swell * .5 }, ...drops], mid, 9));
    });
    let on = 1; e.set = (v) => flow.go([v, v >= 1 ? 0 : on], 300); e.hold = (stop) => { on = stop ? 0 : 1; flow.go([flow.to[0], on], 300); }; return e;
  },
  /** Working: one drop travels through three dots. */
  dots() {
    const e = svg("<path/>", 'class="dots" viewBox="0 0 30 12"'), ball = (x, r) => ({ x: x - r, w: 2 * r, r });
    const draw = (t) => e.firstChild.setAttribute("d", liquid([ball(5, 2.4), ball(15, 2.4), ball(25, 2.4), ball(15 - 10 * Math.cos(t / 520), 3.2)], 6, 5));
    draw(0); whileSeen(e, draw); return e;
  },
  /** Bigger loading, in four ways: "round", "split", "wave", "gather". `e.done()` pulls the drops
      together into one with a tick; `e.again()` lets them go. */
  loader(kind = "round", size = 48) {
    const e = svg('<path/><path class="tick" d="M17.2 24.4l4.25 4.25 9.35-9.35" pathLength="1"/>', `class="loader" viewBox="0 0 48 48" width="${size}" height="${size}" role="img"`), [shape, tick] = e.children, turn = 2 * Math.PI;
    const ways = {
      // Three drops run round; each speeds up and slows down, so they catch each other and part.
      round: (t) => [0, 1, 2].map((i) => { const a = t / 620 + i * turn / 3 + .95 * Math.sin(t / 620 + i * turn / 3); return { x: 24 + 13 * Math.cos(a), y: 24 + 13 * Math.sin(a), r: 5.2 - i * .7 }; }),
      // One drop pulls apart into four while it turns, and comes together again.
      split: (t) => { const out = (1 - Math.cos(t / 420)) / 2, s = out * out * (3 - 2 * out), a = t / 900; return [0, 1, 2, 3].map((i) => ({ x: 24 + 13.5 * s * Math.cos(a + i * turn / 4), y: 24 + 13.5 * s * Math.sin(a + i * turn / 4), r: 6.6 - 1.8 * s })); },
      // Five drops in a row, passing a wave along.
      wave: (t) => [0, 1, 2, 3, 4].map((i) => { const s = Math.sin(t / 300 - i * .85); return { x: 5 + i * 9.5, y: 24 - 6 * s, r: 3.1 + 1.1 * Math.max(0, s) }; }),
      // Small drops fall into a big one, which swells a little each time.
      gather: (t) => { const all = [{ x: 24, y: 24, r: 8 + .9 * Math.sin(t / 233) }]; for (let i = 0; i < 4; i++) { const p = (t / 1800 + i / 4) % 1, a = i * 2.4 + Math.floor(t / 1800 + i / 4) * 1.7 + p * 1.6, far = 20.5 * (1 - p * p); all.push({ x: 24 + far * Math.cos(a), y: 24 + far * Math.sin(a), r: 2.7 * Math.min(1, p * 4) }); } return all; },
    };
    const pull = { round: 7, split: 7, wave: 4.5, gather: 5 }[kind];
    const mix = new Flow([0], ([m]) => { tick.style.strokeDashoffset = 1 - clamp((m - .75) * 4, 0, 1); });
    const draw = (t) => { const [m] = mix.at; shape.setAttribute("d", blob(ways[kind](t).map((b, i) => ({ x: b.x + (24 - b.x) * m, y: b.y + (24 - b.y) * m, r: b.r + ((i ? 11 : 16) - b.r) * m })), 48, pull * (1 - m) + .5)); };
    draw(0); whileSeen(e, (t) => draw(t));
    e.done = () => mix.go([1], 460); e.again = () => mix.go([0], 460); return e;
  },
  /** Which page or desktop you are on. With `grow`, a faint drop buds out at the end for a new one. */
  pageDots(count, at, change, { grow } = {}) {
    const dot = length("--workspaces-dot-size"), gap = length("--workspaces-dot-gap"), wide = length("--workspaces-pill-width"), budWide = length("--workspaces-bud-width"), max = 9;
    const e = h("div", { class: "page-dots", role: "tablist" }, svg('<path class="rest"/><path/>', 'width="1" height="24"')), [rest, on] = e.querySelectorAll("path"); let bud = 0;
    const spots = () => { let x = 4; return Array.from({ length: count }, (_, i) => { const w = i === at ? wide : dot, s = { x, w }; x += w + gap; return s; }); };
    const pill = new Drop((a, b, thin) => { on.setAttribute("d", liquid([{ x: a, w: b - a, r: dot / 2 - thin }], 12, 1)); });
    // For every dot where it is and how wide, and last how far the new one is out.
    const flat = (s, bud) => [...s.flatMap((d) => [d.x, d.w]), bud];
    const flow = new Flow(flat(spots(), 0), (v) => {
      const bud = v.at(-1), dots = Array.from({ length: (v.length - 1) / 2 }, (_, i) => ({ x: v[2 * i], w: v[2 * i + 1], r: Math.min(v[2 * i + 1], dot) / 2 })), end = dots.at(-1);
      rest.setAttribute("d", liquid([...dots, ...(bud > .01 ? [{ x: end.x + end.w - dot + bud * (gap + dot), w: Math.max(dot * bud, bud * budWide), r: dot / 2 * bud }] : [])], 12, length("--workspaces-reach")));
    }); flow.scale = 10;
    const go = (next, out) => {
      if (flow.at.length < 2 * next.length + 1) { const [x, w] = flow.at.slice(-3); flow.at.splice(-1, 0, x + w + gap, dot); flow.speed.splice(-1, 0, 0, 0); }
      bud = out; flow.go(flat(next, out), time("--workspaces-move"));
    };
    const press = () => {
      e.querySelectorAll("button").forEach((b) => b.remove());
      for (let i = 0; i < count + (grow && count < max ? 1 : 0); i++) e.append(h("button", { role: "tab", "aria-label": i === count ? "New" : `Page ${i + 1}`, "aria-selected": i === at, style: `width:${(i === at ? wide : i === count ? budWide : dot) + gap}px${i ? "" : ";margin-left:1px"}`, onclick: () => pick(i) }));
    };
    const pick = (i) => { if (i === count) { count++; bud = 0; } at = i; const s = spots(); go(s, 0); pill.go(s[at].x, s[at].x + s[at].w); press(); change && change(at); };
    if (grow) { let t; e.addEventListener("pointermove", (ev) => { const last = ev.target.matches("button:last-child") && count < max; if (last && !t && !bud) t = setTimeout(() => go(spots(), 1), time("--workspaces-bud-intent")); }); e.addEventListener("pointerleave", () => { clearTimeout(t); t = null; if (bud) go(spots(), 0); }); }
    const s = spots()[at]; pill.set(s.x, s.x + s.w); press(); return e;
  },

  // ---- Text fields
  field({ hint, icon, secret, value = "", disabled, change, enter, clear } = {}) {
    const input = h("input", { type: secret ? "password" : "text", placeholder: hint, disabled, spellcheck: "false", autocomplete: "off", "aria-label": hint });
    input.value = value;
    const e = h("div", { class: "field" + (disabled ? " off" : "") }, icon && Kit.icon(icon, 14), input);
    if (disabled) input.style.opacity = 1;
    if (secret) {
      const eye = h("button", { class: "hot", "aria-label": "Show password", style: "display:flex", onclick: () => { const show = input.type === "password"; input.type = show ? "text" : "password"; eye.replaceChildren(Kit.icon(show ? "eye-off" : "eye", 14)); input.focus(); } }, Kit.icon("eye", 14));
      e.append(eye);
    }
    const x = clear && h("button", { class: "hot clear off-now", "aria-label": "Clear", tabindex: "-1", style: "display:flex", onclick: () => { input.value = ""; input.dispatchEvent(new Event("input")); input.focus(); } }, Kit.icon("x", 14));
    if (x) e.append(x);
    input.addEventListener("input", () => { if (x) x.classList.toggle("off-now", !input.value); change && change(input.value); });
    input.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && enter) enter(input.value); });
    e.addEventListener("pointerdown", (ev) => { if (ev.target !== input && !ev.target.closest("button")) { ev.preventDefault(); input.focus(); } });
    e.input = input; return e;
  },

  // ---- Lists
  row({ icon, text, under, end, tick, run, chosen, still, iconSize = 16, cls = "" }, tag = run ? "button" : "div") {
    return h(tag, { class: `row ${run ? "hot" : "still"} ${chosen ? "chosen" : ""} ${under ? "tall" : ""} ${still ? "still" : ""} ${cls}`, onclick: run },
      icon && (icon instanceof Node ? icon : Kit.icon(icon, iconSize)),
      h("span", { class: "grow elide", style: "display:block" }, Kit.words(text, "main"), under && h("span", { class: "small quiet elide", style: "display:block;margin-top:3px" }, under)),
      end, tick != null && Kit.icon("check", 16, "tick keep"));
  },
  /** One from a few rows in a card, with a line between them, for the buttons under it. */
  cardPicks(items, current, change) {
    const rows = items.map((it, i) => Kit.row({ ...it, end: h("span", { class: "small quiet" }, it.value), run: () => set(i) }));
    const set = (i) => { if (i === current) return; current = i; mark(); rows[i].focus({ focusVisible: false }); change && change(i); };
    const mark = () => rows.forEach((r, j) => { r.classList.toggle("chosen", j === current); r.tabIndex = j === Math.max(0, current) ? 0 : -1; });
    const e = h("div", { class: "card card-picks" }, rows.flatMap((r, i) => i ? [h("div", { class: "line" }), r] : [r])); mark();
    e.addEventListener("keydown", (ev) => { const to = { ArrowUp: current - 1, ArrowDown: current + 1, Home: 0, End: rows.length - 1 }[ev.key]; if (to == null) return; ev.preventDefault(); set(clamp(to, 0, rows.length - 1)); rows[current].focus({ focusVisible: true }); });
    return e;
  },
  /** Rows where one is chosen; arrows move. `action: { icon, name, run }` is a button at a row's end, like
   *  Eject. While `run` (a promise) is at work, dots stand in its place. */
  picks(items, current, change) {
    const actionOf = ({ icon, name, run }, text) => {
      const b = Kit.iconButton(icon, name, { size: 14 }), place = h("span", { class: "action" }, b);
      b.setAttribute("aria-label", name + " " + text);
      b.onclick = async () => { const dots = Kit.dots(); b.style.visibility = "hidden"; place.append(dots); await run(); dots.remove(); b.style.visibility = ""; };
      return place;
    };
    const rows = items.map((it, i) => it.heading ? h("div", { class: "heading" }, it.heading) : Kit.row({ ...it, run: () => pick(i) }));
    const e = h("div", { class: "picks" }, rows.map((r, i) => items[i].action ? h("div", { class: "with-action" }, r, actionOf(items[i].action, items[i].text)) : r));
    const set = (i) => { current = i; rows.forEach((r, j) => r.classList.toggle("chosen", j === i)); };
    const pick = (i) => { set(i); change && change(i); };
    e.addEventListener("keydown", (ev) => {
      const d = { ArrowUp: -1, ArrowDown: 1 }[ev.key]; if (!d) return; ev.preventDefault();
      let i = current + d; while (items[i] && items[i].heading) i += d;
      if (rows[i]) { pick(i); rows[i].focus(); }
    });
    set(current); e.set = (i) => { if (i !== current) set(i); }; return e;
  },
  /** A row that opens to show more under it. */
  unfold(text, inside, icon) {
    const r = Kit.row({ icon, text, end: Kit.icon("chevron-right", 14, "turn"), run: () => { r.classList.toggle("open"); r.setAttribute("aria-expanded", r.classList.contains("open")); } });
    r.setAttribute("aria-expanded", "false"); return [r, h("div", { class: "unfold" }, h("div", {}, inside))];
  },
  /** Something that scrolls, with our thin scroll bar. */
  scroller(inside, { cls = "", style = "" } = {}) {
    const view = h("div", { class: "view" }, inside), bar = h("div", { class: "bar" });
    const e = h("div", { class: "scroller " + cls, style }, view, bar);
    let hide;
    const draw = (show) => {
      const { scrollHeight: all, clientHeight: seen, scrollTop: at } = view;
      bar.hidden = all <= seen + 1; if (bar.hidden) return;
      const track = seen - 12, size = Math.max(24, track * seen / all);
      bar.style.height = size + "px"; bar.style.top = 6 + (track - size) * at / (all - seen) + "px"; bar.room = (all - seen) / (track - size);
      if (show) { bar.classList.add("show"); clearTimeout(hide); hide = setTimeout(() => bar.classList.remove("show"), 900); }
    };
    view.addEventListener("scroll", () => draw(true));
    e.addEventListener("pointermove", () => draw(true));
    new ResizeObserver(() => draw()).observe(view);
    new MutationObserver(() => draw()).observe(view, { childList: true, subtree: true });
    bar.addEventListener("pointerdown", (ev) => { ev.preventDefault(); const from = view.scrollTop; drag(ev, (dx, dy) => { view.scrollTop = from + dy * bar.room; }); });
    e.view = view; return e;
  },
  /** Rows that can be put in another order by their handle, or with Alt and the arrows. With
   *  `removes` each also has an x, and Delete does the same; the handle then sits in front. */
  sortable(items, { removes } = {}) {
    const e = h("div", { class: "card" });
    items.forEach((it) => {
      const grip = h("button", { class: "hot grip", "aria-label": "Move " + it.text, style: "display:flex" }, Kit.icon("menu", 14));
      const gone = () => { const next = row.nextElementSibling || row.previousElementSibling; settle(e, () => row.remove()); next?.querySelector(".grip").focus({ focusVisible: false }); };
      const x = removes && h("button", { class: "hot", tabindex: "-1", "aria-label": "Remove " + it.text, style: "display:flex", onclick: gone }, Kit.icon("x", 14));
      const row = Kit.row({ ...it, end: removes ? x : grip });
      if (removes) row.prepend(grip);
      const swap = (d) => { const o = d < 0 ? row.previousElementSibling : row.nextElementSibling; if (o) settle(e, () => d < 0 ? o.before(row) : o.after(row), { not: row.classList.contains("dragging") ? row : null }); return o; };
      grip.addEventListener("pointerdown", (ev) => {
        ev.preventDefault(); row.classList.add("dragging"); let off = 0; const tall = row.offsetHeight;
        drag(ev, (dx, dy) => { let y = dy - off; if (y > tall / 2 && swap(1)) off += tall; else if (y < -tall / 2 && swap(-1)) off -= tall; row.style.transform = `translateY(${dy - off}px)`; }, () => { const from = row.style.transform; row.classList.remove("dragging"); row.style.transform = ""; if (from && !still()) row.animate([{ transform: from }, {}], { duration: time("--control-slide"), easing: "cubic-bezier(.22, 1, .36, 1)" }); });
      });
      grip.addEventListener("keydown", (ev) => { const d = { ArrowUp: -1, ArrowDown: 1 }[ev.key];
        if (d) { ev.preventDefault(); if (ev.altKey) { swap(d); grip.focus(); } else (d < 0 ? row.previousElementSibling : row.nextElementSibling)?.querySelector(".grip").focus(); }
        else if (removes && (ev.key === "Delete" || ev.key === "Backspace")) { ev.preventDefault(); gone(); } });
      e.append(row);
    });
    return e;
  },

  // ---- Menus. Items: {text, icon, key, tick, run, off}, {text, items} for a menu in the menu, "-" or {heading}
  menu(items, { x, y, right, up, cls = "", start = -1, closed, parent, flip } = {}) {
    if (!parent) Kit.closeMenus();
    const rows = [], e = h("div", { class: `popup menu glass over opening`, role: "menu", tabindex: "-1" });
    const ticks = items.some((i) => i.tick != null);
    const list = items.map((it) => {
      if (it === "-") return h("div", { class: "line" });
      if (it.heading) return h("div", { class: "heading" }, it.heading);
      if (it instanceof Node) return it;
      const r = Kit.row({ icon: it.icon, text: it.text, end: it.items ? Kit.icon("chevron-right", 14, "quiet") : it.key && h("span", { class: "key" }, it.key), tick: ticks ? !!it.tick : null, chosen: it.tick, run: () => { if (it.items) return inner(r, it); (parent?.top || e).done(); it.run && it.run(); } });
      r.setAttribute("role", "menuitem"); r.tabIndex = -1;
      if (it.off) r.disabled = true; else { rows.push(r); r.items = it.items; r.addEventListener("pointermove", () => { light(rows.indexOf(r)); if (kid?.r === r) return clearTimeout(soon); if (soonFor === r) return; soonFor = r; clearTimeout(soon); soon = setTimeout(() => { soonFor = null; it.items ? inner(r, it) : shut(); }, kid ? 220 : 120); }); }
      return r;
    });
    let kid = null, soon, soonFor; const shut = () => { kid?.e.done(); kid = null; };
    const inner = (r, it, start) => { clearTimeout(soon); if (kid?.r === r || e.dataset.gone) return; shut(); const p = place(r); kid = { r, e: Kit.menu(it.items, { x: p.right - 6, y: p.y - 6, flip: p.x + 6, parent: e, start, closed: () => { kid = null; } }) }; light(rows.indexOf(r)); };
    let at = -1; const light = (i) => { rows.forEach((r, j) => r.classList.toggle("lit", i === j)); at = i; };
    if (cls === "dropdown") { const s = Kit.scroller(list, { style: "max-height:inherit" }); e.classList.add("dropdown"); e.style.display = "flex"; s.style.flex = 1; e.append(s); s.style.maxHeight = "calc(var(--settings-dropdown-max-rows) * var(--menu-row-height))"; }
    else e.append(...list);
    const before = document.activeElement;
    const done = () => { if (e.dataset.gone) return; clearTimeout(soon); shut(); if (Kit.open?.e === e) Kit.open = null; removeEventListener("pointerdown", out, true); removeEventListener("wheel", out, true); const had = e.contains(document.activeElement); close(e); closed && closed(); if (had && before) before.focus({ focusVisible: false }); };
    e.done = done; e.top = parent?.top || e; e.holds = (t) => e.contains(t) || !!kid?.e.holds(t);
    const out = (ev) => { if (!e.holds(ev.target)) done(); };
    e.addEventListener("pointerleave", () => { soonFor = null; if (!kid) { clearTimeout(soon); light(-1); } });
    e.addEventListener("keydown", (ev) => {
      if (ev.target.matches("input") && ev.key !== "Escape") return;
      if ((ev.key === "ArrowDown" || ev.key === "ArrowUp") && rows.length) { ev.preventDefault(); const d = ev.key === "ArrowDown" ? 1 : -1; light((at + d + rows.length + (at < 0 && d < 0 ? 1 : 0)) % rows.length); rows[at].scrollIntoView({ block: "nearest" }); }
      else if ((ev.key === "Enter" || ev.key === " ") && at >= 0) { ev.preventDefault(); rows[at].click(); }
      else if (ev.key === "Escape") { ev.stopPropagation(); done(); }
      else if (ev.key === "ArrowRight" && rows[at]?.items) { ev.preventDefault(); inner(rows[at], { items: rows[at].items }, 0); }
      else if (ev.key === "ArrowLeft" && parent) { ev.preventDefault(); done(); }
      else if (ev.key === "Tab") e.top.done();
    });
    document.getElementById("popups").append(e);
    const s = screenSize(), w = e.offsetWidth, tall = e.offsetHeight;
    let left = right != null ? right - w : x, top = y; if (flip != null && left + w > s.w - 6) left = flip - w;
    if (top + tall > s.h - 6) top = Math.max(6, (up ?? y) - tall);
    e.style.left = clamp(left, 6, s.w - w - 6) + "px"; e.style.top = top + "px";
    e.style.transformOrigin = `${right != null ? "right" : "left"} ${top < y ? "bottom" : "top"}`;
    if (!parent) Kit.open = { e, done };
    if (!parent) setTimeout(() => { addEventListener("pointerdown", out, true); addEventListener("wheel", out, true); });
    if (start >= 0) light(start);
    e.focus({ preventScroll: true });
    return e;
  },
  closeMenus() { if (Kit.open) Kit.open.done(); },

  /** The name label over something the mouse rests on. */
  tip(e, text, { stays } = {}) {
    let wait, label;
    const off = () => { clearTimeout(wait); if (label) close(label); label = null; };
    const show = () => {
      clearTimeout(wait);
      if (!e.isConnected || label) return;
      const p = place(e); const words = typeof text === "function" ? text() : text;
      label = h("div", { class: `popup tip glass over opening ${words.includes("\n") ? "lines" : ""}` }, h("span", {}, words));
      document.getElementById("popups").append(label);
      const w = label.offsetWidth, s = screenSize(), above = p.y > s.h / 2;
      label.style.left = clamp(p.x + p.w / 2 - w / 2, 6, s.w - w - 6) + "px"; label.style.top = (above ? p.y - label.offsetHeight - 6 : p.bottom + 6) + "px";
    };
    const on = () => { clearTimeout(wait); wait = setTimeout(show, time("--dock-label-delay")); };
    e.addEventListener("pointerenter", on); e.addEventListener("pointerleave", off);
    if (stays) {
      e.addEventListener("click", () => (label && !e.matches(":hover") ? off() : show())); e.addEventListener("blur", off);
      e.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && label) { ev.stopPropagation(); off(); } });
    } else e.addEventListener("pointerdown", off);
    return e;
  },

  // ---- Messages
  dialog({ icon, title, text, inside, buttons }) {
    Kit.closeMenus();
    const before = document.activeElement, blocker = h("div", { class: "blocker" });
    const done = () => { blocker.remove(); close(e); if (before) before.focus({ focusVisible: false }); };
    const e = h("div", { class: "popup dialog glass over big opening", role: "alertdialog", "aria-label": title, tabindex: "-1", style: "--from:var(--motion-window-open-from-scale);--time:var(--motion-window-open-time);--curve:var(--motion-settle)" },
      icon && Kit.icon(icon, 24, "quiet"), h("div", { class: "large strong" }, title), text && h("div", { class: "quiet" }, text), inside,
      h("div", { class: "buttons" }, buttons.map((b) => Kit.button(b.text, { main: b.main, red: b.red, disabled: b.off, onclick: () => { done(); b.run && b.run(); } }))));
    e.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") { ev.stopPropagation(); done(); }
      if (ev.key === "Enter" && !ev.target.matches("button:not(.main)")) { ev.preventDefault(); e.querySelector(".main")?.click(); }
      if (ev.key === "Tab") { const f = [...e.querySelectorAll("button:not(:disabled, [tabindex=\"-1\"]), input, [tabindex=\"0\"]")], i = f.indexOf(document.activeElement); ev.preventDefault(); f[(i + (ev.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
    });
    document.getElementById("popups").append(blocker, e);
    (e.querySelector("input") || e).focus(); return e;
  },
  notify({ icon = "bell", title, text, action, stay }) {
    const x = h("button", { class: "hot", "aria-label": "Close", style: "display:flex;height:18px;align-items:center", onclick: () => go() }, Kit.icon("x", 14));
    const e = h("div", { class: "notice glass over sliding", role: "status" }, Kit.icon(icon, 16), h("div", { style: "flex:1;min-width:0" }, h("div", { class: "strong", style: "line-height:18px" }, title), h("div", { class: "small quiet", style: "margin-top:3px" }, text), action && h("div", { style: "margin-top:9px" }, Kit.button(action.text, { onclick: () => { go(); action.run && action.run(); } }))), x);
    let t; const go = () => { clearTimeout(t); if (e.dataset.gone) return; const ms = time("--motion-window-movement-time"), all = e.parentElement; close(e, "leaving", 2 * ms + 50); setTimeout(() => all && settle(all, () => e.remove()), ms * .5); };
    const wait = () => { if (!stay) t = setTimeout(go, 6000); };
    e.addEventListener("pointerenter", () => clearTimeout(t)); e.addEventListener("pointerleave", wait); wait();
    const all = document.getElementById("notices"); settle(all, () => all.prepend(e), { not: e }); return e;
  },
  state({ icon, title, text, button, red }) {
    return h("div", { class: "state" }, Kit.icon(icon, 24, red ? "red" : "quiet"), h("div", { class: "strong", style: "margin-top:6px" }, title), h("div", { class: "small quiet", style: "max-width:260px" }, text), button && Kit.button(button.text, { onclick: button.run }));
  },

  // ---- Tabs
  tabs(names, change, make) {
    const e = h("div", { class: "tabs", role: "tablist" }); let on;
    const all = () => [...e.querySelectorAll(".tab:not([data-gone])")];
    const choose = (t) => { on = t; for (const c of all()) c.classList.toggle("chosen", c === t); change && change(t.name); };
    // A tab grows in and narrows away, and the others make room.
    const resize = (t, open) => t.animate([{ width: 0, minWidth: 0, paddingLeft: 0, paddingRight: 0, opacity: 0 }, {}], { duration: time("--control-slide"), easing: "cubic-bezier(.22, 1, .36, 1)", direction: open ? "normal" : "reverse" }).finished;
    const shut = async (t) => { const l = all(), i = l.indexOf(t); if (l.length < 2 || i < 0) return; t.dataset.gone = 1; if (on === t) choose(l[i + 1] || l[i - 1]); t.classList.remove("chosen"); t.style.overflow = "hidden"; await resize(t, false); t.remove(); };
    const add = (name) => {
      const t = h("div", { class: "tab hot", role: "tab", tabindex: "0", onpointerdown: (ev) => { if (!ev.target.closest(".icon-button")) choose(t); } }, Kit.words(name),
        h("button", { class: "icon-button hot", "aria-label": "Close tab", onclick: () => shut(t) }, Kit.icon("x", 12)));
      t.name = name; t.addEventListener("keydown", (ev) => { const l = all(), o = { ArrowLeft: l[l.indexOf(t) - 1], ArrowRight: l[l.indexOf(t) + 1] }[ev.key]; if (o) { choose(o); o.focus(); } });
      plus.before(t); return t;
    };
    const plus = h("button", { class: "icon-button hot", "aria-label": "New tab", onclick: () => { const t = add(make ? make() : "New tab"); choose(t); resize(t, true); } }, Kit.icon("plus", 14));
    e.append(plus); const first = names.map(add)[0]; choose(first); return e;
  },

  // ---- Windows (the real ones are drawn by the desktop; this is how they look)
  window({ title, inside, front = true, style }) {
    const control = (icon, label) => h("button", { class: "control hot", "aria-label": label }, Kit.icon(icon, icon === "square" ? 13 : icon === "x" ? 17 : 15));
    return h("section", { class: "window glass" + (front ? " front" : ""), "aria-label": title, style },
      h("div", { class: "title-bar" }, h("div", { class: "name" }, title), control("minus", "Minimize"), control("square", "Maximize"), control("x", "Close")), inside);
  },
};
