"""Do Mozilla's own safety lists come, by the browser's own timer? And what about dangerous sites? Needs internet."""
from drive import *
import re
sys.tracebacklimit = 0; desktop()
P = {"porcelain.asked": True, "remote.prefs.recommended": False, "app.update.timerFirstInterval": 5000, "app.update.timerMinimumDelay": 5, "app.update.interval": 5, "services.settings.loglevel": "debug"}
if "waiting" in sys.argv:
    # As after a login: started without a window. Its first start makes the folder for our settings.
    import glob
    os.symlink(APP, "/usr/lib64/porcelain-browser"); sp.run(["cp", "/pb/work/root-" + os.uname().machine + "/usr/bin/porcelain-browser", "/usr/bin/"])
    sp.Popen(["dbus-daemon", "--session", "--address=unix:path=/tmp/run/bus", "--nofork"], stderr=sp.DEVNULL); os.environ["DBUS_SESSION_BUS_ADDRESS"] = "unix:path=/tmp/run/bus"; time.sleep(.3)
    def start(): b.p = sp.Popen(["porcelain-browser", "--silent", "--marionette", "--remote-allow-system-access"], stdout=open("/tmp/b.log", "w"), stderr=sp.STDOUT); b.again()
    b = Browser.__new__(Browser); start(); time.sleep(4); sp.run(["porcelain-browser", "--quit"]); b.p.wait(20)
    d = os.path.dirname(glob.glob("/tmp/h/.config/porcelain/browser/**/prefs.js", recursive=True)[0]); print("first start fetched:", "services.settings.last_update_seconds" in open(d + "/prefs.js").read())
    # The test connection leaves a server that doesn't exist.
    l = [x for x in open(d + "/prefs.js") if "services.settings." not in x]; open(d + "/prefs.js", "w").writelines(l)
    open(d + "/user.js", "w").write("".join(f"user_pref({json.dumps(k)}, {json.dumps(v)});\n" for k, v in P.items()))
    start(); t = time.time(); time.sleep(30); l = open("/tmp/b.log", errors="replace").read(); print("fetched while waiting:", re.findall(r"(\S+/\S+) sync status is success", l)); sp.run(["porcelain-browser", "http://127.0.0.1:8000/"]); time.sleep(3)
    h = b.cmd("WebDriver:GetWindowHandles"); h = h.get("value", h) if isinstance(h, dict) else h; b.cmd("WebDriver:SwitchToWindow", handle=h[-1])
else: b = Browser(prefs=P.items()); t = time.time()
get = lambda n: b.js("return (n => { const t = Services.prefs.getPrefType(n); return t === 32 ? Services.prefs.getCharPref(n) : t === 64 ? Services.prefs.getIntPref(n) : t === 128 ? Services.prefs.getBoolPref(n) : null })(%s)" % json.dumps(n))
for n in ("services.settings.server", "services.settings.poll_interval", "services.settings.last_update_seconds", "extensions.blocklist.enabled", "security.OCSP.enabled", "security.pki.crlite_mode", "security.remote_settings.crlite_filters.enabled", "security.remote_settings.intermediates.enabled", "browser.safebrowsing.malware.enabled", "browser.safebrowsing.phishing.enabled", "browser.safebrowsing.downloads.enabled", "browser.safebrowsing.provider.google4.lastupdatetime", "browser.safebrowsing.provider.google5.lastupdatetime"): print(n, "=", get(n))
print("timer:", b.js("return !!Cc['@mozilla.org/updates/timer-manager;1']"))
while time.time() - t < 45 and not get("services.settings.last_update_seconds"): time.sleep(1)
print("own update after", round(time.time() - t), "s:", get("services.settings.last_update_seconds"))
if "waiting" not in sys.argv: time.sleep(8)
print(json.dumps(b.js("""const { RemoteSettings } = ChromeUtils.importESModule("resource://services-settings/remote-settings.sys.mjs");
const i = await RemoteSettings.inspect(), out = {server: i.serverURL, last: i.lastCheck};
for (const c of i.collections) if (/onecrl|cert-revocations|intermediates|addons-bloom|^gfx/.test(c.collection)) out[c.bucket + "/" + c.collection] = {here: c.localTimestamp, there: c.serverTimestamp, same: c.localTimestamp === c.serverTimestamp};
return out"""), indent=1))
print("windows:", b.js("return [...Services.wm.getEnumerator('navigator:browser')].length"))
for u in ("https://revoked.badssl.com/", "https://www.mozilla.org/robots.txt"):
    print(u, b.js("""return await new Promise(r => { const x = new XMLHttpRequest({mozAnon: true}); x.open("GET", %s); x.onload = () => r("opens " + x.status); x.onerror = () => r("refused: " + x.channel.securityInfo?.errorCodeString); x.send() })""" % json.dumps(u)))
print("google key:", b.js("return ChromeUtils.importESModule('resource://gre/modules/AppConstants.sys.mjs').AppConstants.MOZ_GOOGLE_SAFEBROWSING_API_KEY"))
b.quit()
