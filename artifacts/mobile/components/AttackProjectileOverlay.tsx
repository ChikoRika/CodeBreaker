import React, { useEffect, useRef, useState } from "react";
import { Animated, Dimensions, StyleSheet, View } from "react-native";
import { useGame, Element, ALLY_DEFS } from "@/context/GameContext";

const { width: W, height: H } = Dimensions.get("window");

const BOSS_X = W * 0.50;
const BOSS_Y = H * 0.20;
const ALLY_X = [W * 0.17, W * 0.50, W * 0.83];
const ALLY_Y = H * 0.42;

const EL_COLORS: Record<Element, string> = {
  fire:  "#FF6622",
  water: "#00BBFF",
  heal:  "#00DD66",
  light: "#FFD700",
  wind:  "#CC44FF",
};

type BeamData = {
  key:   string;
  x1: number; y1: number;
  x2: number; y2: number;
  color: string;
  glow:  Animated.Value;
  core:  Animated.Value;
  flash: Animated.Value;
};

// ─── Single projectile beam ───────────────────────────────────────────────────

function Beam({ b }: { b: BeamData }) {
  const { x1, y1, x2, y2, color, glow, core, flash } = b;
  const dx  = x2 - x1;
  const dy  = y2 - y1;
  const len = Math.sqrt(dx * dx + dy * dy);
  const deg = Math.atan2(dy, dx) * 180 / Math.PI;
  const cx  = (x1 + x2) / 2;
  const cy  = (y1 + y2) / 2;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* Outer energy glow */}
      <Animated.View style={{
        position:    "absolute",
        left:        cx - len / 2,
        top:         cy - 12,
        width:       len,
        height:      24,
        borderRadius: 12,
        backgroundColor: color,
        opacity:     glow,
        transform:   [{ rotate: `${deg}deg` }, { scaleX: core }],
      }} />

      {/* Core beam — bright white */}
      <Animated.View style={{
        position:    "absolute",
        left:        cx - len / 2,
        top:         cy - 2.5,
        width:       len,
        height:      5,
        borderRadius: 3,
        backgroundColor: "#FFFFFF",
        opacity:     core,
        transform:   [{ rotate: `${deg}deg` }, { scaleX: core }],
      }} />

      {/* Trailing color streak */}
      <Animated.View style={{
        position:    "absolute",
        left:        cx - len / 2,
        top:         cy - 6,
        width:       len,
        height:      12,
        borderRadius: 6,
        backgroundColor: color,
        opacity:     Animated.multiply(core, 0.55),
        transform:   [{ rotate: `${deg}deg` }, { scaleX: core }],
      }} />

      {/* Impact burst at destination */}
      <Animated.View style={{
        position:    "absolute",
        left:        x2 - 22,
        top:         y2 - 22,
        width:       44,
        height:      44,
        borderRadius: 22,
        backgroundColor: color,
        opacity:     flash,
        transform:   [{ scale: flash.interpolate({ inputRange: [0, 1], outputRange: [0.3, 2.2] }) }],
      }} />

      {/* Impact ring */}
      <Animated.View style={{
        position:    "absolute",
        left:        x2 - 30,
        top:         y2 - 30,
        width:       60,
        height:      60,
        borderRadius: 30,
        borderWidth:  3,
        borderColor:  color,
        backgroundColor: "transparent",
        opacity:     Animated.multiply(flash, 0.7),
        transform:   [{ scale: flash.interpolate({ inputRange: [0, 1], outputRange: [0.2, 2.8] }) }],
      }} />
    </View>
  );
}

// ─── Overlay ─────────────────────────────────────────────────────────────────

export default function AttackProjectileOverlay() {
  const { combatHits } = useGame();
  const lastHitId      = useRef<string | null>(null);
  const [beams, setBeams] = useState<BeamData[]>([]);

  useEffect(() => {
    if (!combatHits.length) return;
    const hit = combatHits[combatHits.length - 1];
    if (hit.id === lastHitId.current) return;
    lastHitId.current = hit.id;

    const ai = hit.allyIdx ?? 0;
    let x1: number, y1: number, x2: number, y2: number;

    if (hit.targetType === "boss") {
      x1 = ALLY_X[ai]; y1 = ALLY_Y;
      x2 = BOSS_X;     y2 = BOSS_Y;
    } else {
      x1 = BOSS_X; y1 = BOSS_Y;
      x2 = ALLY_X[ai]; y2 = ALLY_Y;
    }

    const color = hit.targetType === "boss"
      ? EL_COLORS[hit.element]
      : "#FF2222";

    const glow  = new Animated.Value(0);
    const core  = new Animated.Value(0);
    const flash = new Animated.Value(0);
    const key   = `${hit.id}_proj`;

    setBeams((prev) => [...prev.slice(-4), { key, x1, y1, x2, y2, color, glow, core, flash }]);

    Animated.parallel([
      Animated.sequence([
        Animated.timing(glow, { toValue: 0.40, duration: 60,  useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0.28, duration: 100, useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0,    duration: 120, useNativeDriver: true }),
      ]),
      Animated.sequence([
        Animated.timing(core, { toValue: 1,    duration: 150, useNativeDriver: true }),
        Animated.timing(core, { toValue: 0,    duration: 100, useNativeDriver: true }),
      ]),
    ]).start();

    setTimeout(() => {
      Animated.sequence([
        Animated.timing(flash, { toValue: 1, duration: 60,  useNativeDriver: true }),
        Animated.timing(flash, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]).start(() => {
        setBeams((prev) => prev.filter((b) => b.key !== key));
      });
    }, 130);
  }, [combatHits]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {beams.map((b) => <Beam key={b.key} b={b} />)}
    </View>
  );
}
