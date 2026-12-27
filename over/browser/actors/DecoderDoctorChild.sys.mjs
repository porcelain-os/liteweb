/** Notices a video that has no decoder. A video that fails says so itself. A page with a player of its own only asks Firefox
 *  what it could play, and Firefox passes that on. Many pages ask for nothing, so what counts is a video still missing a moment later. */
export class DecoderDoctorChild extends JSWindowActorChild {
  observe() { this.soon(3000); }
  handleEvent(ev) { if (/^(video|source)$/.test(ev.target.localName)) this.soon(1000); }
  soon(ms) {
    if (this.waits || !this.contentWindow) return;
    this.waits = this.contentWindow.setTimeout(() => { this.waits = 0; if (this.missing()) this.sendAsyncMessage("missing"); }, ms);
  }
  missing() {
    const all = [...(this.document?.querySelectorAll("video") ?? [])].filter((v) => { const r = v.getBoundingClientRect(); return r.width >= 160 && r.height >= 90; });
    // Whoever can play this has the decoder, so something else is wrong.
    // Asked once: Firefox passes this question on, too.
    if (!all.length || (this.can ??= !!all[0].canPlayType('video/mp4; codecs="avc1.42E01E"'))) return false;
    // One that waits for its first click has nothing wrong with it yet. One that isn't there or not online neither.
    const broken = (v) => (v.error ? /METADATA|DECODE|SRC_NOT_SUPPORTED/.test(v.error.message) && !/404|40\d|50\d|NETWORK/.test(v.error.message) : v.networkState === 3 || (v.readyState === 0 && !v.currentSrc));
    return all.some(broken) && !all.some((v) => v.readyState >= 2);
  }
}
