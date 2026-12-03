// Sons 8-bit gerados na hora com Web Audio (onda quadrada + ruído). Zero arquivo de áudio.

let ctx: AudioContext | null = null;
let muted = false;

function audio(): AudioContext | null {
  if (typeof window === "undefined" || muted) return null;
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(freq: number, at: number, dur: number, vol = 0.05, slideTo?: number) {
  const c = audio();
  if (!c) return;
  const t0 = c.currentTime + at;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = "square";
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  setMuted(value: boolean) {
    muted = value;
  },
  // pista nova: dois "blips" subindo
  reveal() {
    tone(440, 0, 0.06, 0.04);
    tone(660, 0.07, 0.08, 0.04);
  },
  // chute errado: buzina grave descendo
  wrong() {
    tone(180, 0, 0.14, 0.06, 90);
    tone(140, 0.12, 0.2, 0.06, 60);
  },
  // zoom do mapa: "ziiip" curto
  zoom() {
    tone(220, 0, 0.5, 0.025, 880);
  },
  win() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.09, 0.14, 0.045));
  },
  lose() {
    [392, 349, 311, 262].forEach((f, i) => tone(f, i * 0.18, 0.2, 0.05, f * 0.9));
  },
};
