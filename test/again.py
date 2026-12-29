"""The browser is killed, like by a computer that loses its power: the tabs come back, also the next day. The third time in a row it asks."""
from drive import *
sys.tracebacklimit = 0; desktop(); P_ = {"porcelain.asked": True}.items()
def start(): b = Browser(prefs=P_); time.sleep(2); return b
def tabs(b): return b.js("return B.tabs.map(t=>t.linkedBrowser.currentURI.spec)")
def kill(b, yesterday=False):
    # What it would have written by itself within 15 seconds.
    b.js("const {TabStateFlusher:F}=ChromeUtils.importESModule('resource:///modules/sessionstore/TabStateFlusher.sys.mjs'),{SessionSaver:S}=ChromeUtils.importESModule('resource:///modules/sessionstore/SessionSaver.sys.mjs');await F.flushWindow(W);await S.run()" + (";const f=PathUtils.join(PathUtils.profileDir,'sessionstore-backups','recovery.jsonlz4'),j=JSON.parse(new TextDecoder().decode(await IOUtils.read(f,{decompress:true})));j.session.lastUpdate-=86400000;await IOUtils.writeUTF8(f,JSON.stringify(j),{compress:true})" if yesterday else "")); b.p.kill(); b.p.wait()
b = start(); b.js("await open('http://127.0.0.1:8000/');await open('about:config')"); print("first:", tabs(b)); kill(b, True)
b = start(); print("a day after a loss of power:", tabs(b)); kill(b)
b = start(); print("again:", tabs(b)); kill(b)
b = start(); print("the third time:", tabs(b), b.js("return page().body.innerText")); b.shot("light-restore")
b.js("const c=page().querySelectorAll('input[type=checkbox]');c[c.length-1].click();await wait(200);[...page().querySelectorAll('button')].find(e=>e.textContent=='Open').click();await wait(1500)"); print("opened, without the last:", tabs(b)); b.shot("light-restored")
b.problems(); b.quit()
