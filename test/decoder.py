from drive import *
m = sys.argv[1]; sys.tracebacklimit = 0; desktop(dark=m == "dark"); D = "/tmp/h/.local/share/porcelain/video-decoder"
os.environ["LD_LIBRARY_PATH"] = D + ":" + APP + "/nothing"; sp.run(["cp", "/pb/test/files.sh", "/usr/bin/porcelain-files"]); open("/tmp/offline", "w").close()
b = Browser(prefs={"porcelain.asked": True, "media.autoplay.default": 0}.items()); time.sleep(1.5)
def play(): b.inside("const v=document.createElement('video');v.muted=true;v.loop=true;v.width=480;v.height=270;v.style.background='#222';v.src='/h264.mp4';document.body.prepend(v);v.play().catch(()=>0);return 1")
def press(t): print("press", t, b.js("const e=[...P.lifted.keys()].flatMap(e=>[...e.querySelectorAll('button')]).find(e=>e.innerText==" + json.dumps(t) + ");e?.click();await wait(700);return !!e"), "->", b.js("return text()"))
b.js("await open('http://127.0.0.1:8000/?asks')"); b.inside("return MediaSource.isTypeSupported('video/mp4; codecs=avc1.42E01E')"); time.sleep(4.5); print("a page that only asks:", b.js("return text()"))
b.inside("const v=document.createElement('video');v.width=480;v.height=270;document.body.prepend(v);return MediaSource.isTypeSupported('video/mp4; codecs=avc1.640028')"); time.sleep(4.5); print("a player that found nothing:", b.js("return text()"))
b.js("Services.prefs; const c=[...P.lifted.keys()].flatMap(e=>[...e.querySelectorAll('button')]).find(e=>e.innerText=='Cancel');c?.click();await wait(400);W.Porcelain?.Decoder.asked.clear();ChromeUtils.importESModule('chrome://porcelain/content/Porcelain.sys.mjs').Decoder.asked.clear();await open('http://127.0.0.1:8000/?video')"); play(); print(b.js("await until(()=>text());return text()")); b.shot(m + "-decoder")
press("Download"); time.sleep(.6); print(b.js("return text()")); b.shot(m + "-decoder-failed"); press("Try again"); time.sleep(.6); b.shot(m + "-decoder-comes"); time.sleep(2); print(b.js("return text()")); b.shot(m + "-decoder-ready")
b.problems()
if m == "light":
    b.js("e=[...P.lifted.keys()].flatMap(e=>[...e.querySelectorAll('button')]).find(e=>e.innerText=='Restart');W.setTimeout(()=>e.click(),300)".replace("e=", "const e=", 1)); b.gone(); b.again(); print("after the restart:", b.js("await wait(1500);return B.tabs.map(t=>t.label)")); b.js("await open('http://127.0.0.1:8000/?video4')"); play(); time.sleep(2.5); print(b.inside("const v=document.querySelector('video');return [v.currentTime,v.videoWidth]"))
b.quit()
