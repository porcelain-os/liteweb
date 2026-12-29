"""Every page the browser has itself: a picture of each. `pages.py [dark] names...`, or `pages.py list` to only name them."""
from drive import *
sys.tracebacklimit = 0; dark = "dark" in sys.argv; desktop(dark); b = Browser(prefs={"porcelain.asked": True}.items()); time.sleep(1.5); m = "dark" if dark else "light"
if "list" in sys.argv: print(b.js("return Object.keys(Cc).map(k=>/^@mozilla.org\\/network\\/protocol\\/about;1\\?what=(.*)$/.exec(k)?.[1]).filter(Boolean).sort()"))
for n in [a for a in sys.argv[1:] if a not in ("dark", "list")]:
    r = b.js(f"const t=await open('about:{n}');await wait(500);const d=B.selectedBrowser,o=B.tabs[0];if(B.tabs.length>2)B.removeTab(B.tabs[1]);return [d.currentURI.spec,d.documentURI?.spec?.slice(0,60),d.contentDocument?.body?.innerText?.slice(0,200)]"); print(n, r); b.shot(f"{m}-page-" + n.split("?")[0])
b.problems(); b.quit()
