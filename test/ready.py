"""Login, a click, the window closed, a click again. Uses the real start program and a real bus."""
from drive import *
import statistics as st
if "DBUS_SESSION_BUS_ADDRESS" not in os.environ: os.execvp("sh", ["sh", "-c", "dbus-run-session -- python3 \"$@\" 2>/dev/null", "x", *sys.argv])
os.dup2(1, 2)
a = re.sub("unix:path=", "", os.environ["DBUS_SESSION_BUS_ADDRESS"]) if (re := __import__("re")) else 0
os.symlink(APP, "/usr/lib64/porcelain-browser"); sp.run(["cp", "/pb/work/root-aarch64/usr/bin/porcelain-browser", "/usr/bin/"])
at = [0]; ev = threading.Event()
class Ping(http.server.BaseHTTPRequestHandler):
    def log_message(s, *a): pass
    def do_POST(s): at[0] = time.time(); ev.set(); s.send_response(200); s.send_header("content-length", "0"); s.end_headers()
    def do_GET(s):
        b = b"<title>t</title><p>hello<script>requestAnimationFrame(()=>requestAnimationFrame(()=>fetch('/ping',{method:'POST',body:'x'})))</script>"
        s.send_response(200); s.send_header("content-type", "text/html"); s.send_header("content-length", str(len(b))); s.end_headers(); s.wfile.write(b)
threading.Thread(target=http.server.ThreadingHTTPServer(("127.0.0.1", 8001), Ping).serve_forever, daemon=True).start()
def windows(): return [(w["app_id"], w["title"], w["is_focused"]) for w in json.loads(sp.run(["/tmp/niri", "msg", "-j", "windows"], capture_output=True, text=True).stdout)]
def ours():
    for d in glob.glob("/proc/[0-9]*"):
        try:
            if "/liteweb" in os.readlink(d + "/exe"): yield d
        except OSError: pass
def mem(): return sum(int(l.split()[1]) for d in ours() for l in open(d + "/smaps_rollup") if l.startswith("Pss:")) // 1024
def click(*a): return sp.Popen(["porcelain-browser", *a], stderr=open("/tmp/b2.log", "a"))
def close():
    for w in json.loads(sp.run(["/tmp/niri", "msg", "-j", "windows"], capture_output=True, text=True).stdout): sp.run(["/tmp/niri", "msg", "action", "close-window", "--id", str(w["id"])])
    time.sleep(1)
