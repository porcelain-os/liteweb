from drive import *
m = "dark" if "dark" in sys.argv else "light"
desktop(dark=m == "dark"); b = Browser(prefs={"porcelain.asked": True, "media.navigator.streams.fake": True, "signon.userInputRequiredToCapture.enabled": False, "signon.testOnlyUserHasInteractedByPrefValue": True, "geo.provider.network.url": "data:application/json,{\"location\":{\"lat\":60,\"lng\":5},\"accuracy\":9}"}.items()); time.sleep(1.5); part = sys.argv[2]; sys.tracebacklimit = 0
note = "const n=()=>{const p=W.document.getElementById('notification-popup');return [p.state,[...p.querySelectorAll('.popup-notification-description,.checkbox-label,.popup-notification-warning')].map(e=>e.textContent||e.value).join('|').replace(/\\s+/g,' ').slice(0,200)]};"
b.js("await open('http://127.0.0.1:8000/')")
if part == 'camera':
    b.inside("document.querySelector('nav b').click()")
    print(b.js(note + "await until(()=>n()[0]=='open');await wait(500);return n()")); b.shot(f"{m}-camera")
    print(b.js(note + "W.document.querySelector('#notification-popup popupnotification:not([hidden]) .popup-notification-primary-button').click();await until(()=>/camera on/.test(B.contentTitle));await wait(500);return [B.contentTitle,JSON.stringify(B.selectedTab._sharingState||null)]")); b.js("P.shield();await wait(400)"); b.shot(f"{m}-inuse"); print(b.js("const t=text();await shut();return t"))
if part == 'place':
    b.inside("navigator.geolocation.getCurrentPosition(p=>{document.title='at '+p.coords.latitude},e=>{document.title='no '+e.code})")
    print(b.js(note + "await until(()=>n()[0]=='open');await wait(400);return n()")); b.shot(f"{m}-place")
    print(b.js(note + "W.document.querySelector('#notification-popup popupnotification:not([hidden]) .popup-notification-secondary-button').click();await wait(600);return [B.contentTitle,n()[0]]"))
if part == 'save':
    b.js("await open('http://127.0.0.1:8000/form.html')")
    b.inside("u.value='emma';p.value='water-lily-9';u.dispatchEvent(new Event('input',{bubbles:true}));p.dispatchEvent(new Event('input',{bubbles:true}));document.forms[0].requestSubmit()")
    print(b.js(note + "await until(()=>n()[0]=='open');await wait(500);return n()")); b.shot(f"{m}-save")
    print(b.js(note + "W.document.querySelector('#notification-popup popupnotification:not([hidden]) .popup-notification-primary-button').click();await wait(700);const l=await Services.logins.getAllLogins();return l.map(x=>[x.origin,x.username])"))
if part == 'right':
    b.js("await open('http://127.0.0.1:8000/form.html')")
    def right(sel):
        r = b.inside("const r=document.querySelector(%s).getBoundingClientRect();return [r.x+5,r.y+8]" % json.dumps(sel))
        return b.js("""const M=W.document.getElementById('contentAreaContextMenu'),r=B.selectedBrowser.getBoundingClientRect();
          B.selectedBrowser.focus();
          const x=r.x+%f,y=r.y+%f;const o={button:2,buttons:0,clickCount:1};for(const t of ['mousedown','mouseup','contextmenu'])W.synthesizeMouseEvent(t,x,y,{...o,buttons:t=='mousedown'?2:0,inputSource:1},{});await until(()=>M.state=='open',4000);await wait(400);
          return [M.state,[...M.children].filter(e=>!e.hidden).map(e=>e.localName=='menuseparator'?'-':e.label)]""" % (r[0], r[1]))
    for s in ("#l", "#i", "h1"): print(s, right(s)); b.shot(f"{m}-right{s.strip('#')}"); b.js("W.document.getElementById('contentAreaContextMenu').hidePopup();await wait(250)")
b.problems(); b.quit()
