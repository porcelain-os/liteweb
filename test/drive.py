"""Drives the browser in our real desktop on a screen that isn't there. `python3 -i drive.py` or import it.
Talks to it through Firefox's own test port. Nothing here ships."""
import json, os, builtins, functools
print = functools.partial(builtins.print, flush=True)
import os, socket, subprocess as sp, sys, threading, time, http.server, glob
os.environ.update(HOME="/tmp/h", XDG_RUNTIME_DIR="/tmp/run", LIBGL_ALWAYS_SOFTWARE="1", MOZ_ENABLE_WAYLAND="1", XDG_CURRENT_DESKTOP="niri", LC_ALL="C.UTF-8")
for d in ("/tmp/h", "/tmp/run", "/tmp/p"): os.makedirs(d, 0o700, exist_ok=True)
APP = os.environ.get("APP", "/pb/work/out-" + os.uname().machine); OUT = os.environ.get("OUT", "/pb/work/shots"); os.makedirs(OUT, exist_ok=True)
SITE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "site")

class Site(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a): super().__init__(*a, directory=SITE)
    def log_message(s, *a): pass
    def end_headers(s): s.send_header("Cache-Control", "no-store"); super().end_headers()
    def do_GET(s):
        if s.path.startswith("/slow"):
            s.send_response(200); s.send_header("Content-Type", "application/octet-stream"); s.send_header("Content-Disposition", 'attachment; filename="bergen-to-voss-map.pdf"'); s.send_header("Content-Length", "30000000"); s.end_headers()
            try:
                for _ in range(300): s.wfile.write(b"x" * 100000); time.sleep(.15)
            except OSError: pass
            return
        super().do_GET()
threading.Thread(target=http.server.ThreadingHTTPServer(("127.0.0.1", 8000), Site).serve_forever, daemon=True).start()

def desktop(dark=False, w=1280, h=800):
    """Weston holds our niri, niri holds the browser."""
    os.makedirs("/tmp/h/.config/porcelain", exist_ok=True); json.dump({"appearance": {"dark_mode": dark, "reduce_transparency": bool(os.environ.get("SOLID"))}}, open("/tmp/h/.config/porcelain/settings.json", "w"))
    sp.Popen(f"weston --backend=headless --renderer=gl --width={w} --height={h} --socket=w1 --idle-time=0".split(), stdout=sp.DEVNULL, stderr=sp.DEVNULL)
    c = open("/etc/niri/config.kdl").read(); c = "\n".join(l for l in c.split("\n") if not l.startswith("spawn-at-startup"))
    wall = "/pb/work/wall-%s.png" % ("dark" if dark else "light")
    c += "\n" + open("/pb/system/niri-browser.kdl").read()
    open("/tmp/c.kdl", "w").write(c); sp.run(["cp", "/usr/bin/niri", "/tmp/niri"])
    if (v := sp.run(["/tmp/niri", "validate", "-c", "/tmp/c.kdl"], capture_output=True, text=True)).returncode: sys.exit(v.stderr)
    for _ in range(50):
        if os.path.exists("/tmp/run/w1"): break
        time.sleep(.1)
    sp.Popen(["/tmp/niri", "-c", "/tmp/c.kdl"], env={**os.environ, "WAYLAND_DISPLAY": "w1"}, stdout=open("/tmp/n.log", "w"), stderr=sp.STDOUT)
    for _ in range(80):
        if (s := glob.glob("/tmp/run/niri.*.sock")): break
        time.sleep(.1)
    os.environ.update(NIRI_SOCKET=s[0], WAYLAND_DISPLAY=os.path.basename(s[0]).split(".")[1])
    if os.path.exists(wall): sp.Popen(["swaybg", "-i", wall, "-m", "fill"], stdout=sp.DEVNULL, stderr=sp.DEVNULL)
    global DARK; DARK = dark

