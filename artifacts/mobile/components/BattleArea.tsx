import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Modal,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { getMasterVolume, setMasterVolume } from "@/utils/SoundManager";
import { setBGMVolume } from "@/utils/AudioManager";
import { useLocalSearchParams } from "expo-router";
import Svg, { Circle, G, Line, Polygon, Rect } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import PixelBoss from "@/components/PixelBoss";
import { useGame } from "@/context/GameContext";

const { width: W } = Dimensions.get("window");

// ─── Bright neon geometric background ────────────────────────────────────────

function NeonGeoBg({ w, h }: { w: number; h: number }) {
  if (w <= 0 || h <= 0) return null;
  const STEP = Math.round(w / 7);
  const cols = Math.ceil(w / STEP) + 1;
  const rows = Math.ceil(h / STEP) + 1;

  const gridV = Array.from({ length: cols }, (_, i) => (
    <Line key={`v${i}`} x1={i * STEP} y1={0} x2={i * STEP} y2={h}
      stroke="#CCE8FF" strokeWidth={0.8} />
  ));
  const gridH = Array.from({ length: rows }, (_, i) => (
    <Line key={`h${i}`} x1={0} y1={i * STEP} x2={w} y2={i * STEP}
      stroke="#CCE8FF" strokeWidth={0.8} />
  ));

  const accents = [
    { x1: 0,    y1: h * 0.12, x2: w * 0.68, y2: 0,    color: "#00CCFF", op: 0.55, sw: 2.0 },
    { x1: w,    y1: h * 0.30, x2: w * 0.08, y2: h,    color: "#FF44CC", op: 0.50, sw: 2.0 },
    { x1: w*0.3,y1: 0,        x2: w,        y2: h*0.6, color: "#00CCFF", op: 0.28, sw: 1.0 },
    { x1: 0,    y1: h * 0.72, x2: w * 0.85, y2: h,    color: "#FF44CC", op: 0.28, sw: 1.0 },
    { x1: w*0.5,y1: 0,        x2: 0,        y2: h*0.5, color: "#7700FF", op: 0.22, sw: 0.8 },
  ];

  const dots: JSX.Element[] = [];
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const cx = c * STEP, cy = r * STEP;
      const neon = (r + c) % 3 === 0;
      const bright = (r + c) % 6 === 0;
      dots.push(
        <Circle key={`d${r}_${c}`} cx={cx} cy={cy} r={neon ? 3.5 : 1.5}
          fill={bright ? "#FF44CC" : neon ? "#00CCFF" : "#AACCFF"} opacity={neon ? 0.75 : 0.35} />,
      );
      if (bright) {
        dots.push(<Circle key={`g${r}_${c}`} cx={cx} cy={cy} r={10}
          fill="#FF44CC" opacity={0.12} />);
      } else if (neon) {
        dots.push(<Circle key={`gn${r}_${c}`} cx={cx} cy={cy} r={7}
          fill="#00CCFF" opacity={0.10} />);
      }
    }
  }

  const hexCenters = [
    { cx: w * 0.14, cy: h * 0.40, r: 24, color: "#00CCFF" },
    { cx: w * 0.82, cy: h * 0.18, r: 18, color: "#FF44CC" },
    { cx: w * 0.60, cy: h * 0.78, r: 30, color: "#7700FF" },
    { cx: w * 0.88, cy: h * 0.65, r: 13, color: "#00CCFF" },
    { cx: w * 0.25, cy: h * 0.15, r: 16, color: "#FF44CC" },
  ];
  const hexagons = hexCenters.map(({ cx, cy, r, color }, i) => {
    const pts = Array.from({ length: 6 }, (_, k) => {
      const a = (Math.PI / 3) * k - Math.PI / 6;
      return `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`;
    }).join(" ");
    return (
      <Polygon key={`hex${i}`} points={pts}
        fill="none" stroke={color} strokeWidth={1.4} opacity={0.5} />
    );
  });

  return (
    <Svg style={StyleSheet.absoluteFill} width={w} height={h}>
      <Rect x={0} y={0} width={w} height={h} fill="#F0F8FF" />
      <G>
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
  bgColor = "#DDEEFF", height = 13, showText = true,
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
        <Text style={styles.hpBarText}>{current.toLocaleString()} / {max.toLocaleString()}</Text>
      )}
    </View>
  );
}

