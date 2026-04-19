import React, { useEffect, useRef, useState } from "react";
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
import CombatEffectsOverlay from "@/components/CombatEffectsOverlay";
import { GameProvider, useGame, Element } from "@/context/GameContext";
import { useColors } from "@/hooks/useColors";

const { width: W, height: H } = Dimensions.get("window");

// ─── 천지개벽 (boss ultimate) overlay ────────────────────────────────────────

function TenjikaibakuOverlay({ visible }: { visible: boolean }) {
  const flashOp   = useRef(new Animated.Value(0)).current;
  const textScale = useRef(new Animated.Value(0.4)).current;
  const textOp    = useRef(new Animated.Value(0)).current;
  const shakeX    = useRef(new Animated.Value(0)).current;
  const prevVisible  = useRef(false);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    if (visible && !prevVisible.current) {
      prevVisible.current = true;
      setRendered(true);

      // Screen shake
      Animated.loop(
        Animated.sequence([
          Animated.timing(shakeX, { toValue: 14,  duration: 50,  useNativeDriver: true }),
          Animated.timing(shakeX, { toValue: -14, duration: 50,  useNativeDriver: true }),
          Animated.timing(shakeX, { toValue: 9,   duration: 40,  useNativeDriver: true }),
          Animated.timing(shakeX, { toValue: -9,  duration: 40,  useNativeDriver: true }),
        ]),
        { iterations: 5 }
      ).start(() => shakeX.setValue(0));

      // Flash in/out
      Animated.sequence([
        Animated.timing(flashOp, { toValue: 0.85, duration: 100, useNativeDriver: true }),
        Animated.timing(flashOp, { toValue: 0.3,  duration: 180, useNativeDriver: true }),
        Animated.timing(flashOp, { toValue: 0.7,  duration: 80,  useNativeDriver: true }),
        Animated.timing(flashOp, { toValue: 0.25, duration: 280, useNativeDriver: true }),
        Animated.delay(1300),
        Animated.timing(flashOp, { toValue: 0,    duration: 600, useNativeDriver: true }),
      ]).start(() => setRendered(false));

      // Text pop
      Animated.sequence([
        Animated.delay(150),
        Animated.parallel([
          Animated.spring(textScale, { toValue: 1.1, speed: 22, bounciness: 5, useNativeDriver: true }),
          Animated.timing(textOp,    { toValue: 1, duration: 200, useNativeDriver: true }),
        ]),
        Animated.delay(1300),
        Animated.timing(textOp, { toValue: 0, duration: 500, useNativeDriver: true }),
      ]).start();

    } else if (!visible && prevVisible.current) {
      prevVisible.current = false;
      flashOp.setValue(0);
      textOp.setValue(0);
      textScale.setValue(0.4);
      shakeX.setValue(0);
      setRendered(false);
    }
  }, [visible]);

  if (!rendered) return null;

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.tenjiWrap, {
        transform: [{ translateX: shakeX }],
      }]}
      pointerEvents="none"
    >
      {/* Red flash backdrop */}
      <Animated.View style={[StyleSheet.absoluteFill, {
        backgroundColor: "#DC2626",
        opacity: flashOp,
      }]} />

      {/* Skill name text */}
      <Animated.View style={[styles.tenjiTextWrap, {
        transform: [{ scale: textScale }],
        opacity: textOp,
      }]}>
        <Text style={styles.tenjiLabel}>보스 스킬</Text>
        <Text style={styles.tenjiName}>천지개벽</Text>
        <Text style={styles.tenjiSub}>전체 10,000 고정 데미지!</Text>
      </Animated.View>

      {/* Lightning decoration */}
      <Animated.Text style={[styles.tenjiLightning, styles.tenjiLightningL, { opacity: flashOp }]}>⚡</Animated.Text>
      <Animated.Text style={[styles.tenjiLightning, styles.tenjiLightningR, { opacity: flashOp }]}>⚡</Animated.Text>
    </Animated.View>
  );
}

// ─── Damage floats ────────────────────────────────────────────────────────────

