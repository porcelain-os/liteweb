// © 2026 Porcelain OS. All rights reserved. See ASSETS-LICENSE.md.
// Liquid shapes: the same math as the workspace dots in the shell (porcelain-ui/liquid.rs).
// Pills on one line that come close flow together, and pinch apart like drops.

/** Joins two distances softly. `k` is how far shapes reach for each other. */
const softMin = (a, b, k) => { const t = Math.max(0, Math.min(1, .5 + .5 * (b - a) / k)); return b + (a - b) * t - k * t * (1 - t); };

/** The outline around pills {x, w, r} whose middles sit at height `mid`, as an SVG path. */
function liquid(pills, mid, reach) {
  pills = pills.filter((p) => p.r > .1); if (!pills.length) return "";
  const field = (x, y) => pills.reduce((all, p) => {
    const left = p.x + p.r, right = Math.max(left, p.x + p.w - p.r);
    const d = Math.hypot(x - Math.max(left, Math.min(right, x)), y) - p.r;
    return all == null ? d : softMin(all, d, reach);
  }, null);
  const tall = Math.max(...pills.map((p) => p.r)) + reach;
  const height = (x) => { let a = 0, b = tall; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; field(x, m) < 0 ? a = m : b = m; } return a; };
  const edge = (out, inn) => { for (let i = 0; i < 12; i++) { const m = (out + inn) / 2; field(m, 0) < 0 ? inn = m : out = m; } return inn; };
  const from = Math.min(...pills.map((p) => p.x)) - reach, to = Math.max(...pills.map((p) => p.x + p.w)) + reach;
  let path = "", run = null;
  const finish = (end) => {
    const xs = [run, run + .04, run + .15, run + .4]; for (let x = run + 1; x < end - .5; x++) xs.push(x); xs.push(end - .4, end - .15, end - .04, end);
    const pts = xs.sort((a, b) => a - b).map((x) => [x.toFixed(2), height(x)]);
    path += "M" + pts.map(([x, y]) => `${x} ${(mid - y).toFixed(2)}`).join("L") + "L" + pts.reverse().map(([x, y]) => `${x} ${(mid + y).toFixed(2)}`).join("L") + "Z";
    run = null;
  };
  for (let x = from; x <= to + 1; x++) {
    const inside = field(x, 0) < 0;
    if (inside && run == null) run = edge(x - 1, x);
    if (!inside && run != null) finish(edge(x, x - 1));
  }
  return path;
}

/** The deck's "calm glide", as a function of time from 0 to 1. */
const glide = (() => {
  const at = (t, a, b) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3;
  return (x) => { if (x <= 0) return 0; if (x >= 1) return 1; let a = 0, b = 1; for (let i = 0; i < 16; i++) { const m = (a + b) / 2; at(m, .22, .36) < x ? a = m : b = m; } return at(a, 1, 1); };
})();

/** Runs `step(now)` before every frame for as long as it returns true. Nothing runs at rest. */
function animate(step) { let id = requestAnimationFrame(function next(now) { if (step(now)) id = requestAnimationFrame(next); }); return () => cancelAnimationFrame(id); }
const still = () => document.documentElement.hasAttribute("data-still");

/** Numbers that move to new values like something with weight. Sent somewhere else halfway, they
    turn around smoothly instead of starting over. `ms` is about how long the way takes: one time,
    or one for each number. Nothing runs once they have arrived. */
