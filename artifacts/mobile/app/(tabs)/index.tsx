import React, { useEffect, useRef } from "react";
import {
  Animated,
  Dimensions,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import BattleArea from "@/components/BattleArea";
import PuzzleGrid from "@/components/PuzzleGrid";
import AllyStrip from "@/components/AllyStrip";
import FeverEffect from "@/components/FeverEffect";
import { GameProvider, useGame } from "@/context/GameContext";
import { useColors } from "@/hooks/useColors";

const { height: SCREEN_H } = Dimensions.get("window");

// ─── Floating damage numbers ──────────────────────────────────────────────────

function FloatText({ float }: {
  float: { id: string; value: number; type: string };
}) {
  const rise    = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(rise,    { toValue: -80, duration: 1100, useNativeDriver: true }),
      Animated.sequence([
        Animated.delay(500),
        Animated.timing(opacity, { toValue: 0, duration: 600, useNativeDriver: true }),
      ]),
    ]).start();
  }, []);

  const color =
    float.type === "blast" ? "#F9A825"
    : float.type === "skill" ? "#FFB300"
    : float.type === "heal"  ? "#26D97A"
    : "#EC407A";

  const prefix = float.type === "heal" ? "+" : "-";
  const suffix = float.type === "blast" ? " 💥" : float.type === "skill" ? " ✦" : "";

  return (
    <Animated.View
      style={[styles.floatWrap, { top: SCREEN_H * 0.28, transform: [{ translateY: rise }], opacity }]}
      pointerEvents="none"
    >
      <Text style={[styles.floatText, { color }]}>
        {prefix}{float.value}{suffix}
      </Text>
    </Animated.View>
  );
}

function DamageFloats() {
  const { damageFloats } = useGame();
  return (
    <>
      {damageFloats.map((f) => <FloatText key={f.id} float={f} />)}
    </>
  );
}

// ─── Main game UI ─────────────────────────────────────────────────────────────

function GameUI() {
  const colors  = useColors();
  const insets  = useSafeAreaInsets();
  const { resetGame, hero, enemies, turn, enemyAttack, isFever } = useGame();
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const allDead  = enemies.every((e) => e.hp <= 0);
  const heroDead = hero.hp <= 0;

  const prevTurnRef = useRef(turn);
  useEffect(() => {
    if (turn !== prevTurnRef.current && !allDead && !heroDead) {
      const t = setTimeout(enemyAttack, 600);
      prevTurnRef.current = turn;
      return () => clearTimeout(t);
    }
  }, [turn]);

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingBottom: bottomPad }]}>
      {/* Top: battle area */}
      <View style={styles.battleSection}>
        <BattleArea />
      </View>

      {/* Middle: ally thumbnails strip */}
      <AllyStrip />

      {/* Divider */}
      <View style={[styles.divider, { backgroundColor: isFever ? "#FF8800" : colors.border }]} />

      {/* Bottom: puzzle grid */}
      <View style={styles.puzzleSection}>
        <PuzzleGrid />
      </View>

      {/* Fever full-screen overlay */}
      <FeverEffect />

      {/* Game over / victory overlay */}
      {(allDead || heroDead) && (
        <View style={styles.endOverlay}>
          <Text style={[styles.endTitle, { color: allDead ? "#F9A825" : "#FF4455" }]}>
            {allDead ? "VICTORY!" : "GAME OVER"}
          </Text>
          <Text style={styles.endSub}>
            {allDead ? "모든 적을 물리쳤습니다!" : "쓰러지고 말았습니다..."}
          </Text>
          <TouchableOpacity
            style={[styles.retryBtn, { backgroundColor: colors.primary }]}
            onPress={resetGame}
            activeOpacity={0.8}
            testID="retry-button"
          >
            <Text style={styles.retryText}>다시 하기</Text>
          </TouchableOpacity>
        </View>
      )}

      <DamageFloats />
    </View>
  );
}

// ─── Root ─────────────────────────────────────────────────────────────────────

export default function BattleScreen() {
  return (
    <GameProvider>
      <GameUI />
    </GameProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  battleSection: {
    flex: 4,
    minHeight: 160,
    maxHeight: 220,
  },
  divider: {
    height: 2,
    marginHorizontal: 10,
  },
  puzzleSection: {
    flex: 5,
  },
  endOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255,255,255,0.94)",
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
  },
  endTitle: {
    fontSize: 44,
    fontWeight: "900",
    letterSpacing: 4,
  },
  endSub: {
    color: "#666677",
    fontSize: 15,
    fontWeight: "500",
  },
  retryBtn: {
    paddingHorizontal: 40,
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 8,
  },
  retryText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 18,
  },
  floatWrap: {
    position: "absolute",
    left: "35%",
  },
  floatText: {
    fontSize: 28,
    fontWeight: "900",
  },
});
