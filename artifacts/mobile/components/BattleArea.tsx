import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, { Circle, Defs, G, Line, Polygon, Rect } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import PixelBoss from "@/components/PixelBoss";
import { useGame } from "@/context/GameContext";

const { width: W } = Dimensions.get("window");

// ─── Neon geometric background ────────────────────────────────────────────────

function NeonGeoBg({ w, h }: { w: number; h: number }) {
  if (w <= 0 || h <= 0) return null;
  const STEP = Math.round(w / 7);

  const cols = Math.ceil(w / STEP) + 1;
  const rows = Math.ceil(h / STEP) + 1;

  const gridV = Array.from({ length: cols }, (_, i) => (
    <Line key={`v${i}`} x1={i * STEP} y1={0} x2={i * STEP} y2={h}
      stroke="#1A1A4E" strokeWidth={0.6} />
  ));
  const gridH = Array.from({ length: rows }, (_, i) => (
    <Line key={`h${i}`} x1={0} y1={i * STEP} x2={w} y2={i * STEP}
      stroke="#1A1A4E" strokeWidth={0.6} />
  ));

  const accents = [
    { x1: 0,    y1: h * 0.15, x2: w * 0.65, y2: 0,    color: "#06B6D4", op: 0.55, sw: 1.5 },
    { x1: w,    y1: h * 0.35, x2: w * 0.12, y2: h,    color: "#7C3AED", op: 0.55, sw: 1.5 },
    { x1: w*0.3,y1: 0,        x2: w,        y2: h*0.65,color: "#06B6D4", op: 0.30, sw: 0.8 },
    { x1: 0,    y1: h * 0.65, x2: w * 0.8,  y2: h,    color: "#7C3AED", op: 0.30, sw: 0.8 },
  ];

  const dots: JSX.Element[] = [];
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const cx = c * STEP, cy = r * STEP;
      const neon = (r + c) % 4 === 0;
      dots.push(
        <Circle key={`d${r}_${c}`} cx={cx} cy={cy} r={neon ? 3 : 1.5}
          fill={neon ? "#7C3AED" : "#3B3B8C"} opacity={neon ? 0.7 : 0.4} />,
      );
      if (neon) {
        dots.push(<Circle key={`g${r}_${c}`} cx={cx} cy={cy} r={8}
          fill="#7C3AED" opacity={0.12} />);
      }
    }
  }

  const hexCenters = [
    { cx: w * 0.18, cy: h * 0.38, r: 26, color: "#06B6D4" },
    { cx: w * 0.78, cy: h * 0.22, r: 18, color: "#7C3AED" },
    { cx: w * 0.55, cy: h * 0.72, r: 32, color: "#7C3AED" },
    { cx: w * 0.88, cy: h * 0.68, r: 14, color: "#06B6D4" },
  ];
  const hexagons = hexCenters.map(({ cx, cy, r, color }, i) => {
    const pts = Array.from({ length: 6 }, (_, k) => {
      const a = (Math.PI / 3) * k - Math.PI / 6;
      return `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`;
    }).join(" ");
    return (
      <Polygon key={`hex${i}`} points={pts}
        fill="none" stroke={color} strokeWidth={1.2} opacity={0.45} />
    );
  });

  return (
    <Svg style={StyleSheet.absoluteFill} width={w} height={h}>
      <Defs />
      <Rect x={0} y={0} width={w} height={h} fill="#07071A" />
      <G opacity={1}>
        {gridV}{gridH}
        {accents.map((a, i) => (
          <Line key={`a${i}`} x1={a.x1} y1={a.y1} x2={a.x2} y2={a.y2}
            stroke={a.color} strokeWidth={a.sw} opacity={a.op} />
        ))}
        {dots}
        {hexagons}
      </G>
    </Svg>
  );
}

// ─── Animated HP bar ──────────────────────────────────────────────────────────

function AnimatedHpBar({
  current, max, color,
  bgColor = "#1A0A0A", height = 13, showText = true,
}: {
  current: number; max: number; color: string;
  bgColor?: string; height?: number; showText?: boolean;
}) {
  const pct  = Math.max(0, Math.min(1, current / max));
  const anim = useRef(new Animated.Value(pct)).current;
  useEffect(() => {
    Animated.timing(anim, { toValue: pct, duration: 400, useNativeDriver: false }).start();
  }, [pct]);

  return (
    <View style={[styles.hpBarWrap, { height, backgroundColor: bgColor, borderRadius: height / 2 }]}>
      <Animated.View style={[styles.hpBarFill, {
        backgroundColor: color,
        borderRadius: height / 2,
        width: anim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
      }]} />
      {showText && (
        <Text style={styles.hpBarText}>{current} / {max}</Text>
      )}
    </View>
  );
}

// ─── Rage bar ────────────────────────────────────────────────────────────────

