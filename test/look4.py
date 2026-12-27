from drive import *
m, part = sys.argv[1], sys.argv[2]; sys.tracebacklimit = 0
desktop(dark=m == "dark"); prefs = {"porcelain.asked": part != "first"}
if part == "errors": prefs |= {"network.dns.disabled": False}
b = Browser(prefs=prefs.items()); time.sleep(1.5)
FAVS = """const F=P&&W.Porcelain.favorites;for(const [t,u] of [['Mail','https://mail.example/'],['Nordkyst','http://127.0.0.1:8000/'],['Maps','https://maps.example/']])await F.add(u,t);"""
if part == "first":
    print(b.js("await wait(500);return text()")); b.shot(f"{m}-ask")
    print(b.js("find('.main').click();await wait(500);" + FAVS + "await wait(600);const {SearchService:s}=ChromeUtils.importESModule('moz-src:///toolkit/components/search/SearchService.sys.mjs');return [Services.prefs.getBoolPref('porcelain.asked'),(await s.getDefault()).name,(await F.all()).map(f=>f.title).join()]")); b.shot(f"{m}-favs")
    print(b.js("await open('http://127.0.0.1:8000/');P.star();await wait(500);return text()")); b.shot(f"{m}-star")
if part == "tabs":
    b.js("for(let i=0;i<4;i++)await open('http://127.0.0.1:8000/?'+i);for(let i=0;i<14;i++)B.addTrustedTab('http://127.0.0.1:8000/form.html?'+i);await wait(2500)"); b.shot(f"{m}-many")
    print(b.js("P.tabs();await wait(500);return text().length")); b.shot(f"{m}-list")
    print(b.js("await shut();const w=W.OpenBrowserWindow({private:true});await until(()=>w.P&&w.gBrowserInit.delayedStartupFinished);await wait(800);return [Services.wm.getMostRecentWindow('navigator:browser')===w,w.gBrowser.currentURI.spec]")); b.shot(f"{m}-private")
if part == "downloads":
    b.js("await open('http://127.0.0.1:8000/')"); b.inside("document.getElementById('get').click()")
    print(b.js("await wait(2500);if(!text())P.downloads();await wait(500);return text()")); b.shot(f"{m}-down")
    print(b.js("find('[aria-label=\"Stop\"],[aria-label=\"Cancel\"]')?.click();await wait(700);return text()"))
if part == "errors":
    for n, u in (("dns", "http://nordkist.invalid/"), ("refused", "http://127.0.0.1:9/")): print(b.js("await open(%s);return [B.selectedBrowser.documentURI.spec.slice(0,60),B.contentTitle]" % json.dumps(u))); print(repr(b.inside("return document.body.innerText"))); b.shot(f"{m}-{n}")
    sp.run("openssl req -x509 -newkey rsa:2048 -nodes -keyout /tmp/k -out /tmp/c -days 1 -subj /CN=printer.example -addext subjectAltName=DNS:printer.example 2>/dev/null", shell=True)
    import ssl; h = http.server.ThreadingHTTPServer(("127.0.0.1", 8443), Site); x = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); x.load_cert_chain("/tmp/c", "/tmp/k"); h.socket = x.wrap_socket(h.socket, server_side=True); threading.Thread(target=h.serve_forever, daemon=True).start()
    print(b.js("await open('https://127.0.0.1:8443/');return B.selectedBrowser.documentURI.spec.slice(0,60)")); print(repr(b.inside("return document.body.innerText"))); b.shot(f"{m}-cert")
    print("open anyway:", b.inside("[...document.querySelectorAll('button')].find(b=>/anyway/.test(b.textContent)).click()"), b.js("await wait(1500);return [B.currentURI.spec,B.contentTitle]"))
    print(b.js("await open('https://www.itisatrap.org/firefox/its-an-attack.html');return B.selectedBrowser.documentURI.spec.slice(0,60)")); print(repr(b.inside("return document.body.innerText"))[:200]); b.shot(f"{m}-danger")
b.problems(); b.quit()
