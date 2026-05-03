// Web Audio API synthesizer — Crash Fever battle SFX + BGM (G-major, 120 BPM)
// On native (Expo Go), delegates to NativeSoundEngine (WAV synthesis + expo-av).
// On web, uses Web Audio API.

import { Platform } from "react-native";
import {
  playNativeSFX,
  startNativeBGM,
  stopNativeBGM,
  setNativeMasterVolume,
  initNativeAudio,
} from "./NativeSoundEngine";

// Kick off native audio init early (no-op on web)
if (Platform.OS !== "web") initNativeAudio().catch(() => {});

let _ctx: AudioContext | null = null;
let _masterGain: GainNode | null = null;
let _masterVolume = 0.75;

function ac(): AudioContext | null {
  try {
    if (typeof window === "undefined") return null;
    const AC = (window as any).AudioContext ?? (window as any).webkitAudioContext;
    if (!AC) return null;
    if (!_ctx || _ctx.state === "closed") {
      const next = new AC();
      _ctx = next;
      const gain = next.createGain();
      gain.gain.value = _masterVolume;
      gain.connect(next.destination);
      _masterGain = gain;
    }
    const c = _ctx;
    if (c && c.state === "suspended") c.resume().catch(() => {});
    return _ctx;
  } catch { return null; }
}

// Mobile browsers (iOS Safari) require a user gesture to unlock AudioContext.
// We attach a one-time touchstart/click listener that resumes the context.
if (typeof window !== "undefined" && typeof document !== "undefined") {
  const unlock = () => {
    const c = ac();
    if (c && c.state === "suspended") c.resume().catch(() => {});
    document.removeEventListener("touchstart", unlock, true);
    document.removeEventListener("mousedown",  unlock, true);
  };
  document.addEventListener("touchstart", unlock, { capture: true, once: true });
  document.addEventListener("mousedown",  unlock, { capture: true, once: true });
}

function dest(): AudioNode | null {
  ac();
  return _masterGain ?? null;
}

export function setMasterVolume(v: number) {
  _masterVolume = Math.max(0, Math.min(1, v));
  if (_masterGain) _masterGain.gain.value = _masterVolume;
  if (Platform.OS !== "web") setNativeMasterVolume(v);
}

export function getMasterVolume(): number { return _masterVolume; }

// ─── Primitives ───────────────────────────────────────────────────────────────

function oscNote(
  c: AudioContext, freq: number, type: OscillatorType,
  t: number, dur: number, vol: number,
  ramp?: [number, number][],
) {
  const d = dest(); if (!d) return;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  ramp?.forEach(([dt, v]) => g.gain.linearRampToValueAtTime(v, t + dt));
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  g.connect(d);
  const o = c.createOscillator();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  o.connect(g); o.start(t); o.stop(t + dur + 0.02);
}

function noiseHit(c: AudioContext, t: number, dur: number, vol: number, bandHz = 800) {
  const d = dest(); if (!d) return;
  const len = Math.ceil(dur * c.sampleRate);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = bandHz; f.Q.value = 1.2;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(d);
  src.start(t); src.stop(t + dur);
}

// ─── SFX ─────────────────────────────────────────────────────────────────────

export function playLink() {
  if (Platform.OS !== "web") { playNativeSFX("link"); return; }
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  oscNote(c, 1050, "sine", t, 0.055, 0.12, [[0.03, 0.08], [0.055, 0]]);
}

export function playClear(chain: number) {
  if (Platform.OS !== "web") { playNativeSFX("clear"); return; }
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  [659, 784, 988, 1175, 1397].slice(0, Math.min(chain, 5)).forEach((f, i) => {
    const dt = i * 0.065;
    oscNote(c, f, "triangle", t + dt, 0.12, 0.20, [[0.06, 0.15], [0.12, 0]]);
  });
}

const EL_FREQS: Record<string, number> = { fire: 880, water: 523, heal: 659, light: 1047, wind: 784, dark: 220 };

export function playAllyAttack(element: string) {
  if (Platform.OS !== "web") { playNativeSFX(`ally_${element}`); return; }
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  const base = EL_FREQS[element] ?? 784;
  const g = c.createGain(); const d = dest(); if (!d) return;
  g.gain.setValueAtTime(0.22, t); g.gain.linearRampToValueAtTime(0.0001, t + 0.18); g.connect(d);
  const o = c.createOscillator();
  o.type = "sawtooth"; o.frequency.setValueAtTime(base * 1.4, t);
  o.frequency.linearRampToValueAtTime(base, t + 0.10); o.connect(g); o.start(t); o.stop(t + 0.20);
  setTimeout(() => {
    const c2 = ac(); if (!c2) return;
    const t2 = c2.currentTime;
    oscNote(c2, base * 0.6, "triangle", t2, 0.09, 0.26, [[0.04, 0.18], [0.09, 0]]);
  }, 90);
}

export function playBossAttack() {
  if (Platform.OS !== "web") { playNativeSFX("boss_attack"); return; }
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  oscNote(c, 55,  "sawtooth", t, 0.50, 0.35, [[0.08, 0.25], [0.50, 0]]);
  oscNote(c, 82,  "square",   t, 0.35, 0.18, [[0.12, 0.12], [0.35, 0]]);
  noiseHit(c, t, 0.30, 0.28, 200);
}