// ─── Rage bar — gray/black palette, flashes red at 100% ───────────────────────

function RageBar({ current, max }: { current: number; max: number }) {
  const pct     = current / max;
  const anim    = useRef(new Animated.Value(pct)).current;
  const pulseOp = useRef(new Animated.Value(1)).current;
  const flashBg = useRef(new Animated.Value(0)).current;
  const loopRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    Animated.timing(anim, { toValue: pct, duration: 300, useNativeDriver: false }).start();
  }, [pct]);

  useEffect(() => {
    loopRef.current?.stop();
    if (pct >= 1) {
      loopRef.current = Animated.loop(Animated.sequence([
        Animated.timing(pulseOp, { toValue: 0.15, duration: 120, useNativeDriver: true }),
        Animated.timing(pulseOp, { toValue: 1,    duration: 120, useNativeDriver: true }),
      ]));
      loopRef.current.start();
    } else if (pct > 0.75) {
      loopRef.current = Animated.loop(Animated.sequence([
        Animated.timing(pulseOp, { toValue: 0.45, duration: 280, useNativeDriver: true }),
        Animated.timing(pulseOp, { toValue: 1,    duration: 280, useNativeDriver: true }),
      ]));
      loopRef.current.start();
    } else {
      pulseOp.setValue(1);
    }
    return () => loopRef.current?.stop();
  }, [pct >= 1, pct > 0.75]);

  // Fill color: gradient from gray → charcoal → black
  const fillColor = pct < 0.5 ? "#888888" : pct < 0.8 ? "#444444" : "#111111";

  return (
    <View style={styles.rageRow}>
      <Text style={styles.rageLabel}>💀 RAGE</Text>
      <Animated.View style={[styles.rageBarWrap, { opacity: pulseOp }]}>
        <View style={styles.rageBarBg}>
          <Animated.View style={[styles.rageBarFill, {
            backgroundColor: fillColor,
            width: anim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
          }]} />
        </View>
      </Animated.View>
      {pct >= 1 && (
        <Text style={styles.rageFullText}>💢</Text>
      )}
    </View>
  );
}

// ─── Combo badge ─────────────────────────────────────────────────────────────

