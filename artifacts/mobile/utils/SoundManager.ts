// Web Audio API synthesizer — Crash Fever battle SFX + BGM
// Gracefully no-ops when AudioContext is unavailable (native / SSR)

let _ctx: AudioContext | null = null;

function ac(): AudioContext | null {
  try {
    if (typeof window === "undefined") return null;
    const AC = (window as any).AudioContext ?? (window as any).webkitAudioContext;
    if (!AC) return null;
    if (!_ctx || _ctx.state === "closed") _ctx = new AC();
    if (_ctx.state === "suspended") _ctx.resume().catch(() => {});
    return _ctx;
  } catch { return null; }
}

// ─── Primitives ───────────────────────────────────────────────────────────────

function oscNote(
  c: AudioContext, freq: number, type: OscillatorType,
  t: number, dur: number, vol: number,
  ramp?: [number, number][],
) {
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  ramp?.forEach(([dt, v]) => g.gain.linearRampToValueAtTime(v, t + dt));
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  g.connect(c.destination);
  const o = c.createOscillator();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  o.connect(g); o.start(t); o.stop(t + dur + 0.02);
}

function noiseHit(c: AudioContext, t: number, dur: number, vol: number, bandHz = 800) {
  const len = Math.ceil(dur * c.sampleRate);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = bandHz; f.Q.value = 1;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(c.destination);
  src.start(t); src.stop(t + dur);
}

// ─── SFX ─────────────────────────────────────────────────────────────────────

export function playLink() {
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  oscNote(c, 880, "square", t, 0.055, 0.10, [[0.03, 0.07], [0.055, 0]]);
}

export function playClear(chain: number) {
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  [523, 659, 784, 988, 1175].slice(0, Math.min(chain, 5)).forEach((f, i) => {
    const dt = i * 0.06;
    oscNote(c, f, "square", t + dt, 0.10, 0.18, [[0.05, 0.13], [0.10, 0]]);
  });
}

const EL_FREQS: Record<string, number> = { fire: 880, water: 440, heal: 523, light: 1047, wind: 660 };

export function playAllyAttack(element: string) {
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  const base = EL_FREQS[element] ?? 660;
  const g = c.createGain();
  g.gain.setValueAtTime(0.22, t);
  g.gain.linearRampToValueAtTime(0.0001, t + 0.18);
  g.connect(c.destination);
  const o = c.createOscillator();
  o.type = "sawtooth";
  o.frequency.setValueAtTime(base * 1.6, t);
  o.frequency.linearRampToValueAtTime(base, t + 0.12);
  o.connect(g); o.start(t); o.stop(t + 0.20);
  setTimeout(() => {
    const c2 = ac(); if (!c2) return;
    const t2 = c2.currentTime;
    oscNote(c2, base * 0.5, "square", t2, 0.08, 0.28, [[0.03, 0.18], [0.08, 0]]);
  }, 100);
}

export function playBossAttack() {
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  oscNote(c, 55,  "sawtooth", t, 0.50, 0.38, [[0.08, 0.28], [0.50, 0]]);
  oscNote(c, 82,  "square",   t, 0.35, 0.20, [[0.12, 0.14], [0.35, 0]]);
  noiseHit(c, t, 0.30, 0.30, 200);
}

export function playFeverStart() {
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  [523, 659, 784, 1047, 1319].forEach((f, i) => {
    const dt = i * 0.085;
    oscNote(c, f, "square", t + dt, 0.20, 0.26, [[0.09, 0.18], [0.20, 0]]);
  });
}

export function playCombo(count: number) {
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  oscNote(c, Math.min(200 + count * 130, 1600), "square", t, 0.07, 0.17, [[0.035, 0.12], [0.07, 0]]);
}

// ─── BGM ─────────────────────────────────────────────────────────────────────

const BEAT = 0.1875; // 8th note @ 160 BPM

const N: Record<string, number> = {
  C2:65.4, D2:73.4, Eb2:77.8, F2:87.3, G2:98.0, Ab2:103.8,
  C3:130.8, Eb3:155.6, F3:174.6, G3:196.0, Ab3:207.7,
  C4:261.6, Eb4:311.1, F4:349.2, G4:392.0, Ab4:415.3,
  C5:523.3, Eb5:622.3, F5:698.5, G5:784.0, Ab5:830.6,
};

const BASS: (string|null)[] = [
  "C2","C2","G2","Ab2","G2","G2","F2","G2",
  "C2","Eb2","F2","G2","Ab2","G2","Eb2","Eb2",
];
const MELODY: (string|null)[] = [
  "Eb5",null,"G5",null,"Ab5",null,"G5",null,
  "F5",null,"Eb5",null,"C5",null,"Eb5",null,
];

function beatBGM(c: AudioContext, beat: number, t: number) {
  const i   = beat % BASS.length;
  const bn  = BASS[i]; const mn = MELODY[i];
  const kick = i % 4 === 0, snare = i % 4 === 2;

  if (bn) oscNote(c, N[bn], "square",   t, BEAT * 0.8, 0.20, [[BEAT*0.4, 0.13], [BEAT*0.8, 0]]);
  if (mn) oscNote(c, N[mn], "triangle", t, BEAT * 1.5, 0.09, [[BEAT*0.9, 0.06], [BEAT*1.5, 0]]);

  if (kick) {
    const g = c.createGain();
    g.gain.setValueAtTime(0.34, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    g.connect(c.destination);
    const o = c.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(160, t);
    o.frequency.exponentialRampToValueAtTime(50, t + 0.10);
    o.connect(g); o.start(t); o.stop(t + 0.15);
  }
  if (snare) noiseHit(c, t, 0.10, 0.16, 1200);
  noiseHit(c, t, 0.025, 0.06, 6000);
}

let _bgmRunning = false;
let _bgmTimer:   ReturnType<typeof setTimeout> | null = null;
let _bgmBeat     = 0;
let _bgmNext     = 0;

function _bgmTick() {
  const c = ac();
  if (!_bgmRunning || !c) return;
  while (_bgmNext < c.currentTime + 0.18) {
    beatBGM(c, _bgmBeat, _bgmNext);
    _bgmNext += BEAT;
    _bgmBeat++;
  }
  _bgmTimer = setTimeout(_bgmTick, 30);
}

export function startBGM() {
  if (_bgmRunning) return;
  const c = ac(); if (!c) return;
  _bgmRunning = true;
  _bgmBeat    = 0;
  _bgmNext    = c.currentTime + 0.12;
  _bgmTick();
}

export function stopBGM() {
  _bgmRunning = false;
  if (_bgmTimer) clearTimeout(_bgmTimer);
  _bgmTimer = null;
}