function RageBar({ current, max }: { current: number; max: number }) {
  const pct = current / max;
  const anim = useRef(new Animated.Value(pct)).current;
  const pulseOp = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(anim, { toValue: pct, duration: 300, useNativeDriver: false }).start();
  }, [pct]);

  useEffect(() => {
    if (pct > 0.75) {
      const loop = Animated.loop(Animated.sequence([
        Animated.timing(pulseOp, { toValue: 0.5, duration: 300, useNativeDriver: true }),
        Animated.timing(pulseOp, { toValue: 1,   duration: 300, useNativeDriver: true }),
      ]));
      loop.start();
      return () => loop.stop();
    }
    pulseOp.setValue(1);
  }, [pct > 0.75]);

  const fillColor = pct < 0.5 ? "#F59E0B" : pct < 0.8 ? "#EF4444" : "#DC2626";

  return (
    <View style={styles.rageRow}>
      <Text style={styles.rageLabel}>⚡ RAGE</Text>
      <Animated.View style={[styles.rageBarWrap, { opacity: pulseOp }]}>
        <View style={styles.rageBarBg}>
          <Animated.View style={[styles.rageBarFill, {
            backgroundColor: fillColor,
            width: anim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
          }]} />
        </View>
      </Animated.View>
      {pct >= 1 && <Text style={styles.rageFullText}>공격!</Text>}
    </View>
  );
}

// ─── Combo badge (placed here — symmetrical with SCORE) ───────────────────────

function ComboBadge() {
  const { comboCount, isFever } = useGame();
  const flash = useRef(new Animated.Value(1)).current;
  const loopRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (comboCount > 1 && isFever) {
      loopRef.current?.stop();
      loopRef.current = Animated.loop(Animated.sequence([
        Animated.timing(flash, { toValue: 0.3, duration: 130, useNativeDriver: true }),
        Animated.timing(flash, { toValue: 1,   duration: 130, useNativeDriver: true }),
      ]));
      loopRef.current.start();
    } else {
      loopRef.current?.stop();
      flash.setValue(1);
    }
    return () => loopRef.current?.stop();
  }, [comboCount, isFever]);

  if (comboCount <= 1 || !isFever) return null;

  return (
    <Animated.View style={[styles.comboBadge, { opacity: flash }]}>
      <Text style={styles.comboText}>COMBO ×{comboCount}</Text>
    </Animated.View>
  );
}

// ─── BattleArea ───────────────────────────────────────────────────────────────

export default function BattleArea() {
  const insets  = useSafeAreaInsets();
  const { boss, bossAnim, score } = useGame();
  const topPad  = Platform.OS === "web" ? 67 : insets.top;
  const [bgSize, setBgSize] = useState({ w: W, h: 220 });

  return (
    <View
      style={[styles.container, { paddingTop: topPad + 4 }]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setBgSize({ w: width, h: height });
      }}
    >
      {/* Neon geometric background */}
      <NeonGeoBg w={bgSize.w} h={bgSize.h} />

      {/* Score (top-left) + Combo (top-right) */}
      <View style={styles.topBar}>
        <View>
          <Text style={styles.statLabel}>SCORE</Text>
          <Text style={styles.statValue}>{score.toLocaleString()}</Text>
        </View>
        <ComboBadge />
      </View>

      {/* Boss section */}
      <View style={styles.bossSection}>
        <View style={styles.bossHpRow}>
          <Text style={styles.bossHpLabel}>⚔️ BOSS</Text>
          <AnimatedHpBar
            current={boss.hp}
            max={boss.maxHp}
            color="#EF4444"
            bgColor="#2A0808"
            height={14}
          />
        </View>

        <View style={styles.bossCanvas}>
          <PixelBoss bossAnim={bossAnim} />
          {boss.hp <= 0 && (
            <View style={styles.deadOverlay}>
              <Text style={styles.deadText}>DEFEATED</Text>
            </View>
          )}
        </View>

        <RageBar current={boss.rage} max={boss.maxRage} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#07071A",
    paddingHorizontal: 12,
    paddingBottom: 4,
    overflow: "hidden",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 6,
    zIndex: 2,
  },
  statLabel: {
    fontSize: 9,
    color: "#7070AA",
    fontWeight: "700",
    letterSpacing: 1.5,
  },
  statValue: {
    fontSize: 18,
    color: "#E0E8FF",
    fontWeight: "800",
  },
  comboBadge: {
    backgroundColor: "#5B21B6",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1.5,
    borderColor: "#A78BFA",
    marginTop: 2,
    alignItems: "center",
  },
  comboText: {
    color: "#F5F3FF",
    fontWeight: "900",
    fontSize: 12,
    letterSpacing: 0.8,
  },
  bossSection: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    zIndex: 2,
  },
  bossHpRow: {
    width: "90%",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  bossHpLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: "#FF6666",
    letterSpacing: 0.5,
    width: 52,
  },
  hpBarWrap: {
    flex: 1,
    overflow: "hidden",
    position: "relative",
    justifyContent: "center",
  },
  hpBarFill: {
    position: "absolute",
    left: 0, top: 0, bottom: 0,
  },
  hpBarText: {
    position: "absolute",
    right: 6,
    fontSize: 9,
    color: "#AAAACC",
    fontWeight: "700",
  },
  bossCanvas: {
    alignItems: "center",
    justifyContent: "center",
  },
  deadOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  deadText: {
    color: "#FF6666",
    fontWeight: "900",
    fontSize: 14,
    letterSpacing: 3,
  },
  rageRow: {
    width: "90%",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  rageLabel: {
    fontSize: 9,
    fontWeight: "800",
    color: "#F59E0B",
    letterSpacing: 0.5,
    width: 52,
  },
  rageBarWrap: { flex: 1 },
  rageBarBg: {
    height: 8,
    backgroundColor: "#2A1A00",
    borderRadius: 4,
    overflow: "hidden",
  },
  rageBarFill: {
    height: "100%",
    borderRadius: 4,
  },
  rageFullText: {
    color: "#F59E0B",
    fontWeight: "900",
    fontSize: 10,
    letterSpacing: 1,
  },
});
