// What stands where a page should be. It runs with a website's few rights: the address in it is only ever
// text, and anything beyond going back or trying again is asked of the browser (Error*.sys.mjs).
const q = new URLSearchParams(document.documentURI.slice(document.documentURI.indexOf("?") + 1)), kind = document.documentURI.match(/^about:(\w+)/)[1], code = q.get("e") || "";
const site = (() => { try { const u = new URL(q.get("u")); return u.host || decodeURIComponent(u.pathname); } catch { return ""; } })();
const facts = JSON.parse(document.documentElement.getAttribute("data-facts") || "{}");
const ask = (what) => document.dispatchEvent(new CustomEvent("PorcelainAsk", { detail: what, bubbles: true })), again = () => location.reload();
document.title = site || "No page"; { const d = matchMedia("(prefers-color-scheme: dark)"), f = () => { document.documentElement.dataset.mode = facts.dark || d.matches ? "dark" : "light"; }; f(); d.addEventListener("change", f); }
if (facts.solid) document.documentElement.setAttribute("data-solid", "");

/** about:blocked is XML, where the kit's way of drawing an icon leaves nothing. */
function sign(name, cls) {
  const e = Kit.icon(name, 24, cls);
  if (!e.firstChild) e.append(document.importNode(new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${iconShapes(name)}</svg>`, "image/svg+xml").documentElement, true));
  return e;
}
const show = (icon, title, text, red, ...buttons) => document.querySelector("main").replaceChildren(h("div", { class: "empty" }, h("div", { class: "state" }, sign(icon, red ? "red" : "quiet"), h("div", { class: "large strong", style: "margin-top:6px" }, title), h("div", { class: "quiet", style: "max-width:380px;line-height:1.5;overflow-wrap:anywhere" }, text), h("div", { class: "ends" }, buttons))));
const b = (text, onclick, more) => { const e = Kit.button(text, { onclick, ...more }); if (more?.id) e.id = more.id; return e; };
const day = (n) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(n);
const retry = () => b("Try again", again), back = () => b("Go back", () => ask("back"), { main: true });

function certificate() {
  let i = {}; try { i = document.getFailedCertSecurityInfo(); } catch {}
  const now = Date.now(), text = i.validNotAfter && now > i.validNotAfter ? `Its certificate ran out on ${day(i.validNotAfter)}` : i.validNotBefore && now < i.validNotBefore ? `Its certificate starts on ${day(i.validNotBefore)}. Is this computer's date right?`
    : i.overridableErrorCategory === "domain-mismatch" || i.isDomainMismatch || /BAD_CERT_DOMAIN/.test(i.errorCodeString) ? "Its certificate belongs to another site" : /REVOKED/.test(i.errorCodeString) ? "Its certificate was withdrawn" : "Nobody known vouches for its certificate";
  const may = q.get("s") !== "badStsCert" && code === "nssBadCert" && !/REVOKED/.test(i.errorCodeString || "");
  show("unlock", "Connection not secure", text, false, may && b("Open anyway", () => document.addCertException(true).then(again, console.error)), back());
}
const DANGER = { malwareBlocked: "may have harmful software", deceptiveBlocked: "may be trying to steal passwords", unwantedBlocked: "may have unwanted software", harmfulBlocked: "may have harmful downloads" };
const tell = (what) => RPMSendAsyncMessage(what, { sendReport: false, comments: "", includeURL: false, URL: "", autoSubmit: false, hasReport: false });
if (kind === "tabcrashed") {
  const name = q.get("d") || site, one = (n) => show("alert-circle", "This tab stopped", name, false, b("Close", () => tell("closeTab")), n > 1 && b("Open all again", () => tell("restoreAll")), b("Open again", () => tell("restoreTab"), { main: true }));
  document.title = name || "Tab"; one(1);
  RPMAddMessageListener("UpdateCount", ({ data }) => one(data.count)); document.dispatchEvent(new CustomEvent("AboutTabCrashedLoad", { bubbles: true })); tell("Load");
} else if (kind === "framecrashed") show("alert-circle", "This part of the site stopped", site, false);
else if (kind === "restartrequired") {
  document.title = "Restart"; show("rotate-cw", "The browser was updated", "Your tabs come back after a restart", false, b("Restart", () => Services.startup.quit(Ci.nsIAppStartup.eRestart | Ci.nsIAppStartup.eAttemptQuit), { main: true }));
} else if (kind === "httpsonlyerror") {
  // A click meant for something else must not open it.
  const open = b("Open anyway", () => document.reloadWithHttpsOnlyException(), { disabled: true }); setTimeout(() => { open.disabled = false; }, 1000);
  show("unlock", "Connection not secure", `${site} has no secure connection. Others in the network could read and change what you see`, false, open, b("Go back", () => tell("goBack"), { main: true }));
} else if (kind === "blocked") {
  // Firefox listens for these two names.
  show("alert-triangle", "Dangerous site", `${site} ${DANGER[code] || DANGER.deceptiveBlocked}`, true, q.get("o") === "1" && b("Open anyway", null, { id: "ignore_warning_link" }), b("Go back", null, { id: "goBackButton", main: true }));
  // Google's terms ask for this sentence, its link, and that nobody takes the list for certain.
  document.querySelector(".state").append(h("div", { class: "small quiet", style: "margin-top:12px" }, h("a", { href: "https://developers.google.com/safe-browsing/v4/advisory", target: "_blank", rel: "noopener" }, "Advisory provided by Google"), ", which can be wrong"));
} else if (kind === "certerror") certificate();
else if (code === "netOffline" || facts.offline) {
  facts.wifi === "off" ? show("wifi-off", "No internet", "Wi-Fi is off", false, b("Turn on Wi-Fi", (ev) => { ev.target.closest("button").disabled = true; ask("wifi"); }, { main: true }), retry()) : show("wifi-off", "No internet", site, false, b("Try again", again, { main: true }));
  addEventListener("online", again);
} else if (code === "dnsNotFound") show("compass", "Site not found", site, false, b("Search for it", () => ask("search"), { main: true }), retry());
else if (code === "fileNotFound") show("file", "File not found", site, false, retry());
else if (code === "nssFailure2") show("unlock", "Connection not secure", `${site} can't be reached safely`, false, retry(), back());
else if (["contentEncodingError", "unsafeContentType", "corruptedContentErrorv2", "unknownSocketType"].includes(code)) show("alert-triangle", "Broken page", site, false, retry());
else if (["cspBlocked", "xfoBlocked"].includes(code)) show("shield", "Not allowed here", `${site} can't be shown inside another site`, false);
else if (code === "malformedURI" || code === "unknownProtocolFound") show("compass", "Can't open this address", q.get("u") || "", false);
else if (code === "redirectLoop") show("rotate-cw", "Stuck in a circle", `${site} keeps sending you back and forth`, false, retry());
else show("alert-circle", "Site doesn't answer", site, false, b("Try again", again, { main: true }));
document.dispatchEvent(new CustomEvent("PorcelainShown", { bubbles: true }));
