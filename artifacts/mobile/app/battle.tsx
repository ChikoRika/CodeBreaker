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
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import BattleArea from "@/components/BattleArea";
import PuzzleGrid from "@/components/PuzzleGrid";
import AllyStrip from "@/components/AllyStrip";
import FeverEffect from "@/components/FeverEffect";
import CombatEffectsOverlay from "@/components/CombatEffectsOverlay";
import AttackProjectileOverlay from "@/components/AttackProjectileOverlay";
import { GameProvider, useGame, Element } from "@/context/GameContext";
import { playFeverStart } from "@/utils/SoundManager";
import { playBattleBGM, stopBattleBGM, stopHomeBGM, playHomeBGM } from "@/utils/AudioManager";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { GameErrorFallback } from "@/components/GameErrorFallback";

const { width: W, height: H } = Dimensions.get("window");

// ─── 셔플 overlay ────────────────────────────────────────────────────────────

function ShuffleOverlay({ visible }: { visible: boolean }) {
  const op    = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.7)).current;
  const prevVisible = useRef(false);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    if (visible && !prevVisible.current) {
      prevVisible.current = true;
      setRendered(true);
      Animated.parallel([
        Animated.timing(op,    { toValue: 1,   duration: 120, useNativeDriver: true }),
        Animated.spring(scale, { toValue: 1.05, speed: 30, bounciness: 5, useNativeDriver: true }),
      ]).start(() => {
        Animated.sequence([
          Animated.delay(500),
          Animated.timing(op, { toValue: 0, duration: 300, useNativeDriver: true }),
        ]).start(() => setRendered(false));
      });
    } else if (!visible) {
      prevVisible.current = false;
    }
  }, [visible]);

  if (!rendered) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center", zIndex: 998, opacity: op }]} pointerEvents="none">
      <Animated.View style={{ transform: [{ scale }], alignItems: "center", gap: 8 }}>
        <Text style={{ fontSize: 46 }}>🔀</Text>
        <Text style={{ color: "#CC44FF", fontSize: 22, fontWeight: "900", letterSpacing: 4 }}>SHUFFLE!</Text>
        <Text style={{ color: "rgba(200,100,255,0.8)", fontSize: 11, fontWeight: "700" }}>퍼즐 블록이 뒤섞였습니다</Text>
      </Animated.View>
    </Animated.View>
  );
}

// ─── Damage floats ────────────────────────────────────────────────────────────

function FloatItem({ float }: { float: { id: string; value: number; type: string } }) {
  const rise  = useRef(new Animated.Value(0)).current;
  const alpha = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(rise,  { toValue: -120, duration: 1300, useNativeDriver: true }),
      Animated.sequence([Animated.delay(600), Animated.timing(alpha, { toValue: 0, duration: 700, useNativeDriver: true })]),
    ]).start();
  }, []);
  const color =
    float.type === "heal" ? "#22C55E" :
    float.type === "blast" ? "#F59E0B" :
    float.type === "weak" || float.type === "weak_crit" ? "#94A3B8" :
    float.type === "strong" || float.type === "strong_crit" ? "#22D3EE" :
    float.type === "crit" ? "#F43F5E" :
    "#EF4444";
  const prefix = float.type === "heal" ? "+" : "-";
  const suffix =
    float.type === "blast" ? " 💥" :
    float.type === "weak" ? " (약한 공격: 속성 불일치)" :
    float.type === "strong" ? " (강한 공격: 속성 일치)" :
    float.type === "crit" ? " (치명타)" :
    float.type === "weak_crit" ? " (약한 공격 + 치명타)" :
    float.type === "strong_crit" ? " (강한 공격 + 치명타)" :
    "";
  const fontSize =
    float.type === "strong" || float.type === "strong_crit" ? 22 :
    float.type === "weak" || float.type === "weak_crit" ? 16 :
    float.type === "crit" ? 21 :
    18;
  return (
    <Animated.View style={[styles.floatWrap, { transform: [{ translateY: rise }], opacity: alpha }]} pointerEvents="none">
      <Text style={[styles.floatText, { color, fontSize }]}>{prefix}{float.value.toLocaleString()}{suffix}</Text>
    </Animated.View>
  );
}

function DamageFloats() {
  const { damageFloats } = useGame();
  return <>{damageFloats.map((f) => <FloatItem key={f.id} float={f} />)}</>;
}

// ─── Game UI ──────────────────────────────────────────────────────────────────

