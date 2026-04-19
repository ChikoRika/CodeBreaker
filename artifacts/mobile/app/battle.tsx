import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Modal,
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
import { GameProvider, useGame, Element, BossSkillEffect } from "@/context/GameContext";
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

// ─── 천벌 overlay ─────────────────────────────────────────────────────────────

function CheonbeolOverlay({ visible, stage }: { visible: boolean; stage: BossSkillEffect }) {
  const flashOp   = useRef(new Animated.Value(0)).current;
  const textScale = useRef(new Animated.Value(0.4)).current;
  const textOp    = useRef(new Animated.Value(0)).current;
  const swirlOp   = useRef(new Animated.Value(0)).current;
  const shakeX    = useRef(new Animated.Value(0)).current;
  const prevVisible = useRef(false);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    if (visible && !prevVisible.current) {
      prevVisible.current = true;
      setRendered(true);
    } else if (!visible && prevVisible.current) {
      prevVisible.current = false;
      flashOp.setValue(0); textOp.setValue(0);
      textScale.setValue(0.4); shakeX.setValue(0); swirlOp.setValue(0);
      setRendered(false);
    }
  }, [visible]);

  useEffect(() => {
    if (stage === "cheonbeol_charge") {
      // Charging swirl
      Animated.timing(swirlOp, { toValue: 0.6, duration: 600, useNativeDriver: true }).start();
    } else if (stage === "cheonbeol") {
      // Impact
      Animated.loop(Animated.sequence([
        Animated.timing(shakeX, { toValue:  12, duration: 45, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue: -12, duration: 45, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue:   7, duration: 35, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue:  -7, duration: 35, useNativeDriver: true }),
      ]), { iterations: 6 }).start(() => shakeX.setValue(0));

      Animated.sequence([
        Animated.timing(flashOp, { toValue: 0.80, duration: 90,  useNativeDriver: true }),
        Animated.timing(flashOp, { toValue: 0.30, duration: 200, useNativeDriver: true }),
        Animated.timing(flashOp, { toValue: 0.60, duration: 80,  useNativeDriver: true }),
        Animated.timing(flashOp, { toValue: 0.15, duration: 400, useNativeDriver: true }),
        Animated.delay(800),
        Animated.timing(flashOp, { toValue: 0,    duration: 700, useNativeDriver: true }),
      ]).start();

      Animated.sequence([
        Animated.delay(200),
        Animated.parallel([
          Animated.spring(textScale, { toValue: 1.1, speed: 22, bounciness: 5, useNativeDriver: true }),
          Animated.timing(textOp,   { toValue: 1, duration: 200, useNativeDriver: true }),
        ]),
        Animated.delay(1200),
        Animated.timing(textOp, { toValue: 0, duration: 600, useNativeDriver: true }),
      ]).start();
    }
  }, [stage]);

  if (!rendered) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { zIndex: 999, alignItems: "center", justifyContent: "center", transform: [{ translateX: shakeX }] }]} pointerEvents="none">
      {/* Purple flash */}
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "#4400AA", opacity: flashOp }]} />
      {/* Charge swirl tint */}
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "#220055", opacity: swirlOp }]} />
      {/* Boss skill text */}
      <Animated.View style={[{ alignItems: "center", gap: 6 }, { transform: [{ scale: textScale }], opacity: textOp }]}>
        <Text style={{ color: "rgba(200,150,255,0.9)", fontSize: 13, fontWeight: "700", letterSpacing: 3 }}>보스 스킬</Text>
        <Text style={{ color: "#FFFFFF", fontSize: 48, fontWeight: "900", letterSpacing: 5 }}>천  벌</Text>
        <Text style={{ color: "rgba(200,150,255,0.95)", fontSize: 13, fontWeight: "700" }}>전체 최대 HP의 1/3 데미지!</Text>
      </Animated.View>
      {/* Lightning emojis */}
      <Animated.Text style={{ position: "absolute", fontSize: 72, left: W * 0.04, top: H * 0.25, opacity: flashOp }}>⚡</Animated.Text>
      <Animated.Text style={{ position: "absolute", fontSize: 72, right: W * 0.04, top: H * 0.25, opacity: flashOp }}>⚡</Animated.Text>
    </Animated.View>
  );
}

