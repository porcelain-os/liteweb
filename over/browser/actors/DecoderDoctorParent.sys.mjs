export class DecoderDoctorParent extends JSWindowActorParent {
  receiveMessage() {
    const b = this.browsingContext.top.embedderElement, w = b?.documentGlobal;
    if (b && w?.P?.decoder && w.gBrowser.selectedBrowser === b) w.P.decoder(b);
  }
}
