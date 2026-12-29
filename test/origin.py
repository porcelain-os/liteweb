"""A download knows which site it's from, and nothing more of its address. One from a private window doesn't."""
from drive import *
sys.tracebacklimit = 0; desktop(); b = Browser(prefs={"porcelain.asked": True}.items()); time.sleep(1.5); os.makedirs("/tmp/h/d", exist_ok=True)
def get(name, private=False, url="http://emma:secret@127.0.0.1:8000/index.html?key=1"):
    r = b.js("const {Downloads:D}=ChromeUtils.importESModule('resource://gre/modules/Downloads.sys.mjs');const d=await D.createDownload({source:{url:%s,isPrivate:%s},target:%s});await d.start();return d.succeeded" % (json.dumps(url), json.dumps(private), json.dumps("/tmp/h/d/" + name)))
    try: return r, os.getxattr("/tmp/h/d/" + name, "user.xdg.origin.url").decode()
    except OSError as e: return r, e.strerror
bad = 0
for what, got, wanted in (("a download", get("a.html"), (True, "http://127.0.0.1:8000")), ("a private one", get("b.html", True), (True, "No data available")),
                          ("a page's own file", get("c.txt", url="data:text/plain,x"), (True, "No data available")), ("with letters of all languages", get("Příloha é.html"), (True, "http://127.0.0.1:8000"))):
    good = got == wanted; bad += not good; print("ok  " if good else "FAIL", what, got)
sites = b.js("const {site}=ChromeUtils.importESModule('chrome://porcelain/content/Origin.sys.mjs');return ['https://github.com/maker/app/releases/download/1/a.deb?key=1','https://a.example/key/a.deb','https://github.com.evil.example/maker/app/a.deb','file:///home/emma/a.deb'].map(site)")
good = sites == ["https://github.com/maker/app", "https://a.example", "https://github.com.evil.example", ""]; bad += not good; print("ok  " if good else "FAIL", "which site", sites)
b.problems(); b.quit(); sys.exit(bool(bad))
