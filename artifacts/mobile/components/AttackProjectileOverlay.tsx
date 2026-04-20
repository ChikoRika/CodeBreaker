import React, { useEffect, useRef, useState } from "react";
import { Animated, Dimensions, StyleSheet, View } from "react-native";
import { useGame, Element, ALLY_DEFS } from "@/context/GameContext";

const { width: W, height: H } = Dimensions.get("window");

const BOSS_X = W * 0.50;
const BOSS_Y = H * 0.20;
const ALLY_X = [W * 0.17, W * 0.50, W * 0.83];
const ALLY_Y = H * 0.42;

const EL_COLORS: Record<Element, string> = {
  fire:  "#FF3300",
  water: "#3399FF",
  heal:  "#00DD66",
  light: "#FFEE00",
  wind:  "#10B981",
  dark:  "#9933FF",
};
const BOSS_HIT_COLOR = "#7B00FF";

type BeamData = {
  key:   string;
  x1: number; y1: number;
  x2: number; y2: number;
  color: string;
  weak:  boolean;
  glow:  Animated.Value;
  core:  Animated.Value;
  flash: Animated.Value;
};

// ─── Single projectile beam ───────────────────────────────────────────────────

function Beam({ b }: { b: BeamData }) {
  const { x1, y1, x2, y2, color, weak, glow, core, flash } = b;
  const weakScale = weak ? 0.45 : 1.0;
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
        opacity:     Animated.multiply(glow, weakScale),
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

      {/* Impact ring 1 — innermost, fastest */}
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
        opacity:     Animated.multiply(flash, 0.8),
        transform:   [{ scale: flash.interpolate({ inputRange: [0, 1], outputRange: [0.2, 2.8] }) }],
      }} />

      {/* Impact ring 2 — mid, slightly slower */}
      <Animated.View style={{
        position:    "absolute",
        left:        x2 - 40,
        top:         y2 - 40,
        width:       80,
        height:      80,
        borderRadius: 40,
        borderWidth:  2.5,
        borderColor:  color,
        backgroundColor: "transparent",
        opacity:     Animated.multiply(flash, 0.5),
        transform:   [{ scale: flash.interpolate({ inputRange: [0, 1], outputRange: [0.1, 2.2] }) }],
      }} />

      {/* Impact ring 3 — outermost, slowest */}
      <Animated.View style={{
        position:    "absolute",
        left:        x2 - 55,
        top:         y2 - 55,
        width:       110,
        height:      110,
        borderRadius: 55,
        borderWidth:  2,
        borderColor:  color,
        backgroundColor: "transparent",
        opacity:     Animated.multiply(flash, 0.3),
        transform:   [{ scale: flash.interpolate({ inputRange: [0, 1], outputRange: [0.05, 1.8] }) }],
      }} />
    </View>
  );
}

// ─── Overlay ─────────────────────────────────────────────────────────────────

export default function AttackProjectileOverlay() {
  const { combatHits } = useGame();
  const processedIds   = useRef<Set<string>>(new Set());
  const [beams, setBeams] = useState<BeamData[]>([]);

  useEffect(() => {
    if (!combatHits.length) return;

    const newHits = combatHits.filter((h) => !processedIds.current.has(h.id));
    if (!newHits.length) return;

    newHits.forEach((hit, batchIdx) => {
      processedIds.current.add(hit.id);
      const delay = batchIdx * 50;

      setTimeout(() => {
        const ai = hit.allyIdx ?? 0;
        let x1: number, y1: number, x2: number, y2: number;

        if (hit.targetType === "boss") {
          x1 = ALLY_X[ai]; y1 = ALLY_Y;
          x2 = BOSS_X;     y2 = BOSS_Y;
        } else {
          x1 = BOSS_X; y1 = BOSS_Y;
          x2 = ALLY_X[ai]; y2 = ALLY_Y;
        }

        const baseColor = hit.targetType === "boss"
          ? EL_COLORS[hit.element]
          : BOSS_HIT_COLOR;
        const color = baseColor;
        const weakOpacity = hit.weak ? 0.45 : 1.0;

        const glow  = new Animated.Value(0);
        const core  = new Animated.Value(0);
        const flash = new Animated.Value(0);
        const key   = `${hit.id}_proj_${batchIdx}`;

        setBeams((prev) => [...prev.slice(-6), { key, x1, y1, x2, y2, color, weak: hit.weak ?? false, glow, core, flash }]);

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
      }, delay);
    });

    // Cleanup processed IDs to prevent unbounded growth
    if (processedIds.current.size > 200) {
      const arr = [...processedIds.current];
      arr.slice(0, 100).forEach((id) => processedIds.current.delete(id));
    }
  }, [combatHits]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {beams.map((b) => <Beam key={b.key} b={b} />)}
    </View>
  );
}
