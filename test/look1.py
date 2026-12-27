from drive import *
m = "dark" if "dark" in sys.argv else "light"
desktop(dark=m == "dark"); b = Browser(prefs={"porcelain.asked": True}.items()); time.sleep(2.5)
b.shot(f"{m}-new")
print(b.js("await open('http://127.0.0.1:8000/');return [W.innerWidth,W.innerHeight,B.tabs.length]")); b.shot(f"{m}-page")
print(b.js("P.menu();await wait(300);return text().length")); b.shot(f"{m}-menu")
print(b.js("click(P.top.shadow.getElementById('catch'));await wait(300);P.shield();await wait(300);return text()")); b.shot(f"{m}-shield")
print(b.js("await shut();P.page('settings');await wait(1500);return [B.currentURI.spec,page().body.innerText.length]")); b.shot(f"{m}-settings")
print(b.js("P.page('history');await wait(900);return page().body.innerText.slice(0,200)")); b.shot(f"{m}-history")
print(b.js("P.page('passwords');await wait(900);return page().body.innerText.slice(0,200)")); b.shot(f"{m}-passwords")
print(b.js("await shut();P.clear();await wait(500);return text()")); b.shot(f"{m}-clear")
print(sp.run("niri msg -j windows | head -c 200", shell=True, capture_output=True, text=True).stdout); b.problems(); b.quit()