function FloatItem({ float }: {
  float: { id: string; value: number; type: string };
}) {
  const rise  = useRef(new Animated.Value(0)).current;
  const alpha = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(rise,  { toValue: -80, duration: 1100, useNativeDriver: true }),
      Animated.sequence([
        Animated.delay(500),
        Animated.timing(alpha, { toValue: 0, duration: 600, useNativeDriver: true }),
      ]),
    ]).start();
  }, []);

  const color  = float.type === "blast"  ? "#F59E0B"
               : float.type === "heal"   ? "#22C55E"
               : "#EF4444";
  const prefix = float.type === "heal" ? "+" : "-";
  const suffix = float.type === "blast" ? " 💥" : "";

  return (
    <Animated.View
      style={[styles.floatWrap, { transform: [{ translateY: rise }], opacity: alpha }]}
      pointerEvents="none"
    >
      <Text style={[styles.floatText, { color }]}>
        {prefix}{float.value.toLocaleString()}{suffix}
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
  const {
    resetGame, allies, boss, isFever, attackEvents, bossSkillEffect,
    comboCount, combatHits,
  } = useGame();

  // Camera shake driven by combatHits
  const shakeX         = useRef(new Animated.Value(0)).current;
  const shakeY         = useRef(new Animated.Value(0)).current;
  const lastShakeHitId = useRef<string | null>(null);

  useEffect(() => {
    if (!combatHits.length) return;
    const latest = combatHits[combatHits.length - 1];
    if (latest.id === lastShakeHitId.current) return;
    lastShakeHitId.current = latest.id;

    const ix = latest.strong ? 18 : latest.targetType === "ally" ? 13 : 7;
    const iy = latest.strong ? 10 : 4;

    Animated.sequence([
      Animated.timing(shakeX, { toValue:  ix, duration: 35, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: -ix, duration: 35, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue:  ix * 0.5, duration: 25, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: 0,   duration: 25, useNativeDriver: true }),
    ]).start();

    Animated.sequence([
      Animated.timing(shakeY, { toValue:  iy, duration: 40, useNativeDriver: true }),
      Animated.timing(shakeY, { toValue: -iy, duration: 40, useNativeDriver: true }),
      Animated.timing(shakeY, { toValue: 0,   duration: 30, useNativeDriver: true }),
    ]).start();
  }, [combatHits]);

  const [lastAttackElement, setLastAttackElement] = useState<Element | null>(null);
  const attackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const comboFlash = useRef(new Animated.Value(1)).current;
  const comboLoopRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (comboCount > 1 && isFever) {
      comboLoopRef.current?.stop();
      comboLoopRef.current = Animated.loop(Animated.sequence([
        Animated.timing(comboFlash, { toValue: 0.3, duration: 130, useNativeDriver: true }),
        Animated.timing(comboFlash, { toValue: 1,   duration: 130, useNativeDriver: true }),
      ]));
      comboLoopRef.current.start();
    } else {
      comboLoopRef.current?.stop();
      comboFlash.setValue(1);
    }
    return () => comboLoopRef.current?.stop();
  }, [comboCount, isFever]);

  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;
  const bossDead  = boss.hp <= 0;
  const allDead   = allies.every((a) => a.hp <= 0);

  const handleAttack = (element: Element) => {
    setLastAttackElement(element);
    if (attackTimeoutRef.current) clearTimeout(attackTimeoutRef.current);
    attackTimeoutRef.current = setTimeout(() => setLastAttackElement(null), 600);
  };

  return (
    <Animated.View style={[styles.root, {
      backgroundColor: colors.background,
      paddingBottom: bottomPad,
      transform: [{ translateX: shakeX }, { translateY: shakeY }],
    }]}>
      {/* Combo badge — centered at top, visible when combo > 1 */}
      {comboCount > 1 && (
        <Animated.View style={[styles.comboCenterBadge, { opacity: comboFlash }]}
          pointerEvents="none">
          <Text style={styles.comboCenterText}>COMBO ×{comboCount}</Text>
        </Animated.View>
      )}

      {/* Battle section */}
      <View style={styles.battleSection}>
        <BattleArea />
      </View>

      {/* Ally portrait strip */}
      <AllyStrip attackingElement={lastAttackElement} />

      {/* Divider */}
      <View style={[styles.divider, { backgroundColor: isFever ? "#FF8800" : colors.border }]} />

      {/* Puzzle grid (no hero HP bar inside) */}
      <View style={styles.puzzleSection}>
        <PuzzleGrid onAttack={handleAttack} />
      </View>

      {/* Crash Fever-style combat effects overlay */}
      <CombatEffectsOverlay />

      {/* Fever full-screen effect */}
      <FeverEffect />

      {/* 천지개벽 boss skill overlay */}
      <TenjikaibakuOverlay visible={bossSkillEffect === "tenjikaibaku"} />

      {/* Game over / victory overlay */}
      {(bossDead || allDead) && (
        <View style={styles.endOverlay}>
          <Text style={[styles.endTitle, { color: bossDead ? "#F59E0B" : "#EF4444" }]}>
            {bossDead ? "VICTORY!" : "GAME OVER"}
          </Text>
          <Text style={styles.endSub}>
            {bossDead ? "보스를 물리쳤습니다!" : "아군이 전멸했습니다..."}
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
    </Animated.View>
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
    minHeight: 180,
    maxHeight: 260,
  },
  divider: {
    height: 2,
    marginHorizontal: 10,
  },
  puzzleSection: {
    flex: 5,
  },

  // Combo center badge
  comboCenterBadge: {
    position: "absolute",
    top: 54,
    alignSelf: "center",
    zIndex: 500,
    backgroundColor: "#7C3AED",
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 5,
    borderWidth: 2,
    borderColor: "#DDD6FE",
    alignItems: "center",
  },
  comboCenterText: {
    color: "#fff",
    fontWeight: "900",
    fontSize: 14,
    letterSpacing: 1,
  },

  // 천지개벽
  tenjiWrap: {
    zIndex: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  tenjiTextWrap: {
    alignItems: "center",
    gap: 6,
  },
  tenjiLabel: {
    color: "rgba(255,220,220,0.9)",
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 3,
  },
  tenjiName: {
    color: "#FFFFFF",
    fontSize: 52,
    fontWeight: "900",
    letterSpacing: 6,
    textShadow: "0 0 20px rgba(255,100,100,1)",
  },
  tenjiSub: {
    color: "rgba(255,220,220,0.95)",
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 1,
  },
  tenjiLightning: {
    position: "absolute",
    fontSize: 80,
  },
  tenjiLightningL: {
    left: W * 0.05,
    top:  H * 0.28,
  },
  tenjiLightningR: {
    right: W * 0.05,
    top:   H * 0.28,
  },

  // End overlay
  endOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255,255,255,0.94)",
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    zIndex: 1000,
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

  // Damage floats
  floatWrap: {
    position: "absolute",
    left: "35%",
    top: "30%",
    zIndex: 900,
  },
  floatText: {
    fontSize: 24,
    fontWeight: "900",
  },
});
