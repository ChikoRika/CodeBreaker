import React, { useEffect, useRef } from "react";
import { Animated, Image, PanResponder, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useGame, Element, ALLY_DEFS } from "@/context/GameContext";

const CHAR_IMAGES = [
  require("../assets/images/akane.jpg"),
  require("../assets/images/miyu.jpg"),
  require("../assets/images/shizuka.jpg"),
] as const;

const PORTRAIT_W  = 76;
const PORTRAIT_H  = 84;
const CORNER_SIZE = 9;

// ─── Neon border — exaggerated, multi-layer glow ──────────────────────────────

function NeonBorder({ color }: { color: string }) {
  const topOp    = useRef(new Animated.Value(0.3)).current;
  const rightOp  = useRef(new Animated.Value(0.3)).current;
  const bottomOp = useRef(new Animated.Value(0.3)).current;
  const leftOp   = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const DUR   = 150;
    const PAUSE = 500;
    const makePulse = (v: Animated.Value, delay: number) =>
      Animated.loop(Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 1,   duration: DUR,   useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.3, duration: DUR,   useNativeDriver: true }),
        Animated.delay(PAUSE),
      ]));
    const anims = [
      makePulse(topOp,    0),
      makePulse(rightOp,  200),
      makePulse(bottomOp, 400),
      makePulse(leftOp,   600),
    ];
    anims.forEach((a) => a.start());
    return () => anims.forEach((a) => a.stop());
  }, []);

  return (
    <>
      {/* Primary bright strips (inner) */}
      <Animated.View style={[styles.neonSide, styles.neonTop,    { backgroundColor: color, opacity: topOp,    width: "100%", height: 6 }]} />
      <Animated.View style={[styles.neonSide, styles.neonRight,  { backgroundColor: color, opacity: rightOp,  height: "100%", width: 6 }]} />
      <Animated.View style={[styles.neonSide, styles.neonBottom, { backgroundColor: color, opacity: bottomOp, width: "100%", height: 6 }]} />
      <Animated.View style={[styles.neonSide, styles.neonLeft,   { backgroundColor: color, opacity: leftOp,   height: "100%", width: 6 }]} />
      {/* Secondary wider glow (softer) */}
      <Animated.View style={[styles.neonSide, styles.neonTop,    { backgroundColor: color, opacity: Animated.multiply(topOp,    0.4), width: "100%", height: 14 }]} />
      <Animated.View style={[styles.neonSide, styles.neonRight,  { backgroundColor: color, opacity: Animated.multiply(rightOp,  0.4), height: "100%", width: 14 }]} />
      <Animated.View style={[styles.neonSide, styles.neonBottom, { backgroundColor: color, opacity: Animated.multiply(bottomOp, 0.4), width: "100%", height: 14 }]} />
      <Animated.View style={[styles.neonSide, styles.neonLeft,   { backgroundColor: color, opacity: Animated.multiply(leftOp,   0.4), height: "100%", width: 14 }]} />
    </>
  );
}

// ─── Sparkle stars — 6 positions, larger ────────────────────────────────────

function Sparkles({ color }: { color: string }) {
  const positions = [
    { top: -10, left: 2 },      { top: -10, right: 2 },
    { top: -10, left: "50%" as any },
    { bottom: -8, left: 4 },    { bottom: -8, right: 4 },
    { bottom: -8, left: "40%" as any },
  ];
  return (
    <>
      {positions.map((pos, i) => (
        <SparkStar key={i} pos={pos} color={color} delay={i * 130} />
      ))}
    </>
  );
}

function SparkStar({ pos, color, delay }: { pos: any; color: string; delay: number }) {
  const scale = useRef(new Animated.Value(0)).current;
  const op    = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(delay),
      Animated.parallel([
        Animated.timing(scale, { toValue: 1.3, duration: 250, useNativeDriver: true }),
        Animated.timing(op,    { toValue: 1,   duration: 180, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.timing(scale, { toValue: 0.1, duration: 400, useNativeDriver: true }),
        Animated.timing(op,    { toValue: 0,   duration: 400, useNativeDriver: true }),
      ]),
      Animated.delay(250),
    ]));
    loop.start();
    return () => loop.stop();
  }, []);
  return (
    <Animated.View style={[styles.sparkStar, pos, { opacity: op, transform: [{ scale }] }]}>
      <Text style={[styles.sparkStarText, { color }]}>✦</Text>
    </Animated.View>
  );
}

