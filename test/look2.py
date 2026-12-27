from drive import *
m = "dark" if "dark" in sys.argv else "light"
desktop(dark=m == "dark"); b = Browser(prefs={"porcelain.asked": True}.items()); time.sleep(2)
b.js("await open('http://127.0.0.1:8000/')")
print(b.js("P.menu();await wait(500);const l=[...P.lifted.values()];return [l.length,l[0].p.state,JSON.stringify(l[0].shadow.querySelector('.menu').getBoundingClientRect())]"))
print(b.js("const r=[...[...P.lifted.keys()][0].querySelectorAll('.row')].find(r=>/Zoom/.test(r.textContent));r.click();await wait(500);const l=[...P.lifted.values()];return [l.length,l.map(x=>x.p.state).join()]")); b.shot(f"{m}-sub")
print(b.js("const l=[...P.lifted.values()];l.at(-1).p.hidePopup();await wait(400);return [P.lifted.size,!!P.Kit.open]"))
print(b.js("await shut();const r=P.parts.more.getBoundingClientRect();P.parts.more.dispatchEvent(new W.PointerEvent('pointerenter',{bubbles:false}));await wait(1500);return [P.lifted.size,text()]")); b.shot(f"{m}-tip")
b.js("P.parts.more.dispatchEvent(new W.PointerEvent('pointerleave'));await wait(300);W.gURLBar.focus();W.gURLBar.value='nordic';W.gURLBar.startQuery({searchString:'nordic'});await wait(1200)"); b.shot(f"{m}-suggest")
print('find', b.js("W.gURLBar.view.close();W.gURLBar.blur();await W.gLazyFindCommand('onFindCommand');await wait(300);const f=W.gFindBar;f._findField.value='the';f._find();await wait(900);return [f._foundMatches?.textContent||f._foundMatches?.value,f._highlightAll,...[f._findField,f.getElement('find-previous'),f.getElement('find-next'),f.getElement('find-closebutton'),f].map(e=>{const r=e.getBoundingClientRect();return [r.left,r.right].map(Math.round).join('-')})]")); b.shot(f"{m}-find")
b.problems(); b.quit()
