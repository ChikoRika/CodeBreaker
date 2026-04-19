import React, { useEffect, useRef } from "react";
import { Animated, Image, StyleSheet, Text, View } from "react-native";
import { useGame, Element, ALLY_DEFS } from "@/context/GameContext";

const CHAR_IMAGES = [
  require("../assets/images/akane.jpg"),
  require("../assets/images/miyu.jpg"),
  require("../assets/images/shizuka.jpg"),
] as const;

const PORTRAIT_W  = 76;
const PORTRAIT_H  = 84;
const CORNER_SIZE = 9;

// ─── Neon border (light travels around frame in sequence) ────────────────────

function NeonBorder({ color }: { color: string }) {
  const topOp    = useRef(new Animated.Value(0.35)).current;
  const rightOp  = useRef(new Animated.Value(0.35)).current;
  const bottomOp = useRef(new Animated.Value(0.35)).current;
  const leftOp   = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const DUR   = 220;
    const PAUSE = 780;
    const makePulse = (v: Animated.Value, delay: number) =>
      Animated.loop(Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 1,    duration: DUR,   useNativeDriver: false }),
        Animated.timing(v, { toValue: 0.35, duration: DUR,   useNativeDriver: false }),
        Animated.delay(PAUSE),
      ]));
    const anims = [
      makePulse(topOp,    0),
      makePulse(rightOp,  300),
      makePulse(bottomOp, 600),
      makePulse(leftOp,   900),
    ];
    anims.forEach((a) => a.start());
    return () => anims.forEach((a) => a.stop());
  }, []);

  return (
    <>
      <Animated.View style={[styles.neonSide, styles.neonTop,    { backgroundColor: color, opacity: topOp }]} />
      <Animated.View style={[styles.neonSide, styles.neonRight,  { backgroundColor: color, opacity: rightOp }]} />
      <Animated.View style={[styles.neonSide, styles.neonBottom, { backgroundColor: color, opacity: bottomOp }]} />
      <Animated.View style={[styles.neonSide, styles.neonLeft,   { backgroundColor: color, opacity: leftOp }]} />
    </>
  );
}

// ─── Sparkle stars ────────────────────────────────────────────────────────────

