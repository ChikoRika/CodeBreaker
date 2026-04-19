import { Audio } from "expo-av";

let _homeSound: Audio.Sound | null = null;
let _battleSound: Audio.Sound | null = null;
let _homeActive = false;
let _battleActive = false;
let _vol = 0.75;

async function _initMode() {
  try {
    await Audio.setAudioModeAsync({
      playsInSilentModeIOS: true,
      staysActiveInBackground: true,
    });
  } catch {}
}

export async function playHomeBGM() {
  if (_homeActive) return;
  try {
    await _initMode();
    const { sound } = await Audio.Sound.createAsync(
      require("@/assets/audio/home_bgm.mp3"),
      { shouldPlay: true, isLooping: true, volume: _vol },
    );
    _homeSound = sound;
    _homeActive = true;
  } catch (e) {
    console.warn("[AudioManager] playHomeBGM:", e);
  }
}

export async function stopHomeBGM() {
  if (!_homeActive) return;
  _homeActive = false;
  try {
    await _homeSound?.stopAsync();
    await _homeSound?.unloadAsync();
  } catch {}
  _homeSound = null;
}

export async function playBattleBGM() {
  if (_battleActive) return;
  try {
    await _initMode();
    const { sound } = await Audio.Sound.createAsync(
      require("@/assets/audio/battle_bgm.mp3"),
      { shouldPlay: true, isLooping: true, volume: _vol },
    );
    _battleSound = sound;
    _battleActive = true;
  } catch (e) {
    console.warn("[AudioManager] playBattleBGM:", e);
  }
}

export async function stopBattleBGM() {
  if (!_battleActive) return;
  _battleActive = false;
  try {
    await _battleSound?.stopAsync();
    await _battleSound?.unloadAsync();
  } catch {}
  _battleSound = null;
}

export function setBGMVolume(v: number) {
  _vol = Math.max(0, Math.min(1, v));
  _homeSound?.setVolumeAsync(_vol).catch(() => {});
  _battleSound?.setVolumeAsync(_vol).catch(() => {});
}

export function getBGMVolume(): number {
  return _vol;
}