class Flow {
  constructor(at, draw) { this.draw = draw; this.set(at); }
  set(at) { this.stop?.(); this.stop = null; this.at = [...at]; this.to = [...at]; this.speed = at.map(() => 0); this.draw(this.at); }
  go(to, ms) {
    if (still()) return this.set(to);
    to.forEach((v, i) => { this.at[i] ??= v; this.speed[i] ??= 0; }); this.at.length = this.speed.length = to.length; this.to = [...to]; this.ms = ms;
    if (this.stop) return;
    let last = performance.now();
    this.stop = animate((now) => {
      const dt = Math.max(0, Math.min(40, now - last)); last = now; let moving = false;
      this.to.forEach((goal, i) => {
        const w = 6.6 / (Array.isArray(this.ms) ? this.ms[i] : this.ms), d = this.at[i] - goal, c = (this.speed[i] + w * d) * dt, e = Math.exp(-w * dt);
        this.at[i] = goal + (d + c) * e; this.speed[i] = (this.speed[i] - w * c) * e;
        if (Math.abs(this.at[i] - goal) < .002 * Math.max(1, this.scale || 1) && Math.abs(this.speed[i]) < .0005 * (this.scale || 1)) { this.at[i] = goal; this.speed[i] = 0; } else moving = true;
      });
      this.draw(this.at); if (!moving) this.stop = null; return moving;
    });
  }
}
/** Something with two ends, `a` and `b`, that moves like a drop: the front leaves first and the
    back follows. `draw(a, b, thin)` gets how much thinner it is while stretched, 0 to 1. */
class Drop {
  constructor(draw) { this.flow = null; this.draw = draw; }
  set(a, b) { this.size = b - a; const show = ([x, y]) => this.draw(x, y, Math.max(0, Math.min(1, (y - x - this.size) / 60))); if (this.flow) this.flow.set([a, b]); else { this.flow = new Flow([a, b], show); this.flow.scale = 20; } }
  go(a, b) { this.size = b - a; const front = time("--workspaces-move"), back = time("--workspaces-trail") + time("--workspaces-trail-delay"), [x, y] = this.flow.at; this.flow.go([a, b], a + b > x + y ? [back, front] : [front, back]); }
}
/** The outline around round drops {x, y, r} anywhere in a square of `size`, as an SVG path. Each
    square of a fine grid is asked where the edge crosses it; the pieces are joined and rounded. */
function blob(balls, size, reach, step = size / 44) {
  const n = Math.ceil(size / step) + 1, f = new Float32Array(n * n); balls = balls.filter((b) => b.r > .1);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let d = 1e3; for (const b of balls) { const e = Math.hypot(i * step - b.x, j * step - b.y) - b.r; d = d > 999 ? e : softMin(d, e, reach); } f[j * n + i] = d; }
  const next = new Map(), spot = new Map();
  const cross = (a, b) => { if (a > b) [a, b] = [b, a]; const key = a * 2 + (b - a === 1 ? 0 : 1); if (!spot.has(key)) { const t = f[a] / (f[a] - f[b]), x = a % n, y = (a - x) / n; spot.set(key, b - a === 1 ? [(x + t) * step, y * step] : [x * step, (y + t) * step]); } return key; };
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const c = [j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i], inn = c.map((k) => f[k] < 0);
    // Walk around the square: where the edge comes in, it runs to where it goes out.
    const goIn = [], goOut = []; for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; if (inn[k] !== inn[m]) (inn[m] ? goIn : goOut).push([k, cross(c[k], c[m])]); }
    for (const [k, key] of goIn) { const out = goOut.reduce((a, b) => ((b[0] - k + 4) % 4 < (a[0] - k + 4) % 4 ? b : a)); next.set(out[1], key); }
  }
  let path = ""; const mid = (p, q) => `${((p[0] + q[0]) / 2).toFixed(2)} ${((p[1] + q[1]) / 2).toFixed(2)}`;
  while (next.size) {
    const loop = []; let k = next.keys().next().value; while (next.has(k)) { loop.push(spot.get(k)); const to = next.get(k); next.delete(k); k = to; }
    if (loop.length > 2) path += "M" + mid(loop.at(-1), loop[0]) + loop.map((p, i) => `Q${p[0].toFixed(2)} ${p[1].toFixed(2)} ${mid(p, loop[(i + 1) % loop.length])}`).join("") + "Z";
  }
  return path;
}
/** Draws before every frame, but only while `e` can be seen. */
function whileSeen(e, draw) {
  let stop; const run = (seen) => { stop?.(); stop = null; if (seen) stop = animate((t) => { draw(still() ? t / 3 : t); return e.isConnected; }); };
  new IntersectionObserver((all) => run(all.at(-1).isIntersecting)).observe(e); return () => run(false);
}
