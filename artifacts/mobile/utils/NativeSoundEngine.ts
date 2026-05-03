// NativeSoundEngine — offline WAV synthesis + expo-av playback for native
// Works on iOS/Android in Expo Go without custom builds.
// Web always uses the existing Web Audio API (SoundManager.ts).

import { Platform } from "react-native";
import { Audio } from "expo-av";
import * as FileSystem from "expo-file-system/legacy";

const SR = 22050; // 22 kHz mono — compact & clear enough for game SFX

// ─── WAV builder ──────────────────────────────────────────────────────────────

function le16(buf: Uint8Array, off: number, v: number) {
  buf[off] = v & 0xff;
  buf[off + 1] = (v >> 8) & 0xff;
}
function le32(buf: Uint8Array, off: number, v: number) {
  le16(buf, off, v & 0xffff);
  le16(buf, off + 2, (v >>> 16) & 0xffff);
}

function float32ToBase64WAV(mix: Float32Array): string {
  const ns = mix.length;
  const raw = new Uint8Array(44 + ns * 2);
  // RIFF
  [82, 73, 70, 70].forEach((b, i) => (raw[i] = b));
  le32(raw, 4, 36 + ns * 2);
  [87, 65, 86, 69].forEach((b, i) => (raw[8 + i] = b));  // WAVE
  [102, 109, 116, 32].forEach((b, i) => (raw[12 + i] = b)); // fmt
  le32(raw, 16, 16);
  le16(raw, 20, 1); // PCM
  le16(raw, 22, 1); // mono
  le32(raw, 24, SR);
  le32(raw, 28, SR * 2);
  le16(raw, 32, 2);
  le16(raw, 34, 16);
  [100, 97, 116, 97].forEach((b, i) => (raw[36 + i] = b)); // data
  le32(raw, 40, ns * 2);
  for (let i = 0; i < ns; i++) {
    const s = Math.max(-1, Math.min(1, mix[i]));
    const v = s < 0 ? Math.round(s * 32768) : Math.round(s * 32767);
    raw[44 + i * 2] = v & 0xff;
    raw[45 + i * 2] = (v >> 8) & 0xff;
  }
  // Convert to base64 in chunks
  let b64 = "";
  const CHUNK = 1024;
  for (let i = 0; i < raw.length; i += CHUNK) {
    b64 += String.fromCharCode(...raw.subarray(i, i + CHUNK));
  }
  return btoa(b64);
}

// ─── Low-level oscillator renderer ────────────────────────────────────────────

type Shape = "sine" | "square" | "triangle" | "noise";

function addOsc(
  mix: Float32Array,
  offsetSec: number,
  freq: number,
  durSec: number,
  vol: number,
  decayRate: number,
  shape: Shape
) {
  const start = Math.round(offsetSec * SR);
  const len   = Math.round(durSec * SR);
  for (let i = 0; i < len; i++) {
    const idx = start + i;
    if (idx >= mix.length) break;
    const t   = i / SR;
    const env = Math.exp(-t * decayRate);
    let wave  = 0;
    switch (shape) {
      case "sine":     wave = Math.sin(2 * Math.PI * freq * t); break;
      case "square":   wave = Math.sin(2 * Math.PI * freq * t) >= 0 ? 1 : -1; break;
      case "triangle": {
        const ph = (freq * t) % 1;
        wave = ph < 0.5 ? 4 * ph - 1 : 3 - 4 * ph;
        break;
      }
      case "noise":    wave = Math.random() * 2 - 1; break;
    }
    mix[idx] = Math.max(-1, Math.min(1, mix[idx] + wave * env * vol));
  }
}

// ─── SFX definitions ──────────────────────────────────────────────────────────

type Layer = { freq: number; shape: Shape; vol: number; decay: number };
type SFXDef = { dur: number; layers: Layer[] };