function GameUI() {
  const insets  = useSafeAreaInsets();
  const { dungeonId, returnTileId } = useLocalSearchParams<{ dungeonId?: string; returnTileId?: string }>();
  const { allies, boss, isFever, bossSkillEffect, combatHits } = useGame();

  const shakeX         = useRef(new Animated.Value(0)).current;
  const shakeY         = useRef(new Animated.Value(0)).current;
  const bossFlash      = useRef(new Animated.Value(0)).current;
  const allyFlash      = useRef(new Animated.Value(0)).current;
  const lastShakeHitId = useRef<string | null>(null);
  const bossFlashAnim  = useRef<Animated.CompositeAnimation | null>(null);
  const allyFlashAnim  = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (!combatHits.length) return;
    const latest = combatHits[combatHits.length - 1];
    if (latest.id === lastShakeHitId.current) return;
    lastShakeHitId.current = latest.id;

    const ix = latest.strong ? 18 : latest.targetType === "ally" ? 13 : 7;
    const iy = latest.strong ? 10 : 4;

    Animated.sequence([
      Animated.timing(shakeX, { toValue:  ix,       duration: 40, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: -ix,       duration: 40, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue:  ix * 0.5, duration: 30, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: 0,         duration: 30, useNativeDriver: true }),
    ]).start();
    Animated.sequence([
      Animated.timing(shakeY, { toValue:  iy, duration: 45, useNativeDriver: true }),
      Animated.timing(shakeY, { toValue: -iy, duration: 45, useNativeDriver: true }),
      Animated.timing(shakeY, { toValue: 0,   duration: 35, useNativeDriver: true }),
    ]).start();

    if (latest.targetType === "boss") {
      // Stop previous animation to prevent opacity getting stuck
      bossFlashAnim.current?.stop();
      bossFlashAnim.current = Animated.sequence([
        Animated.timing(bossFlash, { toValue: 0.55, duration: 70,  useNativeDriver: true }),
        Animated.timing(bossFlash, { toValue: 0,    duration: 450, useNativeDriver: true }),
      ]);
      bossFlashAnim.current.start();
    } else if (!latest.heal) {
      const strength = latest.strong ? 0.6 : 0.4;
      allyFlashAnim.current?.stop();
      allyFlashAnim.current = Animated.sequence([
        Animated.timing(allyFlash, { toValue: strength, duration: 70,  useNativeDriver: true }),
        Animated.timing(allyFlash, { toValue: 0,        duration: 500, useNativeDriver: true }),
      ]);
      allyFlashAnim.current.start();
    }
  }, [combatHits]);

  useEffect(() => {
    stopHomeBGM();
    playBattleBGM();
    return () => {
      stopBattleBGM();
      playHomeBGM();
    };
  }, []);

  const prevFever = useRef(false);
  useEffect(() => {
    if (isFever && !prevFever.current) playFeverStart();
    prevFever.current = isFever;
  }, [isFever]);

  const [lastAttackElement, setLastAttackElement] = useState<Element | null>(null);
  const attackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;
  const bossDead  = boss.hp <= 0;
  const allDead   = allies.every((a) => a.hp <= 0);

  const handleAttack = (element: Element) => {
    setLastAttackElement(element);
    if (attackTimeoutRef.current) clearTimeout(attackTimeoutRef.current);
    attackTimeoutRef.current = setTimeout(() => setLastAttackElement(null), 750);
  };

  return (
    <Animated.View style={[styles.root, {
      backgroundColor: "#FFFFFF",
      paddingBottom: bottomPad,
      transform: [{ translateX: shakeX }, { translateY: shakeY }],
    }]}>
      {/* Boss area */}
      <View style={styles.battleSection}>
        <BattleArea />
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: "#FFFFFF", opacity: bossFlash, zIndex: 50 }]}
        />
      </View>

      {/* Thin divider between battle and ally sections */}
      <View style={styles.thinDivider} />

      {/* Ally strip + puzzle */}
      <View style={styles.allyPuzzleWrap}>
        <AllyStrip attackingElement={lastAttackElement} />
        <View style={[styles.divider, { backgroundColor: isFever ? "#FF8800" : "#E4E6F0" }]} />
        <View style={styles.puzzleSection}><PuzzleGrid onAttack={handleAttack} /></View>
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: "#FF3333", opacity: allyFlash, zIndex: 50 }]}
        />
      </View>

      <AttackProjectileOverlay />
      <CombatEffectsOverlay />
      <FeverEffect />
      <ShuffleOverlay visible={bossSkillEffect === "shuffle"} />
      {(bossDead || allDead) && (
        <View style={styles.endOverlay}>
          <Text style={[styles.endTitle, { color: bossDead ? "#F59E0B" : "#EF4444" }]}>
            {bossDead ? "VICTORY!" : "GAME OVER"}
          </Text>
          <Text style={styles.endSub}>{bossDead ? "보스를 물리쳤습니다!" : "아군이 전멸했습니다..."}</Text>
          <TouchableOpacity
            style={styles.confirmBtn}
            onPress={() => router.replace({
              pathname: "/dungeon-move",
              params: { dungeonId: dungeonId ?? "1", returnTileId: returnTileId ?? "0" },
            } as any)}
            activeOpacity={0.8}
          >
            <Text style={styles.confirmBtnText}>확인</Text>
          </TouchableOpacity>
        </View>
      )}
      <DamageFloats />
    </Animated.View>
  );
}

function BattleScreenInner() {
  return (
    <GameProvider>
      <GameUI />
    </GameProvider>
  );
}

export default function BattleScreen() {
  return (
    <ErrorBoundary FallbackComponent={GameErrorFallback}>
      <BattleScreenInner />
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  battleSection: { flex: 5, minHeight: 240, maxHeight: 340, position: "relative" },
  thinDivider: { height: 1, backgroundColor: "#000000" },
  allyPuzzleWrap: { flex: 6, minHeight: 0, position: "relative", overflow: "hidden" },
  divider: { height: 2, marginHorizontal: 10 },
  puzzleSection: { flex: 1, minHeight: 0 },
  endOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255,255,255,0.96)",
    alignItems: "center", justifyContent: "center",
    gap: 18, zIndex: 1000,
  },
  endTitle: { fontSize: 44, fontWeight: "900", letterSpacing: 4 },
  endSub: { color: "#666677", fontSize: 15, fontWeight: "500" },
  confirmBtn: {
    backgroundColor: "#6C3AED",
    paddingHorizontal: 60, paddingVertical: 16,
    borderRadius: 16, marginTop: 8,
    shadowColor: "#6C3AED", shadowRadius: 12, shadowOpacity: 0.4, elevation: 6,
  },
  confirmBtnText: { color: "#FFFFFF", fontWeight: "900", fontSize: 20, letterSpacing: 1 },
  floatWrap: { position: "absolute", left: "30%", top: "25%", zIndex: 900 },
  floatText: { fontSize: 48, fontWeight: "900" },
});