if len(sys.argv) > 1:
    # Only the times, with parts taken away: "plain" is a bare desktop, "stock" also an untouched Firefox.
    if sys.argv[1] in ("plain", "stock"):
        sp.Popen("weston --backend=headless --renderer=gl --width=1280 --height=800 --socket=w1 --idle-time=0".split(), stdout=sp.DEVNULL, stderr=sp.DEVNULL); time.sleep(1.5); os.environ["WAYLAND_DISPLAY"] = "w1"
    else: desktop()
    T = """
    try { const G = Cu.getGlobalForObject(Services), L = [], S = (n) => L.push(n + "@" + Date.now());
    if ("%s" === "stock") Services.obs.addObserver(() => Services.startup.enterLastWindowClosingSurvivalArea(), "final-ui-startup");
    Services.obs.addObserver((w) => { S("opened"); w.addEventListener("DOMContentLoaded", () => S("dom"), {once:true}); w.addEventListener("load", () => { S("load"); w.requestAnimationFrame(() => S("frame")); }, {once:true}); w.addEventListener("MozAfterPaint", () => S("paint"), {once:true}); }, "domwindowopened");
    Services.obs.addObserver(() => S("delayed"), "browser-delayed-startup-finished");
    Services.obs.addObserver((s) => { if (/8001/.test(s.QueryInterface(Ci.nsIHttpChannel).URI.spec)) { S("asks"); if (/ping/.test(s.URI.spec)) { dump("TIMES " + L.join(" ") + "\\n"); L.length = 0; } } }, "http-on-modify-request");
    Services.obs.addObserver(() => { L.length = 0; }, "domwindowclosed");
    if (Services.env.get("PROF")) { const {setTimeout} = ChromeUtils.importESModule("resource://gre/modules/Timer.sys.mjs"); setTimeout(() => Services.profiler.StartProfiler(4000000, 4, ["js", "stackwalk"], ["GeckoMain"]), 8000);
      setTimeout(async () => { const d = await Services.profiler.getProfileDataAsync(); await G.IOUtils.writeJSON("/tmp/prof.json", d); dump("PROF written\\n"); }, 12500); }
    } catch (e) { dump("TIMES " + e + "\\n"); }""" % sys.argv[1]
    sp.run(["cp", "-r", "/pb/work/ff-aarch64" if sys.argv[1] == "stock" else APP, "/tmp/app"]); os.remove("/usr/lib64/porcelain-browser"); os.symlink("/tmp/app", "/usr/lib64/porcelain-browser")
    os.makedirs("/tmp/app/defaults/pref", exist_ok=True); open("/tmp/app/defaults/pref/t.js", "w").write('pref("general.config.filename","t.cfg");pref("general.config.obscure_value",0);pref("general.config.sandbox_enabled",false);pref("browser.dom.window.dump.enabled",true);pref("browser.preonboarding.enabled",false);pref("termsofuse.bypassNotification",true);\n'); open("/tmp/app/t.cfg", "w").write("//\n" + "".join(f"lockPref({json.dumps(k)}, {v});" for k, v in (x.split("=") for x in sys.argv[2:])) + T)
    os.makedirs("/tmp/app/browser", exist_ok=True)
    if sys.argv[1] == "stock": open("/tmp/app/browser/application.ini", "w").write(open(APP + "/browser/application.ini").read())
    if os.environ.get("AT") == "bus": sp.Popen("dbus-monitor --profile > /tmp/bus.log", shell=True)
    if os.environ.get("AT") == "1": print(sp.run("dbus-send --session --print-reply --dest=org.a11y.Bus /org/a11y/bus org.a11y.Bus.GetAddress", shell=True, capture_output=True, text=True).stdout[-80:])
    b = sp.Popen(["porcelain-browser", "--silent"], stdout=open("/tmp/b.log", "w"), stderr=sp.STDOUT); time.sleep(7)
    if os.environ.get("AT") != "cold" and os.environ.get("NIRI_SOCKET"): sp.Popen(["foot"], stderr=sp.DEVNULL); time.sleep(1.5); print("a glass window before:", windows()); close()
    time.sleep(1)
    r = []
    for _ in range(1 if os.environ.get("PROF") else int(os.environ.get("N", 8))):
        ev.clear(); t = time.time(); click("http://127.0.0.1:8001/"); r.append(round((at[0] - t) * 1000) if ev.wait(8) else None); time.sleep(.8)
        l = [x.split("@") for x in open("/tmp/b.log").read().split("TIMES ")[-1].split("\n")[0].split() if "@" in x]; print(r[-1], " ".join(f"{n} {int(v) - round(t * 1000)}" for n, v in l))
        if "WAYLAND" and sys.argv[1] in ("plain", "stock"): break_ = None
        if os.environ.get("NIRI_SOCKET"): close()
    if os.environ.get("PROF"):
        for _ in range(60): time.sleep(.3) if not os.path.exists("/tmp/prof.json") else None
        print(open("/tmp/b.log").read()[-400:])
        time.sleep(2); d = json.load(open("/tmp/prof.json")); th = d["threads"][0]; base = d["meta"]["startTime"]; S = th["samples"]["data"]; K = th["stackTable"]["data"]; F = th["frameTable"]["data"]; N = th["stringTable"]; tot = {}; m = {n: int(v) for n, v in l}; prev = None
        print({n: v - round(t * 1000) for n, v in m.items()})
        for x in S:
            at_ = base + x[1]
            if not (m.get("paint", m["asks"]) - 5 <= at_ <= m["asks"]) or x[0] is None: prev = at_; continue
            seen_ = set(); k = x[0]; w = min(at_ - (prev or at_), 20); prev = at_
            while k is not None: seen_.add(N[F[K[k][1]][0]]); k = K[k][0]
            for n in seen_: tot[n] = tot.get(n, 0) + w
        import bisect, collections; libs = sorted((x["start"], x["end"], x["name"]) for x in d["libs"]); C = collections.Counter(); who = collections.Counter()
        for x in S:
            if x[0] is None or not m["paint"] <= base + x[1] <= m["delayed"]: continue
            k = x[0]; st_ = []
            while k is not None: st_.append(N[F[K[k][1]][0]]); k = K[k][0]
            if not any("openLinkIn" in q for q in st_): continue
            o = []
            for q in st_:
                if "openLinkIn" in q: break
                if q.startswith("0x"): a_ = int(q, 16); i = bisect.bisect(libs, (a_, 1 << 65)) - 1; q = libs[i][2] + "+" + hex(a_ - libs[i][0]) if i >= 0 and a_ < libs[i][1] else "?"
                o.append(q)
            C[" < ".join(o[:14])] += 1
            for q in set(o): who[q] += 1
        for q, n in C.most_common(6): print("STACK", n, q)
        for q, n in who.most_common(40): print("WHO", n, q[:120])
        for n, v in sorted(tot.items(), key=lambda q: -q[1])[:600]:
            if (".mjs" in n or ".js" in n or "::" in n or "poll" in n) and v > 25: print(round(v), n[:170])
        sys.exit()
    if os.environ.get("AT") == "bus":
        for q in open("/tmp/bus.log").read().split("\n"):
            q = q.split("\t")
            try:
                if t - .05 < float(q[1]) < t + 1: print("BUS", round((float(q[1]) - t) * 1000), *q[2:])
            except (IndexError, ValueError): pass
    print(sys.argv[1], r, mem()); b.terminate(); sys.exit()
