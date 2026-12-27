"""The video decoder for real: from Flathub, through Files, by clicking. Needs a Files that can (real.sh)."""
from drive import *
sys.tracebacklimit = 0; desktop(); os.symlink(APP, "/usr/lib64/porcelain-browser"); T = time.time()
b = Browser.__new__(Browser); b.p = sp.Popen(["/pb/work/root-%s/usr/bin/porcelain-browser" % os.uname().machine, "--marionette", "--remote-allow-system-access", "http://127.0.0.1:8000/"], stdout=open("/tmp/b.log", "w"), stderr=sp.STDOUT); b.again(); time.sleep(2)
def window(): h = b.cmd("WebDriver:GetWindowHandles"); h = h.get("value", h) if isinstance(h, dict) else h; b.cmd("WebDriver:SwitchToWindow", handle=h[-1])
def play(): b.inside("const v=document.createElement('video');v.id='v';v.muted=true;v.width=480;v.height=270;v.src='/h264.mp4';document.body.prepend(v);v.play().catch(()=>0);return 1")
def press(t): return b.js("const e=await until(()=>[...P.lifted.keys()].flatMap(e=>[...e.querySelectorAll('button')]).find(e=>e.innerText=='%s'));W.setTimeout(()=>e.click(),50);return e!=null" % t)
window(); b.js("Services.prefs.setBoolPref('porcelain.asked',true)"); play(); print("asks:", b.js("return await until(()=>/External/.test(text())&&text())")); print("Download:", press("Download")); last = None
while time.time() - T < 520:
    t = b.js("return text()")
    if t != last: print(round(time.time() - T), "s", t.replace("\n", " ")); last = t
    if "Restart" in t or "Couldn't" in t: break
    time.sleep(.2)
print(sp.run("ls -m /tmp/h/.local/share/porcelain/video-decoder | head -5", shell=True, capture_output=True, text=True).stdout)
if "Restart" in last: press("Restart"); b.gone(); b.again(); time.sleep(3); window(); play(); time.sleep(2.5); print("plays:", b.inside("const v=document.querySelector('#v');return [v.currentTime,v.videoWidth]"), b.js("return B.tabs.map(t=>t.label)"))
b.quit()
