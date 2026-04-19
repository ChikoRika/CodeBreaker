import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { useGame, Element } from "@/context/GameContext";

// ─── Team definition ──────────────────────────────────────────────────────────

export const ALLIES = [
  {
    id:      "fire",
    element: "fire" as Element,
    name:    "불꽃",
    emoji:   "🔥",
    label:   "불",
    borderColor: "#F97316",
    bgTop:   "#FFF7ED",
    bgBot:   "#FED7AA",
    textColor: "#C2410C",
  },
  {
    id:      "water",
    element: "water" as Element,
    name:    "물결",
    emoji:   "💧",
    label:   "물",
    borderColor: "#3B82F6",
    bgTop:   "#EFF6FF",
    bgBot:   "#BFDBFE",
    textColor: "#1D4ED8",
  },
  {
    id:      "light",
    element: "light" as Element,
    name:    "빛살",
    emoji:   "⚡",
    label:   "빛",
    borderColor: "#EAB308",
    bgTop:   "#FEFCE8",
    bgBot:   "#FEF08A",
    textColor: "#A16207",
  },
];

// ─── Portrait card ────────────────────────────────────────────────────────────

function Portrait({
  ally,
  hp,
  maxHp,
  isAttacking,
}: {
  ally: typeof ALLIES[0];
  hp: number;
  maxHp: number;
  isAttacking: boolean;
}) {
  const hpPct    = Math.max(0, Math.min(1, hp / maxHp));
  const hpAnim   = useRef(new Animated.Value(hpPct)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(hpAnim, { toValue: hpPct, duration: 500, useNativeDriver: false }).start();
  }, [hpPct]);

  useEffect(() => {
    if (isAttacking) {
      Animated.sequence([
        Animated.timing(scaleAnim, { toValue: 1.12, duration: 80,  useNativeDriver: true }),
        Animated.timing(scaleAnim, { toValue: 1,    duration: 250, useNativeDriver: true }),
        Animated.timing(glowAnim,  { toValue: 1,    duration: 60,  useNativeDriver: false }),
        Animated.timing(glowAnim,  { toValue: 0,    duration: 400, useNativeDriver: false }),
      ]).start();
    }
  }, [isAttacking]);

  const isDead = hp <= 0;
  const hpColor = hpPct > 0.5 ? "#22C55E" : hpPct > 0.25 ? "#F59E0B" : "#EF4444";

  return (
    <Animated.View style={[styles.portraitWrap, { transform: [{ scale: scaleAnim }] }]}>
      {/* Decorative border frame */}
      <Animated.View style={[styles.portraitFrame, {
        borderColor: ally.borderColor,
        backgroundColor: glowAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [ally.bgTop, ally.bgBot],
        }),
        opacity: isDead ? 0.4 : 1,
      }]}>
        {/* Corner accent brackets */}
        <View style={[styles.cornerTL, { borderTopColor: ally.borderColor, borderLeftColor: ally.borderColor }]} />
        <View style={[styles.cornerTR, { borderTopColor: ally.borderColor, borderRightColor: ally.borderColor }]} />
        <View style={[styles.cornerBL, { borderBottomColor: ally.borderColor, borderLeftColor: ally.borderColor }]} />
        <View style={[styles.cornerBR, { borderBottomColor: ally.borderColor, borderRightColor: ally.borderColor }]} />

        {/* Portrait content */}
        <Text style={styles.portraitEmoji}>{ally.emoji}</Text>
        <Text style={[styles.portraitLabel, { color: ally.textColor }]}>{ally.label}</Text>
      </Animated.View>

      {/* Name */}
      <Text style={[styles.allyName, { color: ally.textColor }]}>{ally.name}</Text>

      {/* HP bar */}
      <View style={styles.allyHpBg}>
        <Animated.View style={[styles.allyHpFill, {
          backgroundColor: hpColor,
          width: hpAnim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
        }]} />
      </View>

      {isDead && (
        <View style={styles.deadX}>
          <Text style={styles.deadXText}>✕</Text>
        </View>
      )}
    </Animated.View>
  );
}

// ─── AllyStrip ────────────────────────────────────────────────────────────────

export default function AllyStrip({ attackingElement }: {
  attackingElement?: Element | null;
}) {
  const { hero } = useGame();

  return (
    <View style={styles.strip}>
      {ALLIES.map((ally) => {
        const hp    = hero.hp;
        const maxHp = hero.maxHp;
        const isAtk = attackingElement === ally.element;
        return (
          <Portrait
            key={ally.id}
            ally={ally}
            hp={hp}
            maxHp={maxHp}
            isAttacking={isAtk}
          />
        );
      })}
    </View>
  );
}

const PORTRAIT_W  = 72;
const PORTRAIT_H  = 80;
const CORNER_SIZE = 8;

const styles = StyleSheet.create({
  strip: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#E4E6F0",
  },
  portraitWrap: {
    alignItems: "center",
    gap: 3,
  },
  portraitFrame: {
    width: PORTRAIT_W,
    height: PORTRAIT_H,
    borderWidth: 2.5,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    overflow: "hidden",
  },
  portraitEmoji: {
    fontSize: 30,
    marginBottom: 2,
  },
  portraitLabel: {
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  cornerTL: {
    position: "absolute",
    top: -1, left: -1,
    width: CORNER_SIZE, height: CORNER_SIZE,
    borderTopWidth: 3, borderLeftWidth: 3,
  },
  cornerTR: {
    position: "absolute",
    top: -1, right: -1,
    width: CORNER_SIZE, height: CORNER_SIZE,
    borderTopWidth: 3, borderRightWidth: 3,
  },
  cornerBL: {
    position: "absolute",
    bottom: -1, left: -1,
    width: CORNER_SIZE, height: CORNER_SIZE,
    borderBottomWidth: 3, borderLeftWidth: 3,
  },
  cornerBR: {
    position: "absolute",
    bottom: -1, right: -1,
    width: CORNER_SIZE, height: CORNER_SIZE,
    borderBottomWidth: 3, borderRightWidth: 3,
  },
  allyName: {
    fontSize: 10,
    fontWeight: "700",
  },
  allyHpBg: {
    width: PORTRAIT_W,
    height: 5,
    backgroundColor: "#E0E0E0",
    borderRadius: 3,
    overflow: "hidden",
  },
  allyHpFill: {
    height: "100%",
    borderRadius: 3,
  },
  deadX: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.6)",
  },
  deadXText: {
    color: "#EF4444",
    fontWeight: "900",
    fontSize: 24,
  },
});
