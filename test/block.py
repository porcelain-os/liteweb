from drive import *
sys.tracebacklimit = 0; desktop(); b = Browser(prefs={"porcelain.asked": True}.items()); t = time.time(); time.sleep(2)
print(b.js("return Services.prefs.getStringPref('privacy.trackingprotection.content.protection.test_list_urls')"))
open("/tmp/ads.html", "w").write("")
ADS = ["https://securepubads.g.doubleclick.net/tag/js/gpt.js", "https://www.google-analytics.com/analytics.js", "https://static.criteo.net/js/ld/ld.js", "https://cdn.taboola.com/libtrc/x/loader.js", "https://connect.facebook.net/en_US/fbevents.js", "https://www.wikipedia.org/portal/wikipedia.org/assets/js/index.js", "http://127.0.0.1:8000/index.html"]
def round_(what):
    b.js("await open('http://127.0.0.1:8000/?'+Math.random())")
    b.inside("window.got={};for(const u of %s)fetch(u,{mode:'no-cors'}).then(()=>{got[u]='in'},()=>{got[u]='stopped'});const s=document.createElement('img');s.src='https://ad.doubleclick.net/x.gif';document.body.append(s)" % json.dumps(ADS)); time.sleep(3)
    r = b.inside("return Object.entries(got).map(([u,r])=>r+' '+new URL(u).host)"); print(what, r); print("   counted:", b.js("return P.blockedHere()"))
round_("on:"); 
print(b.js("const {ContentBlockingAllowList:c}=ChromeUtils.importESModule('resource://gre/modules/ContentBlockingAllowList.sys.mjs');P.shield();await wait(300);find('.switch,input[type=checkbox]').click();await wait(1500);return [c.includes(B.selectedBrowser)]")); round_("off for this site:")
b.js("P.shield();await wait(300);find('.switch,input[type=checkbox]').click();await wait(1500);Services.prefs.setBoolPref('porcelain.block',false);await wait(300)"); round_("off everywhere:")
b.js("Services.prefs.setBoolPref('porcelain.block',true);Services.prefs.setIntPref('porcelain.lists.asked',0);Services.obs.notifyObservers(null,'porcelain-renew');await wait(100)")
print("fresh lists:", b.js("const {Blocking:X}=ChromeUtils.importESModule('chrome://porcelain/content/Porcelain.sys.mjs');await X.renew();return Services.prefs.getStringPref('privacy.trackingprotection.content.protection.test_list_urls')"))
time.sleep(2); round_("with fresh lists:"); b.problems(); b.quit()
