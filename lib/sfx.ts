// Efeitos sonoros gerados na hora com Web Audio (nenhum arquivo de áudio).
// Timbres mais "de verdade" que onda quadrada: sinos (senoides com harmônicos), ruído filtrado (o "chuá" do zoom)
// e notas com ataque e decaimento suaves. Nada toca antes da primeira interação da pessoa.

type Ctx = AudioContext;

let ctx: Ctx | null = null;
let muted = false;
let noiseBuf: AudioBuffer | null = null;

function audio(): Ctx | null {
  if (muted || typeof window === "undefined") return null;
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx ??= new AC();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

type Tone = {
  at?: number; // atraso em segundos
  freq: number;
  to?: number; // desliza até essa frequência
  dur: number;
  type?: OscillatorType;
  vol?: number;
  attack?: number;
  lowpass?: number;
};

function tone(c: Ctx, { at = 0, freq, to, dur, type = "sine", vol = 0.2, attack = 0.005, lowpass }: Tone) {
  const t = c.currentTime + at;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let out: AudioNode = osc;
  if (lowpass) {
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = lowpass;
    osc.connect(f);
    out = f;
  }
  out.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

// Sino: fundamental + parciais inarmônicos que somem mais rápido.
function bell(c: Ctx, note: number, at: number, vol = 0.16, dur = 0.9) {
  const f = midi(note);
  tone(c, { at, freq: f, dur, vol });
  tone(c, { at, freq: f * 2.76, dur: dur * 0.45, vol: vol * 0.35 });
  tone(c, { at, freq: f * 5.4, dur: dur * 0.2, vol: vol * 0.15 });
}

// Ruído passando por um filtro que varre as frequências: vira "vush" de zoom.
function whoosh(c: Ctx, { at = 0, dur = 0.7, from = 300, to = 2400, vol = 0.18, q = 1.2 }) {
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = c.currentTime + at;
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.45);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(t);
  src.stop(t + dur + 0.05);
}

export const sfx = {
  setMuted(m: boolean) {
    muted = m;
  },

  /** Clique de escolher um país na lista. */
  pick() {
    const c = audio();
    if (c) tone(c, { freq: 880, to: 700, dur: 0.06, vol: 0.06, type: "triangle" });
  },

  /** Errou: "bonk" grave que cai e um baque seco. */
  wrong() {
    const c = audio();
    if (!c) return;
    tone(c, { freq: 220, to: 110, dur: 0.28, vol: 0.28, type: "triangle", lowpass: 900 });
    tone(c, { at: 0.11, freq: 165, to: 82, dur: 0.34, vol: 0.24, type: "triangle", lowpass: 700 });
    whoosh(c, { dur: 0.12, from: 500, to: 200, vol: 0.12, q: 0.8 });
  },

  /** Ingrediente novo: uma notinha de pluck. */
  reveal() {
    const c = audio();
    if (!c) return;
    tone(c, { freq: midi(79), dur: 0.22, vol: 0.12, type: "triangle", attack: 0.004 });
    tone(c, { freq: midi(86), dur: 0.12, vol: 0.04 });
  },

  /** Zoom do continente pro hemisfério: um "vush" curto subindo. */
  hemisphere() {
    const c = audio();
    if (!c) return;
    whoosh(c, { dur: 0.75, from: 250, to: 1800, vol: 0.2 });
    bell(c, 76, 0.5, 0.09, 0.6);
  },

  /** Zoom pra região: o "vush" maior e um par de notas de descoberta. */
  region() {
    const c = audio();
    if (!c) return;
    whoosh(c, { dur: 1.0, from: 200, to: 3200, vol: 0.24 });
    bell(c, 72, 0.55, 0.12, 0.7);
    bell(c, 79, 0.75, 0.13, 0.9);
  },

  /** Acertou: arpejo de sinos subindo e um acorde final. */
  win() {
    const c = audio();
    if (!c) return;
    [72, 76, 79, 84].forEach((n, i) => bell(c, n, i * 0.1, 0.15, 0.9));
    [72, 76, 79, 84].forEach((n) => bell(c, n, 0.5, 0.07, 1.4));
    whoosh(c, { at: 0.05, dur: 0.9, from: 400, to: 4000, vol: 0.1, q: 0.7 });
  },

  /** Acabaram as vidas: três notas caindo, bem abafadas. */
  lose() {
    const c = audio();
    if (!c) return;
    [67, 63, 58].forEach((n, i) =>
      tone(c, { at: i * 0.28, freq: midi(n), to: midi(n) * 0.97, dur: 0.6, vol: 0.2, type: "sawtooth", lowpass: 700, attack: 0.02 }),
    );
  },
};
