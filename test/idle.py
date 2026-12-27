"""How much a waiting browser disturbs a computer at rest."""
from drive import *
sys.tracebacklimit = 0; desktop(); os.symlink(APP, "/usr/lib64/porcelain-browser") if not os.path.exists("/usr/lib64/porcelain-browser") else 0
sp.Popen(["dbus-daemon", "--session", "--address=unix:path=/tmp/run/bus", "--nofork"], stderr=sp.DEVNULL); os.environ["DBUS_SESSION_BUS_ADDRESS"] = "unix:path=/tmp/run/bus"
b = sp.Popen(["/pb/work/root-%s/usr/bin/porcelain-browser" % os.uname().machine, "--silent"], stdout=sp.DEVNULL, stderr=sp.DEVNULL); 
if "again" in sys.argv: time.sleep(48); sp.run(["/pb/work/root-%s/usr/bin/porcelain-browser" % os.uname().machine, "--quit"], env={**os.environ, "MAINPID": str(b.pid)}); b.wait(9); b = sp.Popen(["/pb/work/root-%s/usr/bin/porcelain-browser" % os.uname().machine, "--silent"], stdout=sp.DEVNULL, stderr=sp.DEVNULL)
S = 8 if len(sys.argv) < 3 else int(sys.argv[2]); time.sleep(S)
def count():
    n = {}
    for t in glob.glob("/proc/[0-9]*/task/*"):
        try:
            if "porcelain-browser" not in open(t.split("/task")[0] + "/cmdline").read(): continue
            n[t] = (open(t + "/comm").read().strip(), sum(int(l.split()[1]) for l in open(t + "/status") if "ctxt" in l), sum(map(int, open(t + "/stat").read().rsplit(")", 1)[1].split()[11:13])))
        except OSError: pass
    return n
a = count(); T0 = time.time()
for i in range(int(os.environ.get("N") or 6)):
    time.sleep(8); c = count(); d = sorted(((c[t][1] - a.get(t, (0, 0, 0))[1]) / 8, c[t][0]) for t in c)[::-1]
    print(round(time.time() - T0) + S, "s: switches a second", round(sum(x[0] for x in d), 1), "CPU ms/s", round(sum(c[t][2] - a.get(t, (0, 0, 0))[2] for t in c) * 10 / 8, 1), [(round(n), w) for n, w in d[:4]], flush=True); a = c
b.terminate()
