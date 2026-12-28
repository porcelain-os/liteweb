"""The address field goes straight to its place when a tab opens, without a jump on the way."""
from drive import *
desktop(); b = Browser(prefs={"porcelain.asked": True})
FOLLOW = """const seen=[],t0=W.performance.now();let on=true;const f=()=>{if(!on)return;const r=W.gURLBar.getBoundingClientRect(),s=[r.x,r.y,r.width,r.height].map(Math.round).join(' ');
  if(seen.at(-1)?.[1]!==s)seen.push([Math.round(W.performance.now()-t0),s,B.currentURI.spec]);W.requestAnimationFrame(f)};f();await wait(50);
"""
def follow(what, code, places):
    """`places`: how many it may be at, the first one included."""
    seen = b.js(FOLLOW + code + ";await wait(1000);on=false;return seen")
    if isinstance(seen, str): sys.exit(seen)
    print(what, *("  %5d ms  at %s  (%s)" % tuple(l) for l in seen), sep="\n")
    return len(seen) <= places
b.js("await open('http://127.0.0.1:8000/')")
ok = [follow("From a page to a new tab", "W.BrowserCommands.openTab()", 2),
      follow("From there to another one", "W.BrowserCommands.openTab()", 1),
      follow("Back to the page", "B.selectedTab=B.tabs[1]", 2)]
b.problems(); b.quit()
if not all(ok): sys.exit("The address field jumped")
