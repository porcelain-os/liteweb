"""What waiting costs the whole computer: memory.py on|off. Everything that runs is counted, also what the browser makes others start."""
from drive import *
sys.tracebacklimit = 0; os.symlink(APP, "/usr/lib64/porcelain-browser"); m = sys.argv[1]
desktop(); sp.Popen(["dbus-daemon", "--session", "--address=unix:path=/tmp/run/bus", "--nofork"], stderr=sp.DEVNULL); os.environ["DBUS_SESSION_BUS_ADDRESS"] = "unix:path=/tmp/run/bus"; time.sleep(3)
def all_():
    r = {}
    for d in glob.glob("/proc/[0-9]*"):
        try: r[d] = (os.path.basename(open(d + "/cmdline").read().split("\0")[0]), sum(int(l.split()[1]) for l in open(d + "/smaps_rollup") if l.startswith("Pss:")) / 1024)
        except (OSError, IndexError): pass
    return r
exe = "/pb/work/root-%s/usr/bin/porcelain-browser" % os.uname().machine
def start(*a): return sp.Popen([exe, "--silent", *a], stdout=sp.DEVNULL, stderr=sp.DEVNULL)
b = start(); time.sleep(12)
f = glob.glob("/tmp/h/.config/porcelain/browser/*.default-esr")[0]; sp.run([exe, "--quit"], env={**os.environ, "MAINPID": str(b.pid)}); b.wait(9)
if m == "off": open(f + "/user.js", "w").write('user_pref("porcelain.ready", false);\n')
a = all_(); b = start(); time.sleep(20); c = all_(); new = sorted(((v[1] - a.get(k, (0, 0))[1], v[0]) for k, v in c.items()), reverse=True)
print("waiting", m, "| more memory in use:", round(sum(v[1] for v in c.values()) - sum(v[1] for v in a.values())), "MiB | still running:", b.poll() is None, "|", [(round(n), w) for n, w in new[:9] if n > 1]); b.terminate()
