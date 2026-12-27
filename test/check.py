"""What has to work before anybody gets a new version. Ends with an error if something doesn't. check.py [video]"""
from drive import *
sys.tracebacklimit = 0; bad = []
def ok(what, r, wanted=True):
    good = wanted(r) if callable(wanted) else r == wanted; print("ok  " if good else "FAIL", what, "" if good else repr(r)[:300])
    if not good: bad.append(what)
# The package if it's installed (test/package.sh), else what run.sh packed.
if not os.path.exists("/usr/bin/porcelain-browser"): os.symlink(APP, "/usr/lib64/porcelain-browser"); sp.run(["cp", "/pb/work/root-" + os.uname().machine + "/usr/bin/porcelain-browser", "/usr/bin/"])
video = "video" in sys.argv
if video: os.makedirs("/tmp/h/.local/share/porcelain"); sp.run(["cp", "-a", "/pb/work/decoder", "/tmp/h/.local/share/porcelain/video-decoder"])
desktop(); sp.Popen(["dbus-daemon", "--session", "--address=unix:path=/tmp/run/bus", "--nofork"], stderr=sp.DEVNULL); os.environ["DBUS_SESSION_BUS_ADDRESS"] = "unix:path=/tmp/run/bus"; time.sleep(.3)
def windows(): return [w["title"] for w in json.loads(sp.run(["niri", "msg", "-j", "windows"], capture_output=True, text=True).stdout)]
def until(f, s=10):
    t = time.time()
    while not f() and time.time() - t < s: time.sleep(.05)
    return round(time.time() - t, 2)
SITE_ = "http://127.0.0.1:8000/"; NAME = open("/pb/brand/name").read().strip()
b = Browser.__new__(Browser); b.p = sp.Popen(["porcelain-browser", "--silent", "--marionette", "--remote-allow-system-access"], stdout=open("/tmp/b.log", "w"), stderr=sp.STDOUT); b.again()
until(windows, 5); until(lambda: not windows(), 8); time.sleep(.5); ok("waits without a window", windows(), [])
sp.run(["porcelain-browser", SITE_]); s = until(windows); ok("a click opens it (%s s)" % s, s < 5); until(lambda: "Nordic" in str(windows())); ok("with the page and our name", windows(), lambda w: len(w) == 1 and w[0].endswith("— " + NAME) and "Nordic" in w[0])
h = b.cmd("WebDriver:GetWindowHandles"); h = h.get("value", h) if isinstance(h, dict) else h; b.cmd("WebDriver:SwitchToWindow", handle=h[-1]); b.js("Services.prefs.setBoolPref('porcelain.asked',true)")
ok("Firefox's version", b.js("return Services.appinfo.version"), open("/pb/firefox").read().strip())
ok("the menu", b.js("P.menu();await until(()=>/Private window/.test(text()));const t=text();await shut();return t"), lambda t: "Settings" in t and "Passwords" in t)
ok("the page inside", b.inside("return document.querySelector('h1').innerText"), lambda t: "coast" in t)
for p, w in (("settings", "Block ads and trackers"), ("history", "Nordic")): ok("page: " + p, b.js(f"await open(Porcelain.pages['{p}']);return await until(()=>page().body.innerText.includes('{w}'))".replace("Porcelain.", "ChromeUtils.importESModule('chrome://porcelain/content/Porcelain.sys.mjs').Porcelain.")))
ok("page: new tab, with a favorite", b.js("const M=ChromeUtils.importESModule('chrome://porcelain/content/Porcelain.sys.mjs').Porcelain;await M.favorites.add('http://127.0.0.1:8000/','Nordkyst');BrowserCommands.openTab();await wait(500);return await until(()=>/new\\.html$/.test(B.currentURI.spec)&&page().querySelector('.favs')?.innerText.includes('Nordkyst'))"))
ok("a site that isn't there", b.js("await open('http://nordkist.invalid/');return B.selectedBrowser.documentURI.spec.slice(0,29)"), "about:neterror?e=dnsNotFound&")
ok("keeps passwords", b.js("const L=Services.logins,l=Cc['@mozilla.org/login-manager/loginInfo;1'].createInstance(Ci.nsILoginInfo);l.init('https://a.example','https://a.example',null,'emma','secret','','');await L.addLoginAsync(l);return (await L.getAllLogins()).map(x=>x.username+x.password)"), ["emmasecret"])
ok("page: passwords", b.js("await open(ChromeUtils.importESModule('chrome://porcelain/content/Porcelain.sys.mjs').Porcelain.pages.passwords);return await until(()=>page().body.innerText.includes('emma'))"))
# Blocking, with addresses that are on the lists. One that isn't has to get through.
ADS = ["https://securepubads.g.doubleclick.net/tag/js/gpt.js", "https://ad.doubleclick.net/x.js", "https://static.criteo.net/js/ld/ld.js", "https://cdn.taboola.com/libtrc/x/loader.js", "https://www.google-analytics.com/analytics.js", "https://www.wikipedia.org/portal/wikipedia.org/assets/js/index.js"]
# What counts is what leaves the computer: Firefox answers some of them itself, so that pages don't break.
b.js("W.seen={};Services.obs.addObserver(W.ob=(s,t)=>{s.QueryInterface(Ci.nsIHttpChannel);W.seen[s.originalURI.spec]=1},'http-on-before-connect')")
def ads():
    q = "?" + str(time.time()); b.js("await open('" + SITE_ + q + "')"); u = [a + q for a in ADS]
    b.inside("for(const u of %s){fetch(u+'f',{mode:'no-cors'}).catch(()=>0);const s=document.createElement('script');s.src=u+'s';document.head.append(s);new Image().src=u+'i'};return 1" % json.dumps(u)); time.sleep(3)
    seen = b.js("return Object.keys(W.seen)"); return [sum(a + k in seen for k in "fsi") for a in u], b.js("return P.blockedHere()")