desktop()
b = sp.Popen(["porcelain-browser", "--silent"], stdout=open("/tmp/b.log", "w"), stderr=sp.STDOUT); seen = set()
for i in range(60):
    w = windows(); seen |= set(w)
    if w and "shot" not in seen: seen.add("shot"); time.sleep(.6); sp.run(["grim", OUT + "/ready-warm.png"])
    time.sleep(.1)
print("windows seen while it got ready:", seen, "now:", windows()); print("waiting:", mem(), "MiB in", len(list(ours())), "processes"); print("where:", sp.run("ls -d /tmp/h/.* /tmp/h/.*/* /tmp/h/.*/*/*| head -20", shell=True, capture_output=True, text=True).stdout.split())
r = []; sp.Popen(["foot"], stderr=sp.DEVNULL); time.sleep(1.5); close()
for _ in range(4):
    ev.clear(); t = time.time(); click("http://127.0.0.1:8001/"); r.append(round((at[0] - t) * 1000) if ev.wait(8) else None); time.sleep(.6); close()
print("click to finished page, ms: first", r[0], "then", r[1:]); print("still waiting:", b.poll() is None, windows())
click(); time.sleep(1.5); print("no address:", windows()); sp.run(["grim", OUT + "/ready-new.png"])
click("http://127.0.0.1:8001/a"); time.sleep(1); print("a link goes into the same window:", windows()); click("--private-window"); time.sleep(1.5); print("private:", windows()); close()

click("http://127.0.0.1:8001/last"); time.sleep(1.5)
t = time.time()
q = sp.Popen(["porcelain-browser", "--quit"], env={**os.environ, "MAINPID": str(b.pid)}); print("shutdown: ended with", b.wait(15), "after", round(time.time() - t, 1), "s; asked program:", q.wait(5))
f = glob.glob("/tmp/h/.config/porcelain/browser/*/"); print("profile:", f, [os.path.exists(x + "sessionstore.jsonlz4") for x in f])
b = sp.Popen(["porcelain-browser", "--silent"], stdout=open("/tmp/b.log", "a"), stderr=sp.STDOUT); time.sleep(5); click(); time.sleep(1.5); print("next day:", windows()); b.kill()
print(open("/tmp/b.log").read()[-900:])
