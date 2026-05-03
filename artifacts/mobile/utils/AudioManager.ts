/**
 * AudioManager — synthesized BGM using Web Audio API (no MP3 files).
 * On native (Expo Go), delegates to NativeSoundEngine (WAV synthesis + expo-av).
 * Provides playHomeBGM / stopHomeBGM / playBattleBGM / stopBattleBGM.
 */

import { Platform } from "react-native";
import {
  startNativeBGM,
  stopNativeBGM,
  setNativeBGMVolume,
  initNativeAudio,
} from "./NativeSoundEngine";

// ─── Audio context singleton ──────────────────────────────────────────────────

let _ctx: AudioContext | null = null;
let _masterGain: GainNode | null = null;
let _vol = 0.72;

function ac(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AC = (window as any).AudioContext ?? (window as any).webkitAudioContext;
  if (!AC) return null;
  if (!_ctx || _ctx.state === "closed") {
    try {
      const next = new AC();
      _ctx = next;
      const gain = next.createGain();
      gain.gain.value = _vol;
      gain.connect(next.destination);
      _masterGain = gain;
    } catch {
      return null;
    }
  }
  const c = _ctx;
  if (c && c.state === "suspended") c.resume().catch(() => {});
  return _ctx;
}

// Unlock AudioContext on first user gesture (iOS Safari requirement)
if (typeof window !== "undefined" && typeof document !== "undefined") {
  const _unlock = () => {
    const c = ac();
    if (c?.state === "suspended") c.resume().catch(() => {});
  };
  document.addEventListener("touchstart", _unlock, { capture: true, once: true });
  document.addEventListener("mousedown",  _unlock, { capture: true, once: true });
}

function dest(): GainNode | null {
  ac();
  return _masterGain;
}

// ─── Low-level helpers ────────────────────────────────────────────────────────

function oscNote(
  c: AudioContext,
  freq: number,
  type: OscillatorType,
  start: number,
  duration: number,
  peak: number,
  envelope: [number, number][]
) {
  const d = dest(); if (!d) return;
  const g = c.createGain();
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(peak, start + 0.01);
  let t = start + 0.01;
  for (const [dt, val] of envelope) {
    g.gain.linearRampToValueAtTime(val * peak, t + dt);
    t += dt;
  }
  g.connect(d);
  const o = c.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  o.connect(g);
  o.start(start);
  o.stop(start + duration);
}

function noiseHit(c: AudioContext, t: number, peak: number, dur: number, hipass: number) {
  const d = dest(); if (!d) return;
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const filt = c.createBiquadFilter();
  filt.type = "highpass";
  filt.frequency.value = hipass;
  const g = c.createGain();
  g.gain.setValueAtTime(peak, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filt); filt.connect(g); g.connect(d);
  src.start(t); src.stop(t + dur);
}

// ─── HOME BGM — C major, 100 BPM, gentle/peaceful ─────────────────────────────

const HOME_BEAT = 60 / 100 / 2; // 8th note at 100 BPM = 0.30s

const HN: Record<string, number> = {
  C3: 130.8, E3: 164.8, G3: 196.0, A3: 220.0,
  C4: 261.6, D4: 293.7, E4: 329.6, F4: 349.2, G4: 392.0, A4: 440.0, B4: 493.9,
  C5: 523.3, D5: 587.3, E5: 659.3, G5: 784.0,
};

const HOME_BASS: (string | null)[] = [
  "C3","C3","G3","G3","A3","A3","E3","E3",
  "F3",null,"C3","C3","G3","G3","C3","C3",
];
const HOME_MELODY: (string | null)[] = [
  "E5",null,"G5",null,"G5",null,"E5",null,
  "F4",null,"E5",null,"D5",null,"C5",null,
];

function beatHomeBGM(c: AudioContext, beat: number, t: number) {
  const i = beat % 16;
  const bn = HOME_BASS[i];
  const mn = HOME_MELODY[i];

  if (bn) {
    oscNote(c, HN[bn] ?? 130.8, "triangle", t, HOME_BEAT * 1.8, 0.13, [[HOME_BEAT*0.8, 0.10], [HOME_BEAT*1.8, 0]]);
  }
  if (mn) {
    oscNote(c, HN[mn] ?? 523.3, "sine",     t, HOME_BEAT * 1.6, 0.07, [[HOME_BEAT*0.9, 0.04], [HOME_BEAT*1.6, 0]]);
  }

  // Soft kick on every 8th beat (bar start)
  if (i % 8 === 0) {
    const d = dest(); if (!d) return;
    const g = c.createGain();
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    g.connect(d);
    const o = c.createOscillator();
    o.type = "sine"; o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(50, t + 0.08);
    o.connect(g); o.start(t); o.stop(t + 0.10);
  }
  // Soft hi-hat on every beat
  noiseHit(c, t, 0.015, 0.055, 8000);
}

let _homeBGMRunning = false;
let _homeBGMTimer:   ReturnType<typeof setTimeout> | null = null;
let _homeBGMBeat     = 0;
let _homeBGMNext     = 0;

function _homeBGMTick() {
  const c = ac();
  if (!_homeBGMRunning || !c) return;
  while (_homeBGMNext < c.currentTime + 0.22) {
    beatHomeBGM(c, _homeBGMBeat, _homeBGMNext);
    _homeBGMNext += HOME_BEAT;
    _homeBGMBeat++;
  }
  _homeBGMTimer = setTimeout(_homeBGMTick, 28);
}

