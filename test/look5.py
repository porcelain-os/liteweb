from drive import *
m, part = sys.argv[1], sys.argv[2]; sys.tracebacklimit = 0
desktop(dark=m == "dark")
b = Browser(prefs={"porcelain.asked": True, "media.navigator.streams.fake": True, "media.navigator.permission.fake": True, "browser.startup.page": 3 if part == "again" else 1}.items()); time.sleep(1.5)
if part == "use":
    b.js("Services.perms.addFromPrincipal(Services.scriptSecurityManager.createContentPrincipalFromOrigin('http://127.0.0.1:8000'),'camera',1);Services.perms.addFromPrincipal(Services.scriptSecurityManager.createContentPrincipalFromOrigin('http://127.0.0.1:8000'),'microphone',1);await open('http://127.0.0.1:8000/')")
    b.inside("document.querySelector('nav b').click()"); print(b.js("await wait(1500);return [B.contentTitle,JSON.stringify(B.selectedBrowser._sharingState)?.slice(0,120)]")); b.shot(f"{m}-using")
    print(b.js("P.shield();await wait(400);const s=[...P.shown?.host?.querySelectorAll?.('.switch')??[]];return [text(),s.length]")); b.shot(f"{m}-using-panel")
    print("after switching it off:", b.js("find('[aria-label=\"Camera\"]').click();await wait(900);return JSON.stringify(B.selectedBrowser._sharingState?.webRTC?.camera??null)"))
if part == "sleep":
    b.js("await open('http://127.0.0.1:8000/?plain');await open('http://127.0.0.1:8000/form.html?typed');await open('http://127.0.0.1:8000/')")
    b.js("B.selectedTab=B.tabs[2];await wait(300)"); b.cmd("Marionette:SetContext", value="content"); h = b.cmd("WebDriver:GetWindowHandles"); h = h.get("value", h) if isinstance(h, dict) else h
    for x in h:
        b.cmd("WebDriver:SwitchToWindow", handle=x, focus=False)
        if "typed" in str(b.cmd("WebDriver:GetCurrentURL")): break
    e = b.cmd("WebDriver:FindElement", using="css selector", value="#a")["value"]; b.cmd("WebDriver:ElementSendKeys", id=list(e.values())[0], text=" half written"); b.cmd("Marionette:SetContext", value="chrome")
    print(b.js("B.selectedTab=B.tabs[3];await wait(300);Services.prefs.setIntPref('porcelain.sleep.minutes',0);const {Sleep}=ChromeUtils.importESModule('chrome://porcelain/content/Porcelain.sys.mjs');Sleep.look();await wait(1500);const {SessionStore:S}=ChromeUtils.importESModule('resource:///modules/sessionstore/SessionStore.sys.mjs');return B.tabs.map(t=>[t.label,t.linkedPanel?'awake':'asleep',JSON.stringify(JSON.parse(S.getTabState(t)).formdata??null)].join())")); b.shot(f"{m}-asleep")
    print(b.js("B.selectedTab=B.tabs[1];await wait(1500);return [B.selectedTab.label,B.selectedTab.linkedPanel?'awake':'asleep']"))
if part == "again":
    b.js("await open('http://127.0.0.1:8000/');await open('http://127.0.0.1:8000/form.html');await wait(500)")
    print(b.js("const n=B.tabs.length;BrowserCommands.closeTabOrWindow();await wait(400);const m=B.tabs.length;W.SessionWindowUI.undoCloseTab(W);await wait(900);return ['close and bring back',n,m,B.tabs.length,B.contentTitle]"))
    b.quit(); time.sleep(1); b = Browser(prefs={"porcelain.asked": True, "browser.startup.page": 3}.items()); time.sleep(2); print("last tabs:", b.js("return B.tabs.map(t=>t.label)"))
if part == "keys":
    K = """const key=async(k,o={})=>{const t=Cc['@mozilla.org/text-input-processor;1'].createInstance(Ci.nsITextInputProcessor);t.beginInputTransactionForTests(W);const M={ctrlKey:'Control',shiftKey:'Shift',altKey:'Alt'};for(const m in o)t.keydown(new W.KeyboardEvent('',{key:M[m]}));const e=new W.KeyboardEvent('',{key:k,keyCode:k.length===1?k.toUpperCase().charCodeAt(0):{F11:122,Escape:27,Tab:9,Enter:13}[k]});t.keydown(e);t.keyup(e);for(const m in o)t.keyup(new W.KeyboardEvent('',{key:M[m]}));await wait(450)};"""
    b.js("await open('http://127.0.0.1:8000/')")
    for name, k, o, see in (("new tab", "t", "{ctrlKey:1}", "B.tabs.length+' '+B.currentURI.spec.slice(-8)"), ("close tab", "w", "{ctrlKey:1}", "B.tabs.map(t=>t.closing+' '+Math.round(t.getBoundingClientRect().width)).join()"), ("back again", "T", "{ctrlKey:1,shiftKey:1}", "B.tabs.length"), ("tab 2", "2", "{altKey:1}", "B.tabContainer.selectedIndex"), ("address", "l", "{ctrlKey:1}", "W.gURLBar.focused"), ("find", "f", "{ctrlKey:1}", "!B.getCachedFindBar()?.hidden"), ("close find", "Escape", "{}", "B.getCachedFindBar()?.hidden"), ("bigger", "+", "{ctrlKey:1}", "W.ZoomManager.zoom"), ("normal", "0", "{ctrlKey:1}", "W.ZoomManager.zoom"), ("favorite", "d", "{ctrlKey:1}", "!!(await W.Porcelain.favorites.has(B.currentURI.spec))"), ("history", "h", "{ctrlKey:1}", "B.contentTitle"), ("downloads", "j", "{ctrlKey:1}", "text()||B.contentTitle"), ("full screen", "F11", "{}", "W.fullScreen"), ("and out", "F11", "{}", "W.fullScreen")):
        try: print(name, b.js(K + f"await key('{k}',{o});return {see}"))
        except Exception as e: print(name, "FAILED", str(e)[:150])
if part == "print":
    b.js("await open('http://127.0.0.1:8000/')"); print(b.js("W.PrintUtils.startPrintWindow(B.selectedBrowser.browsingContext);await wait(3500);return [...W.document.querySelectorAll('.dialogFrame,.printSettingsBrowser')].map(e=>e.className+' '+e.currentURI?.spec)")); b.shot(f"{m}-print")
if part == "ask":
    b.js("await open('http://127.0.0.1:8000/')"); b.inside("setTimeout(()=>{document.title='said '+confirm('Leave without saving the route?')},50)"); print(b.js("await wait(900);return 1")); b.shot(f"{m}-confirm")
b.problems(); b.quit()