const SFX_BANK: Record<string, SFXDef> = {
  link:        { dur: 0.08, layers: [{ freq: 1050, shape: "sine",     vol: 0.55, decay: 25 }] },
  break_fire:  { dur: 0.22, layers: [{ freq: 880,  shape: "square",   vol: 0.32, decay: 9  }, { freq: 220,  shape: "noise", vol: 0.08, decay: 15 }] },
  break_water: { dur: 0.22, layers: [{ freq: 523,  shape: "triangle", vol: 0.40, decay: 9  }] },
  break_heal:  { dur: 0.22, layers: [{ freq: 659,  shape: "triangle", vol: 0.40, decay: 9  }] },
  break_light: { dur: 0.22, layers: [{ freq: 1047, shape: "triangle", vol: 0.36, decay: 11 }] },
  break_wind:  { dur: 0.22, layers: [{ freq: 784,  shape: "sine",     vol: 0.40, decay: 9  }] },
  break_dark:  { dur: 0.22, layers: [{ freq: 220,  shape: "square",   vol: 0.30, decay: 7  }] },
  fever:       { dur: 0.55, layers: [
    { freq: 659,  shape: "triangle", vol: 0.22, decay: 5 },
    { freq: 988,  shape: "triangle", vol: 0.20, decay: 5 },
    { freq: 1397, shape: "triangle", vol: 0.18, decay: 5 },
  ]},
  combo:       { dur: 0.10, layers: [{ freq: 880,  shape: "triangle", vol: 0.38, decay: 20 }] },
  boss_attack: { dur: 0.45, layers: [{ freq: 55,   shape: "square",   vol: 0.35, decay: 5  }, { freq: 110,  shape: "noise", vol: 0.18, decay: 9 }] },
  boss_skill:  { dur: 0.60, layers: [{ freq: 45,   shape: "square",   vol: 0.35, decay: 4  }, { freq: 90,   shape: "noise", vol: 0.22, decay: 7 }] },
  ally_fire:   { dur: 0.22, layers: [{ freq: 880,  shape: "square",   vol: 0.32, decay: 11 }] },
  ally_water:  { dur: 0.22, layers: [{ freq: 523,  shape: "sine",     vol: 0.38, decay: 9  }] },
  ally_heal:   { dur: 0.22, layers: [{ freq: 659,  shape: "triangle", vol: 0.38, decay: 9  }] },
  ally_light:  { dur: 0.22, layers: [{ freq: 1047, shape: "sine",     vol: 0.32, decay: 11 }] },
  ally_wind:   { dur: 0.22, layers: [{ freq: 784,  shape: "triangle", vol: 0.32, decay: 9  }] },
  ally_dark:   { dur: 0.22, layers: [{ freq: 220,  shape: "square",   vol: 0.28, decay: 6  }] },
  tile_step:   { dur: 0.10, layers: [{ freq: 440,  shape: "sine",     vol: 0.38, decay: 18 }] },
  dice_roll:   { dur: 0.35, layers: [{ freq: 1200, shape: "noise",    vol: 0.22, decay: 12 }] },
  clear:       { dur: 0.40, layers: [
    { freq: 659,  shape: "triangle", vol: 0.25, decay: 6 },
    { freq: 988,  shape: "triangle", vol: 0.22, decay: 6 },
  ]},
};

function renderSFX(key: string): string {
  const def = SFX_BANK[key];
  if (!def) return "";
  const mix = new Float32Array(Math.ceil(def.dur * SR));
  def.layers.forEach(l => addOsc(mix, 0, l.freq, def.dur, l.vol, l.decay, l.shape));
  return float32ToBase64WAV(mix);
}

// ─── BGM — G major 120 BPM, 16-beat loop (4 seconds) ─────────────────────────

const BEAT = 0.25;
const N: Record<string, number> = {
  G2: 98,  A2: 110, B2: 124, C3: 131, D3: 147, E3: 165,
  G4: 392, B4: 494, D5: 587, E5: 659, G5: 784,
};
const BASS:   (string | null)[] = ["G2","G2","D3","D3","E3","E3","D3","C3","B2","B2","G2","G2","A2","C3","D3","G2"];
const MELODY: (string | null)[] = ["G4",null,"B4",null,"D5",null,"B4",null,"E5",null,"D5",null,"B4",null,"G4",null];

