// Between an error page and the browser. The page only gets four plain facts and may ask for three things.
export class ErrorChild extends JSWindowActorChild {
  handleEvent(ev) {
    if (ev.type === "DOMDocElementInserted") this.document.documentElement?.setAttribute("data-facts", JSON.stringify(Services.cpmm.sharedData.get("porcelain-facts") || {}));
    else if (ev.type === "PorcelainAsk" && ["back", "search", "wifi"].includes(ev.detail)) this.sendAsyncMessage(ev.detail);
  }
}