// ─── 천지개벽 overlay ─────────────────────────────────────────────────────────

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
      Animated.loop(Animated.sequence([
        Animated.timing(shakeX, { toValue:  14,  duration: 50, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue: -14,  duration: 50, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue:  9,   duration: 40, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue: -9,   duration: 40, useNativeDriver: true }),
      ]), { iterations: 5 }).start(() => shakeX.setValue(0));
      Animated.sequence([
        Animated.timing(flashOp, { toValue: 0.85, duration: 100, useNativeDriver: true }),
        Animated.timing(flashOp, { toValue: 0.3,  duration: 180, useNativeDriver: true }),
        Animated.timing(flashOp, { toValue: 0.7,  duration: 80,  useNativeDriver: true }),
        Animated.timing(flashOp, { toValue: 0.25, duration: 280, useNativeDriver: true }),
        Animated.delay(1300),
        Animated.timing(flashOp, { toValue: 0,    duration: 600, useNativeDriver: true }),
      ]).start(() => setRendered(false));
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
      flashOp.setValue(0); textOp.setValue(0);
      textScale.setValue(0.4); shakeX.setValue(0);
      setRendered(false);
    }
  }, [visible]);

  if (!rendered) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.tenjiWrap, { transform: [{ translateX: shakeX }] }]} pointerEvents="none">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "#DC2626", opacity: flashOp }]} />
      <Animated.View style={[styles.tenjiTextWrap, { transform: [{ scale: textScale }], opacity: textOp }]}>
        <Text style={styles.tenjiLabel}>보스 스킬</Text>
        <Text style={styles.tenjiName}>천지개벽</Text>
        <Text style={styles.tenjiSub}>전체 10,000 고정 데미지!</Text>
      </Animated.View>
      <Animated.Text style={[styles.tenjiLightning, styles.tenjiLightningL, { opacity: flashOp }]}>⚡</Animated.Text>
      <Animated.Text style={[styles.tenjiLightning, styles.tenjiLightningR, { opacity: flashOp }]}>⚡</Animated.Text>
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
  const color  = float.type === "blast" ? "#F59E0B" : float.type === "heal" ? "#22C55E" : "#EF4444";
  const prefix = float.type === "heal" ? "+" : "-";
  const suffix = float.type === "blast" ? " 💥" : "";
  return (
    <Animated.View style={[styles.floatWrap, { transform: [{ translateY: rise }], opacity: alpha }]} pointerEvents="none">
      <Text style={[styles.floatText, { color }]}>{prefix}{float.value.toLocaleString()}{suffix}</Text>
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
  const { allies, boss, isFever, bossSkillEffect, combatHits, isPuzzleLocked } = useGame();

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
    } else {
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

      {/* Glow divider between battle and ally sections */}
      <View style={styles.glowDivider}>
        <View style={styles.glowLine} />
      </View>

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

      {/* Puzzle lock dim overlay — during 천벌 */}
      {isPuzzleLocked && (
        <Animated.View
          style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(30,0,60,0.45)", zIndex: 80, pointerEvents: "none" as any }]}
        />
      )}

      <AttackProjectileOverlay />
      <CombatEffectsOverlay />
      <FeverEffect />
      <TenjikaibakuOverlay visible={bossSkillEffect === "tenjikaibaku"} />
      <ShuffleOverlay visible={bossSkillEffect === "shuffle"} />
      <CheonbeolOverlay
        visible={bossSkillEffect === "cheonbeol_charge" || bossSkillEffect === "cheonbeol"}
        stage={bossSkillEffect}
      />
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
  battleSection: { flex: 4, minHeight: 200, maxHeight: 280, position: "relative" },
  // Glow divider between battle area and ally strip
  glowDivider: {
    height: 6,
    backgroundColor: "#0A0A1A",
    overflow: "visible",
    justifyContent: "center",
    shadowColor: "#00CCFF",
    shadowRadius: 10,
    shadowOpacity: 0.9,
    elevation: 8,
  },
  glowLine: {
    height: 2,
    backgroundColor: "#00CCFF",
    shadowColor: "#00CCFF",
    shadowRadius: 8,
    shadowOpacity: 1,
    elevation: 8,
  },
  allyPuzzleWrap: { flex: 5, position: "relative", overflow: "hidden" },
  divider: { height: 2, marginHorizontal: 10 },
  puzzleSection: { flex: 1 },
  tenjiWrap: { zIndex: 999, alignItems: "center", justifyContent: "center" },
  tenjiTextWrap: { alignItems: "center", gap: 6 },
  tenjiLabel: { color: "rgba(255,220,220,0.9)", fontSize: 13, fontWeight: "700", letterSpacing: 3 },
  tenjiName:  { color: "#FFFFFF", fontSize: 52, fontWeight: "900", letterSpacing: 6 },
  tenjiSub:   { color: "rgba(255,220,220,0.95)", fontSize: 13, fontWeight: "700", letterSpacing: 1 },
  tenjiLightning: { position: "absolute", fontSize: 80 },
  tenjiLightningL: { left: W * 0.05, top: H * 0.28 },
  tenjiLightningR: { right: W * 0.05, top: H * 0.28 },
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