function renderBGM(): string {
  const totalSec = BEAT * 16;
  const mix = new Float32Array(Math.ceil(totalSec * SR));
  for (let i = 0; i < 16; i++) {
    const t = i * BEAT;
    const bn = BASS[i];
    const mn = MELODY[i];
    if (bn) addOsc(mix, t, N[bn], BEAT * 0.85, 0.18, 9,  "triangle");
    if (mn) addOsc(mix, t, N[mn], BEAT * 1.6,  0.09, 4,  "sine");
    if (i % 4 === 0)  addOsc(mix, t, 155,  0.11, 0.30, 22, "sine");   // kick
    if (i % 4 === 2)  addOsc(mix, t, 1400, 0.09, 0.14, 22, "noise");  // snare
    addOsc(mix, t, 7000, 0.022, 0.07, 55, "noise");                    // hihat
  }
  return float32ToBase64WAV(mix);
}

// ─── File cache ───────────────────────────────────────────────────────────────

const _uriCache: Record<string, string> = {};

async function getOrCreateWAV(key: string, renderFn: () => string): Promise<string> {
  if (_uriCache[key]) return _uriCache[key];
  const uri = `${FileSystem.cacheDirectory}gb_${key}.wav`;
  const info = await FileSystem.getInfoAsync(uri);
  if (!info.exists) {
    const b64 = renderFn();
    if (!b64) throw new Error(`Failed to render ${key}`);
    await FileSystem.writeAsStringAsync(uri, b64, {
      encoding: FileSystem.EncodingType.Base64,
    });
  }
  _uriCache[key] = uri;
  return uri;
}

// ─── Audio mode init ──────────────────────────────────────────────────────────

let _inited = false;

export async function initNativeAudio(): Promise<void> {
  if (_inited || Platform.OS === "web") return;
  _inited = true;
  await Audio.setAudioModeAsync({
    allowsRecordingIOS: false,
    staysActiveInBackground: false,
    playsInSilentModeIOS: true,
    shouldDuckAndroid: true,
    playThroughEarpieceAndroid: false,
  });
}

// ─── Master volume ────────────────────────────────────────────────────────────

let _masterVol = 0.75;
export function setNativeMasterVolume(v: number) {
  _masterVol = Math.max(0, Math.min(1, v));
}

// ─── SFX playback ────────────────────────────────────────────────────────────

const _pool: Audio.Sound[] = [];

export async function playNativeSFX(key: string): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    await initNativeAudio();
    const uri = await getOrCreateWAV(`sfx_${key}`, () => renderSFX(key));
    const { sound } = await Audio.Sound.createAsync(
      { uri },
      { shouldPlay: true, volume: _masterVol }
    );
    _pool.push(sound);
    sound.setOnPlaybackStatusUpdate(s => {
      if (s.isLoaded && s.didJustFinish) {
        sound.unloadAsync().catch(() => {});
        const i = _pool.indexOf(sound);
        if (i >= 0) _pool.splice(i, 1);
      }
    });
  } catch {
    // Fail silently — game must not crash on audio failure
  }
}

// ─── BGM ─────────────────────────────────────────────────────────────────────

let _bgmSound: Audio.Sound | null = null;
let _bgmActive = false;

export async function startNativeBGM(): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    await stopNativeBGM();
    await initNativeAudio();
    const uri = await getOrCreateWAV("bgm_loop", renderBGM);
    const { sound } = await Audio.Sound.createAsync(
      { uri },
      { shouldPlay: true, isLooping: true, volume: _masterVol * 0.55 }
    );
    _bgmSound = sound;
    _bgmActive = true;
  } catch {
    // Fail silently
  }
}

export async function stopNativeBGM(): Promise<void> {
  _bgmActive = false;
  if (_bgmSound) {
    await _bgmSound.stopAsync().catch(() => {});
    await _bgmSound.unloadAsync().catch(() => {});
    _bgmSound = null;
  }
}

export async function setNativeBGMVolume(v: number): Promise<void> {
  if (_bgmSound) {
    await _bgmSound.setVolumeAsync(Math.max(0, Math.min(1, v * 0.55))).catch(() => {});
  }
}

export function isNativePlatform(): boolean {
  return Platform.OS !== "web";
}