function Sparkles({ color }: { color: string }) {
  const positions = [
    { top: -6, left: 6 }, { top: -6, right: 6 },
    { bottom: -4, left: "50%" as any },
  ];
  return (
    <>
      {positions.map((pos, i) => (
        <SparkStar key={i} pos={pos} color={color} delay={i * 200} />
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
        Animated.timing(scale, { toValue: 1,   duration: 300, useNativeDriver: true }),
        Animated.timing(op,    { toValue: 1,   duration: 200, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.timing(scale, { toValue: 0.2, duration: 500, useNativeDriver: true }),
        Animated.timing(op,    { toValue: 0,   duration: 500, useNativeDriver: true }),
      ]),
      Animated.delay(400),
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

// ─── Portrait card ────────────────────────────────────────────────────────────

function Portrait({
  ally,
  hp,
  isCurrentTurn,
  isAttacking,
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
  const shakeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(hpAnim, { toValue: hpPct, duration: 500, useNativeDriver: false }).start();
  }, [hpPct]);

  // Scale up when current turn
  useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: isCurrentTurn ? 1.1 : 1,
      speed: 18, bounciness: 4,
      useNativeDriver: true,
    }).start();
  }, [isCurrentTurn]);

  // Attack launch animation
  useEffect(() => {
    if (isAttacking) {
      Animated.sequence([
        Animated.timing(glowAnim, { toValue: 1, duration: 60,  useNativeDriver: false }),
        Animated.timing(glowAnim, { toValue: 0, duration: 400, useNativeDriver: false }),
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
      {/* Frame */}
      <Animated.View style={[
        styles.portraitFrame,
        {
          borderColor: isCurrentTurn ? ally.borderColor : `${ally.borderColor}88`,
          borderWidth: isCurrentTurn ? 3 : 2,
          backgroundColor: glowAnim.interpolate({
            inputRange:  [0, 1],
            outputRange: [ally.bgTop, ally.bgBot],
          }),
          opacity: isDead ? 0.4 : 1,
        },
      ]}>
        {/* Corner brackets */}
        <View style={[styles.cornerTL, { borderTopColor: ally.borderColor, borderLeftColor: ally.borderColor }]} />
        <View style={[styles.cornerTR, { borderTopColor: ally.borderColor, borderRightColor: ally.borderColor }]} />
        <View style={[styles.cornerBL, { borderBottomColor: ally.borderColor, borderLeftColor: ally.borderColor }]} />
        <View style={[styles.cornerBR, { borderBottomColor: ally.borderColor, borderRightColor: ally.borderColor }]} />

        {isCurrentTurn && <NeonBorder color={ally.borderColor} />}

        {/* Character image — cropped to face area */}
        <Image
          source={CHAR_IMAGES[ALLY_DEFS.indexOf(ally as any)]}
          style={styles.charImage}
          resizeMode="cover"
        />

        {/* Element label badge */}
        <View style={[styles.labelBadge, { backgroundColor: ally.borderColor + "CC" }]}>
          <Text style={styles.labelBadgeText}>{ally.label}</Text>
        </View>

        {/* HP bar overlaid at bottom of portrait */}
        <View style={styles.hpOverlayBg}>
          <Animated.View style={[styles.hpOverlayFill, {
            backgroundColor: hpColor,
            width: hpAnim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
          }]} />
          <Text style={styles.hpOverlayText}>{isDead ? "전사" : hpNum}</Text>
        </View>

        {isDead && (
          <View style={styles.deadX}>
            <Text style={styles.deadXText}>✕</Text>
          </View>
        )}
      </Animated.View>

      {isCurrentTurn && <Sparkles color={ally.borderColor} />}

      {/* Name + turn indicator */}
      <View style={styles.nameRow}>
        <Text style={[styles.allyName, { color: ally.textColor }]}>{ally.name}</Text>
        {isCurrentTurn && (
          <View style={[styles.turnDot, { backgroundColor: ally.borderColor }]} />
        )}
      </View>
    </Animated.View>
  );
}

// ─── AllyStrip ────────────────────────────────────────────────────────────────

export default function AllyStrip({ attackingElement }: {
  attackingElement?: Element | null;
}) {
  const { allies, currentAllyIdx } = useGame();

  return (
    <View style={styles.strip}>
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
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "flex-end",
    backgroundColor: "#FFFFFF",
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#E4E6F0",
  },
  portraitWrap: {
    alignItems: "center",
    gap: 4,
    position: "relative",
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
  neonSide: {
    position: "absolute",
  },
  neonTop:    { top: 0,    left: 0,     right: 0,  height: 3 },
  neonRight:  { right: 0,  top: 0,    bottom: 0,   width: 3 },
  neonBottom: { bottom: 0, left: 0,     right: 0,  height: 3 },
  neonLeft:   { left: 0,   top: 0,    bottom: 0,   width: 3 },
  charImage: {
    position: "absolute",
    top: 0, left: 0,
    width: PORTRAIT_W,
    height: PORTRAIT_H * 2.2,
  },
  labelBadge: {
    position: "absolute",
    top: 4, right: 4,
    borderRadius: 5,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  labelBadgeText: {
    fontSize: 9,
    fontWeight: "900",
    color: "#FFFFFF",
    letterSpacing: 0.3,
  },
  cornerTL: { position: "absolute", top: -1, left: -1,   width: CORNER_SIZE, height: CORNER_SIZE, borderTopWidth: 2.5, borderLeftWidth: 2.5 },
  cornerTR: { position: "absolute", top: -1, right: -1,  width: CORNER_SIZE, height: CORNER_SIZE, borderTopWidth: 2.5, borderRightWidth: 2.5 },
  cornerBL: { position: "absolute", bottom: -1, left: -1,  width: CORNER_SIZE, height: CORNER_SIZE, borderBottomWidth: 2.5, borderLeftWidth: 2.5 },
  cornerBR: { position: "absolute", bottom: -1, right: -1, width: CORNER_SIZE, height: CORNER_SIZE, borderBottomWidth: 2.5, borderRightWidth: 2.5 },
  deadX: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.65)",
  },
  deadXText: {
    color: "#EF4444",
    fontWeight: "900",
    fontSize: 28,
  },
  sparkStar: {
    position: "absolute",
    zIndex: 10,
  },
  sparkStarText: {
    fontSize: 14,
    fontWeight: "900",
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  allyName: {
    fontSize: 10,
    fontWeight: "700",
  },
  turnDot: {
    width: 6, height: 6,
    borderRadius: 3,
  },
  hpOverlayBg: {
    position: "absolute",
    bottom: 0, left: 0, right: 0,
    height: 16,
    backgroundColor: "rgba(0,0,0,0.38)",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  hpOverlayFill: {
    position: "absolute",
    left: 0, top: 0, bottom: 0,
  },
  hpOverlayText: {
    fontSize: 8,
    fontWeight: "900",
    color: "#ffffff",
    letterSpacing: 0.3,
    zIndex: 1,
  },
});
