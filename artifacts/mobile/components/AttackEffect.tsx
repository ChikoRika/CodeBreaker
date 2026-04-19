import React, { useEffect, useRef } from "react";
import { Animated, Dimensions, StyleSheet, Text, View } from "react-native";
import { AttackEvent, Element } from "@/context/GameContext";
import { ALLIES } from "@/components/AllyStrip";

const { width: W, height: H } = Dimensions.get("window");

// Element → projectile emoji + color
const ELEMENT_FX: Record<Element, { emoji: string; color: string; trail: string }> = {
  fire:  { emoji: "🔥", color: "#F97316", trail: "#FED7AA" },
  water: { emoji: "💧", color: "#3B82F6", trail: "#BFDBFE" },
  heal:  { emoji: "💚", color: "#22C55E", trail: "#BBF7D0" },
  light: { emoji: "⚡", color: "#EAB308", trail: "#FEF9C3" },
  wind:  { emoji: "🌀", color: "#10B981", trail: "#D1FAE5" },
};

// Ally X positions (roughly equal thirds across screen)
const ALLY_X_POSITIONS = [W * 0.17, W * 0.50, W * 0.83];

// Boss target position (center top ~20% of screen)
const BOSS_X = W * 0.50;
const BOSS_Y = H * 0.18;

// Ally source Y (roughly ally strip position, ~40% from top)
const ALLY_Y = H * 0.42;

function Projectile({ event, index }: { event: AttackEvent; index: number }) {
  const fx = ELEMENT_FX[event.element] ?? ELEMENT_FX.fire;
  const allyIndex = ALLIES.findIndex((a) => a.element === event.element);
  const startX = allyIndex >= 0 ? ALLY_X_POSITIONS[allyIndex] : W * 0.5;

  const x = useRef(new Animated.Value(startX)).current;
  const y = useRef(new Animated.Value(ALLY_Y)).current;
  const scale = useRef(new Animated.Value(0.4)).current;
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(x,       { toValue: BOSS_X, duration: 550, useNativeDriver: true }),
      Animated.timing(y,       { toValue: BOSS_Y, duration: 550, useNativeDriver: true }),
      Animated.sequence([
        Animated.timing(scale,   { toValue: 1.2, duration: 200, useNativeDriver: true }),
        Animated.timing(scale,   { toValue: 0.6, duration: 350, useNativeDriver: true }),
      ]),
      Animated.sequence([
        Animated.delay(400),
        Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]),
    ]).start();
  }, []);

  // Damage number
  const dmgY = useRef(new Animated.Value(0)).current;
  const dmgOp = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.delay(500),
      Animated.parallel([
        Animated.timing(dmgOp, { toValue: 1,   duration: 100, useNativeDriver: true }),
        Animated.timing(dmgY,  { toValue: -28, duration: 600, useNativeDriver: true }),
      ]),
      Animated.timing(dmgOp,   { toValue: 0,   duration: 300, useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <>
      {/* Trail circle */}
      <Animated.View style={[styles.trail, {
        backgroundColor: fx.trail,
        transform: [{ translateX: Animated.add(x, new Animated.Value(-10)) },
                    { translateY: Animated.add(y, new Animated.Value(-10)) }],
        opacity: Animated.multiply(opacity, new Animated.Value(0.6)),
        scale,
      }]} pointerEvents="none" />

      {/* Main projectile */}
      <Animated.View style={[styles.projectile, {
        transform: [
          { translateX: Animated.add(x, new Animated.Value(-14)) },
          { translateY: Animated.add(y, new Animated.Value(-14)) },
          { scale },
        ],
        opacity,
      }]} pointerEvents="none">
        <Text style={styles.projectileEmoji}>{fx.emoji}</Text>
      </Animated.View>

      {/* Damage number at boss position */}
      <Animated.View style={[styles.damageFloat, {
        transform: [
          { translateX: new Animated.Value(BOSS_X - 20) },
          { translateY: Animated.add(new Animated.Value(BOSS_Y), dmgY) },
        ],
        opacity: dmgOp,
      }]} pointerEvents="none">
        <Text style={[styles.damageText, { color: fx.color }]}>
          -{event.damage}
        </Text>
      </Animated.View>
    </>
  );
}

export default function AttackEffect({ events }: { events: AttackEvent[] }) {
  if (events.length === 0) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {events.map((evt, i) => (
        <Projectile key={evt.id} event={evt} index={i} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  trail: {
    position: "absolute",
    width: 20, height: 20,
    borderRadius: 10,
  },
  projectile: {
    position: "absolute",
    width: 28, height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  projectileEmoji: {
    fontSize: 22,
  },
  damageFloat: {
    position: "absolute",
  },
  damageText: {
    fontSize: 20,
    fontWeight: "900",
  },
});
