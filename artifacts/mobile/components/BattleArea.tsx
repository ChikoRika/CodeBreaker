import React, { useEffect, useRef } from "react";
import {
  Animated,
  Dimensions,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import PixelBoss from "@/components/PixelBoss";
import { useGame } from "@/context/GameContext";

const { width: W } = Dimensions.get("window");

function AnimatedHpBar({
  current,
  max,
  color,
  bgColor = "#E0E0E0",
  height = 12,
  showText = true,
}: {
  current: number;
  max: number;
  color: string;
  bgColor?: string;
  height?: number;
  showText?: boolean;
}) {
  const pct = Math.max(0, Math.min(1, current / max));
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

export default function BattleArea() {
  const insets  = useSafeAreaInsets();
  const { boss, bossAnim, score, turn, comboCount } = useGame();
  const topPad  = Platform.OS === "web" ? 67 : insets.top;

  return (
    <View style={[styles.container, { paddingTop: topPad + 4 }]}>
      {/* Score / Turn / Combo row */}
      <View style={styles.topBar}>
        <View>
          <Text style={styles.statLabel}>SCORE</Text>
          <Text style={styles.statValue}>{score.toLocaleString()}</Text>
        </View>
        <View style={{ alignItems: "center" }}>
          <Text style={styles.statLabel}>TURN</Text>
          <Text style={styles.statValue}>{turn}</Text>
        </View>
        {comboCount > 1 && (
          <View style={styles.comboBadge}>
            <Text style={styles.comboText}>COMBO ×{comboCount}</Text>
          </View>
        )}
      </View>

      {/* Boss section */}
      <View style={styles.bossSection}>
        {/* Boss HP bar — centered above boss */}
        <View style={styles.bossHpRow}>
          <Text style={styles.bossHpLabel}>⚔️ BOSS</Text>
          <AnimatedHpBar
            current={boss.hp}
            max={boss.maxHp}
            color="#DC2626"
            bgColor="#FEE2E2"
            height={14}
          />
        </View>

        {/* Pixel art boss */}
        <View style={styles.bossCanvas}>
          <PixelBoss bossAnim={bossAnim} />
          {boss.hp <= 0 && (
            <View style={styles.deadOverlay}>
              <Text style={styles.deadText}>DEFEATED</Text>
            </View>
          )}
        </View>

        {/* Rage gauge below boss */}
        <RageBar current={boss.rage} max={boss.maxRage} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F9FF",
    paddingHorizontal: 12,
    paddingBottom: 4,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  statLabel: {
    fontSize: 9,
    color: "#AAAACC",
    fontWeight: "700",
    letterSpacing: 1.5,
  },
  statValue: {
    fontSize: 18,
    color: "#1A1A2E",
    fontWeight: "800",
  },
  comboBadge: {
    backgroundColor: "#7C3AED",
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  comboText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 11,
  },
  bossSection: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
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
    color: "#DC2626",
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
    left: 0,
    top: 0,
    bottom: 0,
  },
  hpBarText: {
    position: "absolute",
    right: 6,
    fontSize: 9,
    color: "#555",
    fontWeight: "700",
  },
  bossCanvas: {
    alignItems: "center",
    justifyContent: "center",
  },
  deadOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255,255,255,0.65)",
    alignItems: "center",
    justifyContent: "center",
  },
  deadText: {
    color: "#DC2626",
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
  rageBarWrap: {
    flex: 1,
  },
  rageBarBg: {
    height: 8,
    backgroundColor: "#FEF3C7",
    borderRadius: 4,
    overflow: "hidden",
  },
  rageBarFill: {
    height: "100%",
    borderRadius: 4,
  },
  rageFullText: {
    color: "#DC2626",
    fontWeight: "900",
    fontSize: 10,
    letterSpacing: 1,
  },
});