function ComboBadge() {
  const { comboCount, isFever } = useGame();
  const flash = useRef(new Animated.Value(1)).current;
  const loopRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (comboCount > 1 && isFever) {
      loopRef.current?.stop();
      loopRef.current = Animated.loop(Animated.sequence([
        Animated.timing(flash, { toValue: 0.25, duration: 120, useNativeDriver: true }),
        Animated.timing(flash, { toValue: 1,    duration: 120, useNativeDriver: true }),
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

// ─── Volume slider ────────────────────────────────────────────────────────────

const SLIDER_W = 210;

function VolumeSlider({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder:  () => true,
      onPanResponderGrant: (e) => {
        const v = Math.max(0, Math.min(1, e.nativeEvent.locationX / SLIDER_W));
        onChange(v);
      },
      onPanResponderMove: (e) => {
        const v = Math.max(0, Math.min(1, e.nativeEvent.locationX / SLIDER_W));
        onChange(v);
      },
    })
  ).current;
  const fillW = Math.round(value * SLIDER_W);
  return (
    <View style={mStyles.sliderRow}>
      <Text style={mStyles.sliderIcon}>🔈</Text>
      <View {...responder.panHandlers} style={[mStyles.sliderTrack, { width: SLIDER_W }]}>
        <View style={[mStyles.sliderFill, { width: fillW }]} />
        <View style={[mStyles.sliderThumb, { left: Math.max(0, fillW - 12) }]} />
      </View>
      <Text style={mStyles.sliderIcon}>🔊</Text>
      <Text style={mStyles.sliderPct}>{Math.round(value * 100)}%</Text>
    </View>
  );
}

// ─── Battle menu modal ────────────────────────────────────────────────────────

function BattleMenuModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [vol, setVol] = useState(getMasterVolume());
  const [showQuit, setShowQuit] = useState(false);

  const handleVol = (v: number) => {
    setVol(v);
    setMasterVolume(v);
    setBGMVolume(v);
  };

  const handleQuitConfirm = () => {
    setShowQuit(false);
    onClose();
    // Navigate home after brief defeat delay
    setTimeout(() => {
      const { router } = require("expo-router");
      router.replace("/");
    }, 300);
  };

  return (
    <>
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
        <TouchableOpacity style={mStyles.overlay} activeOpacity={1} onPress={onClose}>
          <TouchableOpacity activeOpacity={1} style={mStyles.card} onPress={() => {}}>
            <View style={mStyles.header}>
              <Text style={mStyles.title}>⚙️ 메뉴</Text>
              <TouchableOpacity onPress={onClose} style={mStyles.closeBtn}>
                <Text style={mStyles.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>
            <View style={mStyles.divider} />
            <View style={mStyles.section}>
              <Text style={mStyles.sectionTitle}>🔊 사운드 설정</Text>
              <Text style={mStyles.sectionLabel}>전체 볼륨</Text>
              <VolumeSlider value={vol} onChange={handleVol} />
            </View>
            <View style={mStyles.divider} />
            <TouchableOpacity
              style={mStyles.quitBtn}
              onPress={() => setShowQuit(true)}
              activeOpacity={0.8}
            >
              <Text style={mStyles.quitTxt}>🚪 전투 종료</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Quit confirmation */}
      <Modal visible={showQuit} transparent animationType="fade" onRequestClose={() => setShowQuit(false)}>
        <View style={mStyles.overlay}>
          <View style={mStyles.confirmCard}>
            <Text style={mStyles.confirmTitle}>전투를 포기하시겠습니까?</Text>
            <Text style={mStyles.confirmSub}>전투를 포기하면 패배 처리됩니다.</Text>
            <View style={mStyles.confirmBtns}>
              <TouchableOpacity style={mStyles.confirmNo} onPress={() => setShowQuit(false)} activeOpacity={0.8}>
                <Text style={mStyles.confirmNoTxt}>닫기</Text>
              </TouchableOpacity>
              <TouchableOpacity style={mStyles.confirmYes} onPress={handleQuitConfirm} activeOpacity={0.8}>
                <Text style={mStyles.confirmYesTxt}>확인</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const mStyles = StyleSheet.create({
  overlay:     { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", alignItems: "center", padding: 24 },
  card:        { width: "100%", maxWidth: 340, backgroundColor: "#FFFFFF", borderRadius: 20, padding: 22, elevation: 10 },
  header:      { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title:       { fontSize: 18, fontWeight: "900", color: "#1A1A3E" },
  closeBtn:    { width: 28, height: 28, borderRadius: 14, backgroundColor: "#F0F0F8", alignItems: "center", justifyContent: "center" },
  closeTxt:    { fontSize: 14, color: "#555", fontWeight: "700" },
  divider:     { height: 1, backgroundColor: "#EEEEEE", marginVertical: 14 },
  section:     { gap: 10 },
  sectionTitle:{ fontSize: 14, fontWeight: "800", color: "#1A1A3E" },
  sectionLabel:{ fontSize: 12, color: "#7788AA", fontWeight: "600" },
  sliderRow:   { flexDirection: "row", alignItems: "center", gap: 10 },
  sliderTrack: { height: 8, backgroundColor: "#E0E0EE", borderRadius: 4, position: "relative", justifyContent: "center" },
  sliderFill:  { position: "absolute", left: 0, top: 0, bottom: 0, backgroundColor: "#7C3AED", borderRadius: 4 },
  sliderThumb: { position: "absolute", width: 24, height: 24, borderRadius: 12, backgroundColor: "#FFF", borderWidth: 2, borderColor: "#7C3AED", top: -8, shadowColor: "#7C3AED", shadowRadius: 4, shadowOpacity: 0.4, elevation: 4 },
  sliderIcon:  { fontSize: 16 },
  sliderPct:   { fontSize: 12, fontWeight: "700", color: "#445566", width: 34 },
  quitBtn: { marginTop: 4, paddingVertical: 12, backgroundColor: "#FEE2E2", borderRadius: 12, alignItems: "center" },
  quitTxt: { fontSize: 14, fontWeight: "800", color: "#DC2626" },
  confirmCard: { width: "90%", maxWidth: 320, backgroundColor: "#FFF", borderRadius: 20, padding: 24, gap: 14, alignItems: "center" },
  confirmTitle:{ fontSize: 16, fontWeight: "900", color: "#1A1A3E", textAlign: "center" },
  confirmSub:  { fontSize: 12, color: "#DC2626", fontWeight: "600", textAlign: "center" },
  confirmBtns: { flexDirection: "row", gap: 12, width: "100%" },
  confirmNo:   { flex: 1, backgroundColor: "#F0F0F8", borderRadius: 12, paddingVertical: 12, alignItems: "center" },
  confirmNoTxt:{ fontSize: 14, fontWeight: "700", color: "#334155" },
  confirmYes:  { flex: 1, backgroundColor: "#DC2626", borderRadius: 12, paddingVertical: 12, alignItems: "center" },
  confirmYesTxt:{ fontSize: 14, fontWeight: "900", color: "#FFF" },
});

// ─── Boss info modal — includes ATK stat + updated normal attack desc ─────────

function BossInfoModal({ visible, boss, bossType, onClose }: {
  visible: boolean;
  boss: { hp: number; maxHp: number; atk: number; def: number; rage: number; maxRage: number };
  bossType: number;
  onClose: () => void;
}) {
  const bossNames = ["다크 드래곤", "아이스 위저드", "라바 골렘", "섀도우 나이트", "썬더 이글"];
  const bossName  = bossNames[bossType % bossNames.length];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>👾 적군 정보</Text>
            <TouchableOpacity onPress={onClose} style={styles.modalCloseBtn}>
              <Text style={styles.modalCloseTxt}>✕</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.bossPortrait}>
            <PixelBoss bossAnim="idle" bossType={bossType} />
            <Text style={styles.bossPortraitName}>{bossName}</Text>
          </View>

          <View style={styles.statGrid}>
            <View style={styles.statRow}>
              <Text style={styles.statKey}>❤️ HP</Text>
              <Text style={styles.statVal}>{boss.maxHp.toLocaleString()}</Text>
            </View>
            <View style={styles.statRow}>
              <Text style={styles.statKey}>⚔️ ATK</Text>
              <Text style={styles.statVal}>{boss.atk.toLocaleString()}</Text>
            </View>
            <View style={styles.statRow}>
              <Text style={styles.statKey}>🛡️ DEF</Text>
              <Text style={styles.statVal}>{boss.def}</Text>
            </View>
            <View style={styles.statRow}>
              <Text style={styles.statKey}>⚡ RAGE</Text>
              <Text style={styles.statVal}>{boss.maxRage}</Text>
            </View>
          </View>

          <View style={styles.skillSection}>
            <Text style={styles.skillHeader}>🗡️ 스킬 정보</Text>
            <View style={styles.skillItem}>
              <Text style={styles.skillName}>일반 공격</Text>
              <Text style={styles.skillDesc}>
                RAGE 게이지가 10% 증가할 때마다 자동 발동.{"\n"}
                랜덤 아군 1명에게 {boss.atk.toLocaleString()} 고정 데미지를 줍니다.
              </Text>
            </View>
            <View style={[styles.skillItem, styles.skillItemBoss]}>
              <Text style={[styles.skillName, { color: "#DC2626" }]}>천지개벽 ⚡</Text>
              <Text style={styles.skillDesc}>
                RAGE 게이지가 가득 찰 때 발동.{"\n"}
                전체 아군에게 10,000 고정 데미지를 줍니다.
              </Text>
            </View>
          </View>

          <TouchableOpacity style={styles.modalOkBtn} onPress={onClose}>
            <Text style={styles.modalOkTxt}>확인</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// ─── BattleArea ───────────────────────────────────────────────────────────────

export default function BattleArea() {
  const insets = useSafeAreaInsets();
  const { boss, bossAnim, score, combatHits } = useGame();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const [bgSize, setBgSize] = useState({ w: W, h: 220 });
  const [showInfo, setShowInfo] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  // Boss hit white flash
  const bossFlashOp  = useRef(new Animated.Value(0)).current;
  const lastHitIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!combatHits.length) return;
    const latest = combatHits[combatHits.length - 1];
    if (latest.id === lastHitIdRef.current || latest.targetType !== "boss") return;
    lastHitIdRef.current = latest.id;
    const strength = latest.strong ? 0.65 : 0.40;
    Animated.sequence([
      Animated.timing(bossFlashOp, { toValue: strength, duration: 60,  useNativeDriver: true }),
      Animated.timing(bossFlashOp, { toValue: 0,        duration: 500, useNativeDriver: true }),
    ]).start();
  }, [combatHits]);

  // Determine boss type from dungeonId (route param)
  const { dungeonId, tileType } = useLocalSearchParams<{ dungeonId: string; tileType: string }>();
  const numericDungeonId = parseInt(String(dungeonId ?? "0"), 10) || 0;
  const isBossTile = tileType === "boss";
  // Boss tiles get the bigger variants (4-7), regular battles get 0-3
  const bossType = isBossTile
    ? 4 + (numericDungeonId % 4)
    : numericDungeonId % 4;

  return (
    <View
      style={[styles.container, { paddingTop: topPad + 4 }]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setBgSize({ w: width, h: height });
      }}
    >
      <NeonGeoBg w={bgSize.w} h={bgSize.h} />

      {/* SCORE (left) + COMBO (absolute center) + MENU (right) */}
      <View style={styles.topBar}>
        <View>
          <Text style={styles.statLabel}>SCORE</Text>
          <Text style={styles.statValue}>{score.toLocaleString()}</Text>
        </View>
        <View style={styles.comboCenterWrap} pointerEvents="none">
          <ComboBadge />
        </View>
        <TouchableOpacity onPress={() => setShowMenu(true)} style={styles.menuBtn}>
          <Text style={styles.menuBtnTxt}>☰</Text>
        </TouchableOpacity>
      </View>

      {/* Boss section */}
      <View style={styles.bossSection}>
        <View style={styles.bossHpRow}>
          <Text style={styles.bossHpLabel}>⚔️ BOSS</Text>
          <AnimatedHpBar
            current={boss.hp}
            max={boss.maxHp}
            color="#EF4444"
            bgColor="#FFE0E0"
            height={14}
          />
        </View>

        <View style={styles.infoRow}>
          <TouchableOpacity style={styles.infoBtn} onPress={() => setShowInfo(true)}>
            <Text style={styles.infoBtnText}>📋 정보 보기</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.bossCanvas}>
          <PixelBoss bossAnim={bossAnim} bossType={bossType} />
          {boss.hp <= 0 && (
            <View style={styles.deadOverlay}>
              <Text style={styles.deadText}>DEFEATED</Text>
            </View>
          )}
        </View>

        <RageBar current={boss.rage} max={boss.maxRage} />
      </View>

      {/* Boss hit flash overlay */}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, {
          backgroundColor: "#FFFFFF",
          opacity: bossFlashOp,
          zIndex: 50,
        }]}
      />

      <BossInfoModal visible={showInfo} boss={boss} bossType={bossType} onClose={() => setShowInfo(false)} />
      <BattleMenuModal visible={showMenu} onClose={() => setShowMenu(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F0F8FF",
    paddingHorizontal: 12,
    paddingBottom: 4,
    overflow: "hidden",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 4,
    zIndex: 2,
  },
  statLabel: {
    fontSize: 9, color: "#6688AA", fontWeight: "700", letterSpacing: 1.5,
  },
  statValue: {
    fontSize: 18, color: "#1A2A4A", fontWeight: "800",
  },
  comboBadge: {
    backgroundColor: "#7700FF",
    borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4,
    borderWidth: 1.5, borderColor: "#CC88FF",
    marginTop: 2, alignItems: "center",
  },
  comboText: {
    color: "#FFF", fontWeight: "900", fontSize: 12, letterSpacing: 0.8,
  },
  comboCenterWrap: {
    position: "absolute",
    left: 0, right: 0,
    alignItems: "center",
    top: 0,
  },
  menuBtn: {
    width: 34, height: 34,
    backgroundColor: "rgba(255,255,255,0.9)",
    borderRadius: 9,
    borderWidth: 1, borderColor: "#BBCCEE",
    alignItems: "center", justifyContent: "center",
  },
  menuBtnTxt: {
    fontSize: 18, fontWeight: "700", color: "#2244AA",
  },
  bossSection: {
    flex: 1, alignItems: "center", justifyContent: "center", gap: 3, zIndex: 2,
    paddingTop: 12,
  },
  bossHpRow: {
    width: "92%", flexDirection: "row", alignItems: "center", gap: 8,
  },
  bossHpLabel: {
    fontSize: 10, fontWeight: "800", color: "#DC2626", letterSpacing: 0.5, width: 52,
  },
  infoRow: {
    width: "92%", alignItems: "flex-end",
  },
  infoBtn: {
    backgroundColor: "#EEF4FF",
    borderWidth: 1, borderColor: "#BBCEFF",
    borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3,
  },
  infoBtnText: {
    fontSize: 10, fontWeight: "700", color: "#3344AA",
  },
  hpBarWrap: {
    flex: 1, overflow: "hidden", position: "relative", justifyContent: "center",
  },
  hpBarFill: { position: "absolute", left: 0, top: 0, bottom: 0 },
  hpBarText: {
    position: "absolute", right: 6,
    fontSize: 8, color: "#555577", fontWeight: "700",
  },
  bossCanvas: { alignItems: "center", justifyContent: "center" },
  deadOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255,255,255,0.65)",
    alignItems: "center", justifyContent: "center",
  },
  deadText: { color: "#DC2626", fontWeight: "900", fontSize: 14, letterSpacing: 3 },

  // Rage bar — gray/black theme
  rageRow: {
    width: "92%", flexDirection: "row", alignItems: "center", gap: 8,
  },
  rageLabel: {
    fontSize: 9, fontWeight: "800", color: "#555555", letterSpacing: 0.5, width: 52,
  },
  rageBarWrap: { flex: 1 },
  rageBarBg: {
    height: 8, backgroundColor: "#CCCCCC", borderRadius: 4, overflow: "hidden",
    borderWidth: 1, borderColor: "#999999",
  },
  rageBarFill: { height: "100%", borderRadius: 4 },
  rageFullText: { color: "#111111", fontWeight: "900", fontSize: 16, letterSpacing: 1 },

  // Boss info modal
  modalOverlay: {
    flex: 1, backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center", justifyContent: "center", padding: 20,
  },
  modalCard: {
    width: "100%", maxWidth: 360,
    backgroundColor: "#FFFFFF",
    borderRadius: 20, padding: 20,
    borderWidth: 2, borderColor: "#EEF0FF",
  },
  modalHeader: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12,
  },
  modalTitle: { fontSize: 18, fontWeight: "900", color: "#1A1A3E" },
  modalCloseBtn: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: "#F0F0F8", alignItems: "center", justifyContent: "center",
  },
  modalCloseTxt: { fontSize: 14, color: "#555", fontWeight: "700" },
  bossPortrait: { alignItems: "center", marginBottom: 12 },
  bossPortraitName: { fontSize: 14, fontWeight: "800", color: "#1A1A3E", marginTop: 4 },
  statGrid: {
    backgroundColor: "#F8F9FF", borderRadius: 12, padding: 10, marginBottom: 12, gap: 6,
  },
  statRow: { flexDirection: "row", justifyContent: "space-between" },
  statKey: { fontSize: 12, color: "#6677AA", fontWeight: "600" },
  statVal: { fontSize: 12, color: "#1A1A3E", fontWeight: "800" },
  skillSection: { marginBottom: 14, gap: 8 },
  skillHeader: { fontSize: 13, fontWeight: "900", color: "#1A1A3E" },
  skillItem: {
    backgroundColor: "#F0F4FF", borderRadius: 10, padding: 10,
    borderLeftWidth: 3, borderLeftColor: "#7C3AED",
  },
  skillItemBoss: { borderLeftColor: "#DC2626", backgroundColor: "#FFF0F0" },
  skillName: { fontSize: 12, fontWeight: "800", color: "#3344AA", marginBottom: 2 },
  skillDesc: { fontSize: 11, color: "#445566", lineHeight: 16 },
  modalOkBtn: {
    backgroundColor: "#6C3AED", borderRadius: 12, paddingVertical: 12, alignItems: "center",
  },
  modalOkTxt: { color: "#FFFFFF", fontWeight: "900", fontSize: 14, letterSpacing: 0.5 },
});