ok("blocks ads", ads(), lambda r: r[0] == [0] * 5 + [3] and r[1] >= 5)
b.js("Services.prefs.setBoolPref('porcelain.block',false);await wait(500)"); ok("and doesn't when switched off", ads(), lambda r: min(r[0]) >= 2 and r[1] == 0); b.js("Services.prefs.setBoolPref('porcelain.block',true)")
ok("new lists are made to fit like ours", b.js("const {Blocking:X}=ChromeUtils.importESModule('chrome://porcelain/content/Porcelain.sys.mjs'),r=[];for(const n of X.LISTS)r.push(X.fit(await IOUtils.readUTF8('/pb/beside/lists/'+n+'.txt'))===await IOUtils.readUTF8(PathUtils.join(Services.dirsvc.get('GreD',Ci.nsIFile).path,'lists',n+'.txt')));return r"), [True, True])
sp.run(["porcelain-browser", "--private-window"]); until(lambda: len(windows()) == 2); ok("a private window", len(windows()), 2)
if video:
    b.js("await open('" + SITE_ + "?v')"); b.inside("const v=document.createElement('video');v.muted=true;v.loop=true;v.src='/h264.mp4';document.body.prepend(v);v.play().catch(()=>0);return 1"); time.sleep(3); ok("plays H.264", b.inside("const v=document.querySelector('video');return v.currentTime>1&&v.videoWidth==320"))
errors = [l for l in open("/tmp/b.log", errors="replace") if "JavaScript error" in l and "porcelain" in l]; ok("no errors in our own code", errors, [])
t = time.time(); q = sp.Popen(["porcelain-browser", "--quit"], env={**os.environ, "MAINPID": str(b.p.pid)}); b.p.wait(10); q.wait(5); ok("ends (%s s)" % round(time.time() - t, 1), b.p.wait(10), 0)
print("FAILED: " + ", ".join(bad) if bad else "All good."); sys.exit(bool(bad))
