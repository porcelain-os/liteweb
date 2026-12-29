"""The accent from Porcelain's Settings, in every part of the browser, and gone again."""
from drive import *
sys.tracebacklimit = 0; dark = "dark" in sys.argv; desktop(dark); os.makedirs("/tmp/run/porcelain"); F = "/tmp/run/porcelain/colors.json"; m = "dark" if dark else "light"
one = lambda c: {k: c for k in ("text", "accent", "ring", "switch-on", "main-start", "main-end", "secondary-text")}
json.dump({"light": one("rgb(140 30 60 / 1.000)"), "dark": one("rgb(255 160 180 / 1.000)")}, open(F, "w"))
b = Browser(prefs={"porcelain.asked": True}.items()); time.sleep(1.5)
get = lambda: b.js("const g=(e)=>e?e.ownerDocument.defaultView.getComputedStyle(e).getPropertyValue('--color-accent').trim():null;const c=[...W.document.querySelectorAll('[id^=porcelain-]')].map(e=>e.openOrClosedShadowRoot?.querySelector('.porcelain')).find(Boolean);return [g(W.document.documentElement),g(c),g(page()?.documentElement)]")
b.js("await open('about:settings')"); print("window, corner, page:", get()); b.shot(m + "-colors-settings")
b.js("await open('about:config')"); print("config:", get()); b.shot(m + "-colors-config")
b.js("await open('http://127.0.0.1:9/')"); print("an error page:", b.inside("return getComputedStyle(document.documentElement).getPropertyValue('--color-accent')")); b.shot(m + "-colors-error")
b.js("await open('http://127.0.0.1:8000/')"); print("a website knows nothing:", b.inside("const f=document.createElement('iframe');document.body.append(f);return [getComputedStyle(document.documentElement),f.contentWindow.getComputedStyle(f.contentDocument.documentElement)].map(s=>s.getPropertyValue('--color-accent')+s.getPropertyValue('--radius-card'))"))
os.remove(F); b.js("await W.Porcelain.Colors.look();await wait(200)"); b.js("await open('about:settings')"); print("back:", get())
b.problems(); b.quit()