class Browser:
    def __init__(self, *args, prefs=()):
        with open("/tmp/p/user.js", "w") as f:
            for k, v in {**dict(prefs), "ui.systemUsesDarkTheme": int(DARK), "layout.accessiblecaret.enabled_on_touch": False, "remote.prefs.recommended": False}.items(): f.write(f"user_pref({json.dumps(k)}, {json.dumps(v)});\n")
        self.p = sp.Popen([APP + "/liteweb", "--app", APP + "/browser/application.ini", "--marionette", "--remote-allow-system-access", "--profile", "/tmp/p", *args], stdout=open("/tmp/b.log", "w"), stderr=sp.STDOUT)
        self.again()
    def gone(self):
        """Waits until it has ended."""
        try:
            while self.s.recv(4096): pass
        except OSError: pass
    def again(self):
        """Connects, for the first time or after it restarted itself."""
        for _ in range(150):
            try: self.s = socket.create_connection(("127.0.0.1", 2828), 30); break
            except OSError: time.sleep(.1)
        self.s.settimeout(40); self.recv(); self.i = 0
        self.cmd("WebDriver:NewSession"); self.cmd("Marionette:SetContext", value="chrome"); self.cmd("WebDriver:SetTimeouts", script=30000, pageLoad=30000)
    def recv(self):
        n = b""
        while (c := self.s.recv(1)) != b":": n += c
        n = int(n); b = b""
        while len(b) < n: b += self.s.recv(n - len(b))
        return json.loads(b)
    def cmd(self, name, **a):
        self.i += 1; m = json.dumps([0, self.i, name, a]).encode(); self.s.sendall(b"%d:" % len(m) + m); r = self.recv()
        if r[2]: raise RuntimeError(r[2]["message"][:400] + "\n" + "".join(open("/tmp/b.log", errors="replace").readlines()[-12:]))
        return r[3]
    def js(self, code):
        """Runs in the newest browser window: W window, B tabs, P our parts, S(what) an element in our corners."""
        r = self.cmd("WebDriver:ExecuteAsyncScript", args=[], newSandbox=True, script="""const done=arguments[arguments.length-1], W=Services.wm.getMostRecentWindow('navigator:browser'), B=W.gBrowser, P=W.P;
          const text=()=>[...P.lifted.keys()].filter(e=>!e.dataset.gone).map(e=>e.innerText).join(' | '), shut=async()=>{P.shown?.done();P.Kit.closeMenus();await wait(300)};
          const wait=ms=>new Promise(r=>W.setTimeout(r,ms)), find=(s)=>{for(const l of P.lifted.values()){const e=l.shadow.querySelector(s);if(e)return e}};
          const page=()=>B.selectedBrowser.contentDocument, open=async(u)=>{let t=B.addTrustedTab(u);B.selectedTab=t;for(let i=0;i<80&&(t.hasAttribute('busy')||t.linkedBrowser.currentURI.spec=='about:blank');i++)await wait(100);await wait(400);return t};
          const until=async(f,ms=8000)=>{for(let t=0;t<ms;t+=50){let r;try{r=await f()}catch{};if(r)return r;await wait(50)}return null}; const click=e=>{const r=e.getBoundingClientRect(),w=W,o={clientX:r.x+r.width/2,clientY:r.y+r.height/2,bubbles:true,composed:true};for(const t of ['pointerdown','mousedown','pointerup','mouseup'])e.dispatchEvent(new w[t[0]=='p'?'PointerEvent':'MouseEvent'](t,o));e.click()};
          (async()=>{""" + code + """})().then(r=>done(r===undefined?null:r),e=>done('ERROR '+e+' '+(e.stack||'').split('\\n')[0]))""")["value"]
        return r
    def inside(self, code):
        """Runs in the website that is shown."""
        self.cmd("Marionette:SetContext", value="content")
        try:
            h = self.cmd("WebDriver:GetWindowHandles"); self.cmd("WebDriver:SwitchToWindow", handle=self.here(), focus=False)
            return self.cmd("WebDriver:ExecuteScript", script=code, args=[])["value"]
        finally: self.cmd("Marionette:SetContext", value="chrome")
    def here(self):
        self.cmd("Marionette:SetContext", value="chrome")
        r = self.js("const {NavigableManager:N}=ChromeUtils.importESModule('chrome://remote/content/shared/NavigableManager.sys.mjs');return N.getIdForBrowser(B.selectedBrowser)")
        self.cmd("Marionette:SetContext", value="content"); return r
    def shot(self, name): time.sleep(.45); sp.run(["grim", f"{OUT}/{name}.png"]); return name
    def errors(self):
        bad = [l for l in open("/tmp/b.log", errors="replace") if "JavaScript error" in l or "console.error" in l or "Missing chrome" in l]
        return bad
    def problems(self, n=25):
        for l in self.errors()[:n]: print("!", l.strip()[:330])
    def quit(self):
        try: self.cmd("Marionette:Quit", flags=["eForceQuit"])
        except Exception: pass
        self.p.wait(20)
