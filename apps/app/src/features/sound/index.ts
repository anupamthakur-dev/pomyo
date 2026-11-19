export class SessionSound {
  private context?: AudioContext;
  unlock = async () => {
    this.context ??= new AudioContext();
    await this.context.resume();
  };
  mute() {
    this.output?.disconnect();
    this.output = undefined;
  }
  private output?: GainNode;
  play({ muted, volume, cue }: { muted: boolean; volume: number; cue: "bell" | "soft" }) {
    const ctx = this.context;
    if (muted || !volume || ctx?.state !== "running") return;
    this.mute();
    const gain = ctx.createGain();
    this.output = gain;
    const osc = ctx.createOscillator();
    osc.frequency.value = cue === "bell" ? 880 : 523;
    gain.gain.setValueAtTime(volume * 0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
    osc.connect(gain).connect(ctx.destination);
    osc.onended = () => { osc.disconnect(); gain.disconnect(); };
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  }
  close() { this.mute(); void this.context?.close(); }
}
