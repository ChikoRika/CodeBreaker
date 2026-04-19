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
import { GameProvider, useGame } from "@/context/GameContext";
import { useColors } from "@/hooks/useColors";

const { height: SCREEN_H } = Dimensions.get("window");

function DamageFloats() {
  const { damageFloats } = useGame();
  return (
    <>
      {damageFloats.map((f) => (
        <FloatText key={f.id} float={f} />
      ))}
    </>
  );
}

function FloatText({ float }: { float: { value: number; type: string; row: number; col: number } }) {
  const anim = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(anim, { toValue: -60, duration: 1200, useNativeDriver: true }),
      Animated.sequence([
        Animated.delay(600),
        Animated.timing(opacity, { toValue: 0, duration: 600, useNativeDriver: true }),
      ]),
    ]).start();
  }, []);

  const color =
    float.type === "blast" ? "#FFD700" : float.type === "heal" ? "#44FF88" : "#FF4466";
  const prefix = float.type === "heal" ? "+" : "-";

  return (
    <Animated.View
      style={[
        styles.floatText,
        {
          top: SCREEN_H * 0.3,
          left: "40%",
          transform: [{ translateY: anim }],
          opacity,
        },
      ]}
      pointerEvents="none"
    >
      <Text style={[styles.floatTextLabel, { color }]}>
        {prefix}{float.value}
        {float.type === "blast" ? " 💥" : ""}
      </Text>
    </Animated.View>
  );
}

function GameUI() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { resetGame, hero, enemies, turn, enemyAttack } = useGame();
  const isWeb = Platform.OS === "web";
  const bottomPad = isWeb ? 34 : insets.bottom;

  const allDead = enemies.every((e) => e.hp <= 0);
  const heroDead = hero.hp <= 0;

  const prevTurnRef = useRef(turn);
  useEffect(() => {
    if (turn !== prevTurnRef.current && !allDead && !heroDead) {
      const timer = setTimeout(() => {
        enemyAttack();
      }, 500);
      prevTurnRef.current = turn;
      return () => clearTimeout(timer);
    }
  }, [turn]);

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingBottom: bottomPad }]}>
      <View style={styles.battleSection}>
        <BattleArea />
      </View>

      <View style={[styles.divider, { backgroundColor: colors.border }]} />

      <View style={styles.puzzleSection}>
        <PuzzleGrid />
      </View>

      {(allDead || heroDead) && (
        <View style={styles.overlay}>
          <Text style={[styles.overlayTitle, { color: allDead ? "#FFD700" : "#FF4444" }]}>
            {allDead ? "VICTORY!" : "GAME OVER"}
          </Text>
          <Text style={styles.overlaySubtitle}>
            {allDead ? "All enemies defeated!" : "You were slain..."}
          </Text>
          <TouchableOpacity
            style={[styles.retryBtn, { backgroundColor: colors.primary }]}
            onPress={resetGame}
            activeOpacity={0.8}
            testID="retry-button"
          >
            <Text style={styles.retryText}>Play Again</Text>
          </TouchableOpacity>
        </View>
      )}

      <DamageFloats />
    </View>
  );
}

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
    flex: 1,
  },
  divider: {
    height: 2,
    marginHorizontal: 12,
  },
  puzzleSection: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.85)",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  overlayTitle: {
    fontSize: 44,
    fontWeight: "900",
    letterSpacing: 4,
  },
  overlaySubtitle: {
    color: "#C0C0D0",
    fontSize: 16,
    fontWeight: "500",
  },
  retryBtn: {
    paddingHorizontal: 40,
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 8,
  },
  retryText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 18,
  },
  floatText: {
    position: "absolute",
    pointerEvents: "none",
  },
  floatTextLabel: {
    fontSize: 28,
    fontWeight: "900",
  },
});
