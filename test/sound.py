"""A video with H.264 and AAC: does the tone come out of the computer? Needs work/decoder, or real.sh's."""
from drive import *
import array, math
sys.tracebacklimit = 0; desktop(); os.symlink(APP, "/usr/lib64/porcelain-browser"); os.makedirs("/tmp/h/.local/share/porcelain", exist_ok=True); sp.run(["cp", "-a", os.environ.get("DECODER", "/pb/work/decoder"), "/tmp/h/.local/share/porcelain/video-decoder"])
q = dict(stdout=sp.DEVNULL, stderr=sp.DEVNULL); sp.Popen(["dbus-daemon", "--session", "--address=unix:path=/tmp/run/bus", "--nofork"], **q); os.environ["DBUS_SESSION_BUS_ADDRESS"] = "unix:path=/tmp/run/bus"; time.sleep(.4)
os.makedirs("/tmp/h/.config/pipewire/pipewire.conf.d"); os.mkfifo("/tmp/out")
open("/tmp/h/.config/pipewire/pipewire.conf.d/box.conf", "w").write('context.modules=[{name=libpipewire-module-pipe-tunnel args={tunnel.mode=sink pipe.filename="/tmp/out" audio.format=S16LE audio.rate=48000 audio.channels=1 audio.position=[MONO] stream.props={node.name=box media.class=Audio/Sink}}}]')
tape = bytearray(); f = os.open("/tmp/out", os.O_RDONLY | os.O_NONBLOCK)
def listen():
    while True:
        try: x = os.read(f, 65536); tape.extend(x)
        except BlockingIOError: x = b""
        if not x: time.sleep(.01)
threading.Thread(target=listen, daemon=True).start()
for p in ("pipewire", "wireplumber", "pipewire-pulse"): sp.Popen([p], stdout=sp.DEVNULL, stderr=open("/tmp/%s.log" % p, "w")); time.sleep(.8)
b = Browser.__new__(Browser); b.p = sp.Popen(["/pb/work/root-%s/usr/bin/porcelain-browser" % os.uname().machine, "--marionette", "--remote-allow-system-access", "http://127.0.0.1:8000/"], stdout=open("/tmp/b.log", "w"), stderr=sp.STDOUT); b.again(); time.sleep(2)
h = b.cmd("WebDriver:GetWindowHandles"); h = h.get("value", h) if isinstance(h, dict) else h; b.cmd("WebDriver:SwitchToWindow", handle=h[-1]); b.js("Services.prefs.setBoolPref('porcelain.asked',true);Services.prefs.setIntPref('media.autoplay.default',0)")
def heard(what):
    del tape[:]; time.sleep(2); d = bytes(tape); a = array.array("h", d[:len(d) // 2 * 2]); n = len(a) or 1; loud = math.sqrt(sum(x * x for x in a) / n); up = sum(1 for x, y in zip(a, a[1:]) if x < 0 <= y) / (n / 48000)
    print(what, "| loudness", round(loud), "| pitch", round(up), "Hz")
heard("before"); b.inside("const v=document.createElement('video');v.id='v';v.loop=true;v.src='/tone.m4a';document.body.prepend(v);v.play().catch(e=>window.bad=String(e));return 1"); time.sleep(1.5); heard("playing"); print(b.inside("const v=document.querySelector('#v');return [v.currentTime,v.videoWidth,v.paused,String(v.error&&v.error.message)]")); b.inside("document.querySelector('#v').muted=true;return 1"); time.sleep(.5); heard("muted"); b.quit()