// ─── Outer glow ring (pulsing) ────────────────────────────────────────────────

function OuterGlow({ color }: { color: string }) {
  const anim = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(anim, { toValue: 1,   duration: 400, useNativeDriver: true }),
      Animated.timing(anim, { toValue: 0.4, duration: 400, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, []);
  return (
    <Animated.View style={[styles.outerGlow, {
      borderColor: color,
      opacity: anim,
      shadowColor: color,
    } as any]} />
  );
}

// ─── Portrait card ────────────────────────────────────────────────────────────

function Portrait({
  ally, hp, isCurrentTurn, isAttacking,
}: {
  ally: typeof ALLY_DEFS[0];
  hp: number;
  isCurrentTurn: boolean;
  isAttacking: boolean;
}) {
  const maxHp   = ally.maxHp;
  const hpPct   = Math.max(0, Math.min(1, hp / maxHp));
  const hpAnim  = useRef(new Animated.Value(hpPct)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const glowAnim  = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(hpAnim, { toValue: hpPct, duration: 500, useNativeDriver: false }).start();
  }, [hpPct]);

  useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: isCurrentTurn ? 1.12 : 1,
      speed: 18, bounciness: 5,
      useNativeDriver: true,
    }).start();
  }, [isCurrentTurn]);

  useEffect(() => {
    if (isAttacking) {
      Animated.sequence([
        Animated.timing(glowAnim, { toValue: 1, duration: 60,  useNativeDriver: false }),
        Animated.timing(glowAnim, { toValue: 0, duration: 500, useNativeDriver: false }),
      ]).start();
    }
  }, [isAttacking]);

  const isDead  = hp <= 0;
  const hpColor = hpPct > 0.5 ? "#22C55E" : hpPct > 0.25 ? "#F59E0B" : "#EF4444";

  const hpNum = hp >= 10000
    ? `${(hp / 1000).toFixed(1)}k`
    : hp.toLocaleString();

  return (
    <Animated.View style={[styles.portraitWrap, { transform: [{ scale: scaleAnim }] }]}>
      {/* Outer glow ring when current turn */}
      {isCurrentTurn && <OuterGlow color={ally.borderColor} />}

      {/* Portrait frame */}
      <Animated.View style={[
        styles.portraitFrame,
        {
          borderColor: isCurrentTurn ? ally.borderColor : `${ally.borderColor}66`,
          borderWidth: isCurrentTurn ? 3.5 : 1.5,
          backgroundColor: glowAnim.interpolate({
            inputRange:  [0, 1],
            outputRange: [ally.bgTop, ally.bgBot],
          }),
          opacity: isDead ? 0.4 : 1,
          ...(isCurrentTurn ? {
            shadowColor: ally.borderColor,
            shadowRadius: 14,
            shadowOpacity: 0.9,
            elevation: 12,
          } : {}),
        },
      ]}>
        {/* Corner brackets */}
        <View style={[styles.cornerTL, { borderTopColor: ally.borderColor, borderLeftColor: ally.borderColor }]} />
        <View style={[styles.cornerTR, { borderTopColor: ally.borderColor, borderRightColor: ally.borderColor }]} />
        <View style={[styles.cornerBL, { borderBottomColor: ally.borderColor, borderLeftColor: ally.borderColor }]} />
        <View style={[styles.cornerBR, { borderBottomColor: ally.borderColor, borderRightColor: ally.borderColor }]} />

        {isCurrentTurn && <NeonBorder color={ally.borderColor} />}

        {/* Character image */}
        <Image
          source={CHAR_IMAGES[ALLY_DEFS.indexOf(ally as any)]}
          style={styles.charImage}
          resizeMode="cover"
        />

        {/* Element label badge */}
        <View style={[styles.labelBadge, { backgroundColor: ally.borderColor + "CC" }]}>
          <Text style={styles.labelBadgeText}>{ally.label}</Text>
        </View>

        {isDead && (
          <View style={styles.deadX}>
            <Text style={styles.deadXText}>✕</Text>
          </View>
        )}
      </Animated.View>

      {/* HP bar — below portrait, thicker with HP number */}
      <View style={[styles.hpBarWrap, { backgroundColor: "#D8DDEF" }]}>
        <Animated.View style={[styles.hpBarFill, {
          backgroundColor: hpColor,
          width: hpAnim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
        }]} />
        <Text style={styles.hpNum}>{isDead ? "전사" : hpNum}</Text>
      </View>

      {isCurrentTurn && <Sparkles color={ally.borderColor} />}
    </Animated.View>
  );
}

