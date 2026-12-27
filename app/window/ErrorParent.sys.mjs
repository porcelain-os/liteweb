const { Subprocess } = ChromeUtils.importESModule("resource://gre/modules/Subprocess.sys.mjs");
export const nm = async (...args) => { try { const p = await Subprocess.call({ command: "/usr/bin/nmcli", arguments: args, stderr: "ignore" }); const s = await p.stdout.readString(); await p.wait(); return s.trim(); } catch { return ""; } };
export class ErrorParent extends JSWindowActorParent {
  async receiveMessage({ name }) {
    const b = this.browsingContext.top.embedderElement, win = b.documentGlobal, u = b.currentURI;
    if (!/^about:(neterror|certerror)/.test(this.manager.documentURI.spec)) return;
    if (name === "back") b.canGoBack ? b.goBack() : win.openTrustedLinkIn(win.Porcelain.NEW, "current");
    else if (name === "search") win.SearchUIUtils ? win.gURLBar.search(u.displayHost.replace(/^www\./, "").replace(/\.[a-z]{2,}$/i, "").replace(/[.-]/g, " ")) : null;
    else if (name === "wifi") { await nm("radio", "wifi", "on"); win.setTimeout(() => b.reload(), 6000); }
  }
}
