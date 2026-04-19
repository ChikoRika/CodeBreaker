import React, { useRef, useState } from "react";
import {
  Animated,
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
import AttackEffect from "@/components/AttackEffect";
import { GameProvider, useGame, Element } from "@/context/GameContext";
import { useColors } from "@/hooks/useColors";

// ─── Damage floats ────────────────────────────────────────────────────────────

function FloatItem({ float }: {
  float: { id: string; value: number; type: string };
}) {
  const rise  = useRef(new Animated.Value(0)).current;
  const alpha = useRef(new Animated.Value(1)).current;
  React.useEffect(() => {
    Animated.parallel([
      Animated.timing(rise,  { toValue: -70, duration: 1100, useNativeDriver: true }),
      Animated.sequence([
        Animated.delay(500),
        Animated.timing(alpha, { toValue: 0, duration: 600, useNativeDriver: true }),
      ]),
    ]).start();
  }, []);

  const color =
    float.type === "blast" ? "#F59E0B"
    : float.type === "heal"  ? "#22C55E"
    : float.type === "skill" ? "#FFB300"
    : "#EF4444";
  const prefix = float.type === "heal" ? "+" : "-";
  const suffix = float.type === "blast" ? " 💥" : "";

  return (
    <Animated.View
      style={[styles.floatWrap, { transform: [{ translateY: rise }], opacity: alpha }]}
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
      {damageFloats.map((f) => <FloatItem key={f.id} float={f} />)}
    </>
  );
}

// ─── Main game UI ─────────────────────────────────────────────────────────────

function GameUI() {
  const colors  = useColors();
  const insets  = useSafeAreaInsets();
  const { resetGame, hero, boss, isFever, attackEvents } = useGame();
  const [lastAttackElement, setLastAttackElement] = useState<Element | null>(null);
  const attackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;
  const bossDead  = boss.hp <= 0;
  const heroDead  = hero.hp <= 0;

  const handleAttack = (element: Element) => {
    setLastAttackElement(element);
    if (attackTimeoutRef.current) clearTimeout(attackTimeoutRef.current);
    attackTimeoutRef.current = setTimeout(() => setLastAttackElement(null), 600);
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingBottom: bottomPad }]}>
      {/* Battle section */}
      <View style={styles.battleSection}>
        <BattleArea />
      </View>

      {/* Ally portrait strip */}
      <AllyStrip attackingElement={lastAttackElement} />

      {/* Divider */}
      <View style={[styles.divider, { backgroundColor: isFever ? "#FF8800" : colors.border }]} />

      {/* Puzzle grid */}
      <View style={styles.puzzleSection}>
        <PuzzleGrid onAttack={handleAttack} />
      </View>

      {/* Attack projectile effects */}
      <AttackEffect events={attackEvents} />

      {/* Fever full-screen effect */}
      <FeverEffect />

      {/* Game over / victory overlay */}
      {(bossDead || heroDead) && (
        <View style={styles.endOverlay}>
          <Text style={[styles.endTitle, { color: bossDead ? "#F59E0B" : "#EF4444" }]}>
            {bossDead ? "VICTORY!" : "GAME OVER"}
          </Text>
          <Text style={styles.endSub}>
            {bossDead ? "보스를 물리쳤습니다!" : "쓰러지고 말았습니다..."}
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
    maxHeight: 230,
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
    left: "38%",
    top: "28%",
  },
  floatText: {
    fontSize: 26,
    fontWeight: "900",
  },
});