// ─── AllyStrip ────────────────────────────────────────────────────────────────

export default function AllyStrip({ attackingElement }: {
  attackingElement?: Element | null;
}) {
  const { allies, currentAllyIdx, combatHits } = useGame();
  const allyFlashOp  = useRef(new Animated.Value(0)).current;
  const lastHitIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!combatHits.length) return;
    const latest = combatHits[combatHits.length - 1];
    if (latest.id === lastHitIdRef.current || latest.targetType !== "ally") return;
    lastHitIdRef.current = latest.id;
    const strength = latest.strong ? 0.55 : 0.38;
    Animated.sequence([
      Animated.timing(allyFlashOp, { toValue: strength, duration: 80,  useNativeDriver: true }),
      Animated.timing(allyFlashOp, { toValue: 0,        duration: 480, useNativeDriver: true }),
    ]).start();
  }, [combatHits]);

  return (
    <LinearGradient
      colors={["#D8B0FF", "#C4A8FF", "#FFB0D8"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.strip}
    >
      {ALLY_DEFS.map((def, i) => {
        const allyState = allies[i];
        return (
          <Portrait
            key={def.id}
            ally={def}
            hp={allyState?.hp ?? def.maxHp}
            isCurrentTurn={currentAllyIdx === i}
            isAttacking={attackingElement === def.element}
          />
        );
      })}
      {/* Ally hit flash overlay */}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: "#FF2222", opacity: allyFlashOp }]}
      />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "flex-end",
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#C090EE",
  },
  portraitWrap: {
    alignItems: "center",
    gap: 5,
    position: "relative",
  },
  outerGlow: {
    position: "absolute",
    top: -8, left: -8, right: -8, bottom: 5,
    borderRadius: 16,
    borderWidth: 3,
    zIndex: -1,
  },
  portraitFrame: {
    width: PORTRAIT_W,
    height: PORTRAIT_H,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    overflow: "hidden",
  },
  neonSide: { position: "absolute" },
  neonTop:    { top: 0,    left: 0  },
  neonRight:  { right: 0,  top: 0   },
  neonBottom: { bottom: 0, left: 0  },
  neonLeft:   { left: 0,   top: 0   },
  charImage: {
    position: "absolute",
    top: 0, left: 0,
    width: PORTRAIT_W,
    height: PORTRAIT_H * 2.2,
  },
  labelBadge: {
    position: "absolute", top: 4, right: 4,
    borderRadius: 5, paddingHorizontal: 4, paddingVertical: 1,
  },
  labelBadgeText: { fontSize: 9, fontWeight: "900", color: "#FFFFFF", letterSpacing: 0.3 },
  cornerTL: { position: "absolute", top: -1, left: -1,    width: CORNER_SIZE, height: CORNER_SIZE, borderTopWidth: 2.5, borderLeftWidth: 2.5 },
  cornerTR: { position: "absolute", top: -1, right: -1,   width: CORNER_SIZE, height: CORNER_SIZE, borderTopWidth: 2.5, borderRightWidth: 2.5 },
  cornerBL: { position: "absolute", bottom: -1, left: -1,  width: CORNER_SIZE, height: CORNER_SIZE, borderBottomWidth: 2.5, borderLeftWidth: 2.5 },
  cornerBR: { position: "absolute", bottom: -1, right: -1, width: CORNER_SIZE, height: CORNER_SIZE, borderBottomWidth: 2.5, borderRightWidth: 2.5 },
  deadX: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center", justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.65)",
  },
  deadXText: { color: "#EF4444", fontWeight: "900", fontSize: 28 },
  sparkStar: { position: "absolute", zIndex: 10 },
  sparkStarText: { fontSize: 17, fontWeight: "900" },
  hpBarWrap: {
    width: PORTRAIT_W,
    height: 12,
    borderRadius: 6,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  hpBarFill: {
    position: "absolute",
    left: 0, top: 0, bottom: 0,
    borderRadius: 6,
  },
  hpNum: {
    fontSize: 8, fontWeight: "900", color: "#FFFFFF", zIndex: 1, letterSpacing: 0.3,
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
});