export function playFeverStart() {
  if (Platform.OS !== "web") { playNativeSFX("fever"); return; }
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  [659, 784, 988, 1175, 1397].forEach((f, i) => {
    const dt = i * 0.08;
    oscNote(c, f, "triangle", t + dt, 0.22, 0.28, [[0.10, 0.20], [0.22, 0]]);
  });
}

export function playCombo(count: number) {
  if (Platform.OS !== "web") { playNativeSFX("combo"); return; }
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  oscNote(c, Math.min(300 + count * 140, 1600), "triangle", t, 0.08, 0.18, [[0.04, 0.13], [0.08, 0]]);
}

export function playTileStep() {
  if (Platform.OS !== "web") { playNativeSFX("tile_step"); return; }
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  oscNote(c, 440, "sine", t, 0.08, 0.15, [[0.04, 0.10], [0.08, 0]]);
}

export function playDiceRoll() {
  if (Platform.OS !== "web") { playNativeSFX("dice_roll"); return; }
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  [1, 2, 3, 4].forEach((_, i) => noiseHit(c, t + i * 0.07, 0.05, 0.14, 1500));
}

export function playGaugeSound() {
  if (Platform.OS !== "web") { playNativeSFX("gauge_up"); return; }
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  oscNote(c, 1046, "sine", t, 0.07, 0.12, [[0.02, 0.07], [0.09, 0]]);
}

export function playMatchHit() {
  if (Platform.OS !== "web") { playNativeSFX("match_hit"); return; }
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  noiseHit(c, t, 0.28, 0.38, 280);
  oscNote(c, 160, "sawtooth", t, 0.22, 0.32, [[0.04, 0.18], [0.14, 0.09], [0.30, 0]]);
  oscNote(c, 320, "square", t + 0.06, 0.12, 0.18, [[0.04, 0.10], [0.15, 0]]);
}

export function playWeakHit() {
  if (Platform.OS !== "web") { playNativeSFX("weak_hit"); return; }
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  oscNote(c, 520, "triangle", t, 0.05, 0.09, [[0.02, 0.05], [0.07, 0]]);
}

// ─── BGM — G major, 120 BPM, bright cheerful battle ──────────────────────────

const BEAT = 0.25; // 8th note @ 120 BPM

const N: Record<string, number> = {
  G2: 98.0,  A2: 110.0, B2: 123.5, C3: 130.8, D3: 146.8, E3: 164.8,
  G4: 392.0, A4: 440.0, B4: 493.9, C5: 523.3, D5: 587.3, E5: 659.3, G5: 784.0,
};

// 16-beat loop (8th notes at 120 BPM)
const BASS: (string|null)[] = [
  "G2","G2","D3","D3","E3","E3","D3","C3",
  "B2","B2","G2","G2","A2","C3","D3","G2",
];
const MELODY: (string|null)[] = [
  "G4",null,"B4",null,"D5",null,"B4",null,
  "E5",null,"D5",null,"B4",null,"G4",null,
];

function beatBGM(c: AudioContext, beat: number, t: number) {
  const i    = beat % 16;
  const bn   = BASS[i]; const mn = MELODY[i];
  const kick = i % 4 === 0, snare = i % 4 === 2, hihat = true;

  if (bn) oscNote(c, N[bn], "triangle", t, BEAT * 0.85, 0.18, [[BEAT*0.45, 0.13], [BEAT*0.85, 0]]);
  if (mn) oscNote(c, N[mn], "sine",     t, BEAT * 1.6,  0.09, [[BEAT*0.9,  0.06], [BEAT*1.6,  0]]);

  if (kick) {
    const d = dest(); if (!d) return;
    const g = c.createGain();
    g.gain.setValueAtTime(0.30, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    g.connect(d);
    const o = c.createOscillator();
    o.type = "sine"; o.frequency.setValueAtTime(155, t);
    o.frequency.exponentialRampToValueAtTime(52, t + 0.09);
    o.connect(g); o.start(t); o.stop(t + 0.13);
  }
  if (snare) noiseHit(c, t, 0.09, 0.14, 1400);
  if (hihat) noiseHit(c, t, 0.022, 0.06, 7000);
}

let _bgmRunning = false;
let _bgmTimer:   ReturnType<typeof setTimeout> | null = null;
let _bgmBeat     = 0;
let _bgmNext     = 0;

function _bgmTick() {
  const c = ac();
  if (!_bgmRunning || !c) return;
  while (_bgmNext < c.currentTime + 0.20) {
    beatBGM(c, _bgmBeat, _bgmNext);
    _bgmNext += BEAT;
    _bgmBeat++;
  }
  _bgmTimer = setTimeout(_bgmTick, 28);
}

export function startBGM() {
  if (Platform.OS !== "web") { startNativeBGM(); return; }
  if (_bgmRunning) return;
  const c = ac(); if (!c) return;
  _bgmRunning = true; _bgmBeat = 0;
  _bgmNext = c.currentTime + 0.10;
  _bgmTick();
}

export function stopBGM() {
  if (Platform.OS !== "web") { stopNativeBGM(); return; }
  _bgmRunning = false;
  if (_bgmTimer) clearTimeout(_bgmTimer);
  _bgmTimer = null;
}