export async function playHomeBGM() {
  if (Platform.OS !== "web") {
    await initNativeAudio();
    await startNativeBGM();
    return;
  }
  stopBattleBGM();
  if (_homeBGMRunning) return;
  const c = ac(); if (!c) return;
  _homeBGMRunning = true; _homeBGMBeat = 0;
  _homeBGMNext = c.currentTime + 0.12;
  _homeBGMTick();
}

export async function stopHomeBGM() {
  if (Platform.OS !== "web") { stopNativeBGM(); return; }
  _homeBGMRunning = false;
  if (_homeBGMTimer) clearTimeout(_homeBGMTimer);
  _homeBGMTimer = null;
}

// ─── BATTLE BGM — G major/minor mix, 128 BPM, intense ─────────────────────────

const BATTLE_BEAT = 60 / 128 / 2; // 8th note at 128 BPM ≈ 0.234s

const BN: Record<string, number> = {
  G2: 98.0,  A2: 110.0, B2: 123.5, C3: 130.8, D3: 146.8, E3: 164.8,
  G3: 196.0, A3: 220.0, B3: 246.9,
  G4: 392.0, A4: 440.0, B4: 493.9, C5: 523.3, D5: 587.3, E5: 659.3, G5: 784.0, F5: 698.5,
};

const BATTLE_BASS: (string | null)[] = [
  "G2","G2","D3","D3","E3","E3","D3","C3",
  "B2","B2","G2","G2","A2","C3","D3","G2",
];
const BATTLE_MELODY: (string | null)[] = [
  "G4",null,"B4",null,"D5",null,"B4",null,
  "E5",null,"D5",null,"B4",null,"G4",null,
];
const BATTLE_COUNTER: (string | null)[] = [
  null,null,"D5",null,null,null,"E5",null,
  null,"G5",null,null,"F5",null,null,null,
];

function beatBattleBGM(c: AudioContext, beat: number, t: number) {
  const i     = beat % 16;
  const bn    = BATTLE_BASS[i];
  const mn    = BATTLE_MELODY[i];
  const cn    = BATTLE_COUNTER[i];
  const kick  = i % 4 === 0;
  const snare = i % 4 === 2;

  if (bn) oscNote(c, BN[bn], "triangle", t, BATTLE_BEAT * 0.85, 0.20, [[BATTLE_BEAT*0.45, 0.14], [BATTLE_BEAT*0.85, 0]]);
  if (mn) oscNote(c, BN[mn], "sine",     t, BATTLE_BEAT * 1.6,  0.10, [[BATTLE_BEAT*0.9,  0.06], [BATTLE_BEAT*1.6,  0]]);
  if (cn) oscNote(c, BN[cn], "triangle", t, BATTLE_BEAT * 0.9,  0.07, [[BATTLE_BEAT*0.5,  0.04], [BATTLE_BEAT*0.9,  0]]);

  if (kick) {
    const d = dest(); if (!d) return;
    const g = c.createGain();
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    g.connect(d);
    const o = c.createOscillator();
    o.type = "sine"; o.frequency.setValueAtTime(160, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.10);
    o.connect(g); o.start(t); o.stop(t + 0.14);
  }
  if (snare) noiseHit(c, t, 0.10, 0.15, 1300);
  noiseHit(c, t, 0.024, 0.065, 6500); // hi-hat every beat
}

let _battleBGMRunning = false;
let _battleBGMTimer:   ReturnType<typeof setTimeout> | null = null;
let _battleBGMBeat     = 0;
let _battleBGMNext     = 0;

function _battleBGMTick() {
  const c = ac();
  if (!_battleBGMRunning || !c) return;
  while (_battleBGMNext < c.currentTime + 0.22) {
    beatBattleBGM(c, _battleBGMBeat, _battleBGMNext);
    _battleBGMNext += BATTLE_BEAT;
    _battleBGMBeat++;
  }
  _battleBGMTimer = setTimeout(_battleBGMTick, 28);
}

export async function playBattleBGM() {
  if (Platform.OS !== "web") {
    await initNativeAudio();
    await startNativeBGM();
    return;
  }
  stopHomeBGM();
  if (_battleBGMRunning) return;
  const c = ac(); if (!c) return;
  _battleBGMRunning = true; _battleBGMBeat = 0;
  _battleBGMNext = c.currentTime + 0.12;
  _battleBGMTick();
}

export async function stopBattleBGM() {
  if (Platform.OS !== "web") { stopNativeBGM(); return; }
  _battleBGMRunning = false;
  if (_battleBGMTimer) clearTimeout(_battleBGMTimer);
  _battleBGMTimer = null;
}

// ─── Volume control ───────────────────────────────────────────────────────────

export function setBGMVolume(v: number) {
  _vol = Math.max(0, Math.min(1, v));
  if (Platform.OS !== "web") { setNativeBGMVolume(v); return; }
  if (_masterGain) {
    _masterGain.gain.setTargetAtTime(_vol, ac()?.currentTime ?? 0, 0.05);
  }
}

export function getBGMVolume(): number {
  return _vol;
}
