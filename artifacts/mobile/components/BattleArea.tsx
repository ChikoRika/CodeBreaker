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
import Svg, { Circle, G, Line, Path, Polygon, Rect } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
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
      stroke="#CCE8FF" strokeWidth={0.8} />
  ));
  const gridH = Array.from({ length: rows }, (_, i) => (
    <Line key={`h${i}`} x1={0} y1={i * STEP} x2={w} y2={i * STEP}
      stroke="#CCE8FF" strokeWidth={0.8} />
  ));

  const accents = [
    { x1: 0,     y1: h * 0.12, x2: w * 0.68, y2: 0,     color: "#00CCFF", op: 0.55, sw: 2.0 },
    { x1: w,     y1: h * 0.30, x2: w * 0.08, y2: h,     color: "#FF44CC", op: 0.50, sw: 2.0 },
    { x1: w*0.3, y1: 0,        x2: w,         y2: h*0.6, color: "#00CCFF", op: 0.28, sw: 1.0 },
    { x1: 0,     y1: h * 0.72, x2: w * 0.85, y2: h,     color: "#FF44CC", op: 0.28, sw: 1.0 },
    { x1: w*0.5, y1: 0,        x2: 0,         y2: h*0.5, color: "#7700FF", op: 0.22, sw: 0.8 },
  ];

  const dots: React.ReactElement[] = [];
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const cx = c * STEP, cy = r * STEP;
      const neon = (r + c) % 3 === 0;
      const bright = (r + c) % 6 === 0;
      dots.push(
        <Circle key={`d${r}_${c}`} cx={cx} cy={cy} r={neon ? 3.5 : 1.5}
          fill={bright ? "#FF44CC" : neon ? "#00CCFF" : "#AACCFF"}
          opacity={neon ? 0.75 : 0.35} />,
      );
      if (bright)
        dots.push(<Circle key={`g${r}_${c}`} cx={cx} cy={cy} r={10} fill="#FF44CC" opacity={0.12} />);
      else if (neon)
        dots.push(<Circle key={`gn${r}_${c}`} cx={cx} cy={cy} r={7} fill="#00CCFF" opacity={0.10} />);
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
    return <Polygon key={`hex${i}`} points={pts} fill="none" stroke={color} strokeWidth={1.4} opacity={0.5} />;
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
  current, max, color, bgColor = "#DDEEFF", height = 13, showText = true,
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

// ─── Boss Skill Overlay (full battle area flicker + skill name) ───────────────

function BossSkillOverlay() {
  const { bossSkillEffect, bossSkills } = useGame();
  const bgAnim    = useRef(new Animated.Value(0)).current;
  const textAnim  = useRef(new Animated.Value(0)).current;
  const [label, setLabel] = useState("");
  const prevEffect  = useRef("none");
  const loopRef     = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (bossSkillEffect !== "none" && bossSkillEffect !== prevEffect.current) {
      prevEffect.current = bossSkillEffect;
      const skill = bossSkills.find((sk) => sk.animHint === bossSkillEffect);
      if (skill) setLabel(skill.name);
      loopRef.current?.stop();
      textAnim.setValue(0);
      bgAnim.setValue(0);
      // 3 rapid flickers then settle into slow pulse
      Animated.sequence([
        Animated.timing(bgAnim, { toValue: 0.82, duration: 65, useNativeDriver: true }),
        Animated.timing(bgAnim, { toValue: 0.08, duration: 65, useNativeDriver: true }),
        Animated.timing(bgAnim, { toValue: 0.82, duration: 65, useNativeDriver: true }),
        Animated.timing(bgAnim, { toValue: 0.08, duration: 65, useNativeDriver: true }),
        Animated.timing(bgAnim, { toValue: 0.70, duration: 65, useNativeDriver: true }),
        Animated.timing(bgAnim, { toValue: 0.42, duration: 130, useNativeDriver: true }),
      ]).start(() => {
        Animated.timing(textAnim, { toValue: 1, duration: 220, useNativeDriver: true }).start();
        loopRef.current = Animated.loop(Animated.sequence([
          Animated.timing(bgAnim, { toValue: 0.58, duration: 380, useNativeDriver: true }),
          Animated.timing(bgAnim, { toValue: 0.30, duration: 380, useNativeDriver: true }),
        ]));
        loopRef.current.start();
      });
    } else if (bossSkillEffect === "none" && prevEffect.current !== "none") {
      prevEffect.current = "none";
      loopRef.current?.stop();
      loopRef.current = null;
      Animated.parallel([
        Animated.timing(bgAnim,   { toValue: 0, duration: 500, useNativeDriver: true }),
        Animated.timing(textAnim, { toValue: 0, duration: 280, useNativeDriver: true }),
      ]).start(() => setLabel(""));
    }
  }, [bossSkillEffect]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.skillOverlay, { opacity: bgAnim }]}
    >
      <Animated.Text style={[styles.skillOverlayTitle, { opacity: textAnim }]}>
        {label}
      </Animated.Text>
      <Animated.Text style={[styles.skillOverlaySub, { opacity: textAnim }]}>
        스킬 발동!
      </Animated.Text>
    </Animated.View>
  );
}

// ─── Pixel-art traffic light ──────────────────────────────────────────────────

function PixelTrafficLight({ lightsOn, isEnraged, allRedBlink }: {
  lightsOn: number; isEnraged: boolean; allRedBlink?: boolean;
}) {
  const flickerAnim = useRef(new Animated.Value(1)).current;
  const loopRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    const shouldBlink = lightsOn >= 3 || allRedBlink;
    if (shouldBlink) {
      loopRef.current?.stop();
      loopRef.current = Animated.loop(Animated.sequence([
        Animated.timing(flickerAnim, { toValue: 0.15, duration: 200, useNativeDriver: true }),
        Animated.timing(flickerAnim, { toValue: 1,    duration: 200, useNativeDriver: true }),
      ]));
      loopRef.current.start();
    } else {
      loopRef.current?.stop();
      flickerAnim.setValue(1);
    }
    return () => loopRef.current?.stop();
  }, [lightsOn, allRedBlink]);

  // Light definitions: left=green, mid=orange, right=red
  const LIGHTS = [
    { off: "#1A3D1A", on: "#22FF44", glow: "#00FF22", threshold: 1 },
    { off: "#3D2A00", on: "#FFAA00", glow: "#FF8800", threshold: 2 },
    { off: "#3D0A0A", on: "#FF2222", glow: "#FF0000", threshold: 3 },
  ];
  const W = 72, H = 26;
  const R = 7;
  const xs = [14, 36, 58];
  const cy = H / 2;

  const svgContent = (
    <Svg width={W} height={H}>
      {/* Housing */}
      <Rect x={1} y={1} width={W-2} height={H-2} rx={6} fill="#4A4A4A" />
      <Rect x={2} y={2} width={W-4} height={H-4} rx={5} fill="#5E5E5E" />
      {/* Uniform border highlight — all 4 sides equally */}
      <Rect x={1} y={1} width={W-2} height={2} fill="#888888" />
      <Rect x={1} y={H-3} width={W-2} height={2} fill="#444444" />
      <Rect x={1} y={1} width={2} height={H-2} fill="#888888" />
      <Rect x={W-3} y={1} width={2} height={H-2} fill="#444444" />
      {/* Lights */}
      {LIGHTS.map((light, i) => {
        const lit = allRedBlink ? true : (lightsOn >= light.threshold);
        const lightOn = allRedBlink ? "#FF2222" : (lit ? light.on : light.off);
        const glowColor = allRedBlink ? "#FF0000" : light.glow;
        return (
          <G key={i}>
            {lit && <Circle cx={xs[i]} cy={cy} r={R+3} fill={glowColor} opacity={0.28} />}
            <Rect x={xs[i]-R} y={cy-R} width={R*2} height={R*2} rx={R*0.4} fill={lightOn} />
            {lit && <Rect x={xs[i]-R+2} y={cy-R+2} width={3} height={3} rx={1} fill="rgba(255,255,255,0.55)" />}
            <Rect x={xs[i]-R} y={cy+R-2} width={R*2} height={2} rx={0}
              fill={lit ? "rgba(0,0,0,0.35)" : "rgba(0,0,0,0.2)"} />
          </G>
        );
      })}
    </Svg>
  );

  const shouldBlink = lightsOn >= 3 || allRedBlink;
  if (shouldBlink) {
    return <Animated.View style={{ opacity: flickerAnim }}>{svgContent}</Animated.View>;
  }
  return <View>{svgContent}</View>;
}

// ─── Boss Count Display (replaces Rage bar) ───────────────────────────────────

function BossCountDisplay() {
  const { boss, bossCountFull, bossSkills } = useGame();
  const { count, maxCount, isEnraged, skillIndex } = boss;
  const nextSkill = bossSkills[skillIndex] ?? { name: "스킬", desc: "-", animHint: "none" };

  // lightsOn: 0=all off, 1=green, 2=green+orange, 3=all
  const lightsOn = maxCount - count;

  return (
    <View style={styles.countRow}>
      {/* Pixel-art traffic light */}
      <View style={styles.countLeft}>
        <Text style={[styles.countLabel, isEnraged && { color: "#FF2222" }]}>
          {isEnraged ? "💢 광폭화" : "⏱ 카운트"}
        </Text>
        <PixelTrafficLight lightsOn={lightsOn} isEnraged={isEnraged} allRedBlink={bossCountFull} />
        <Text style={styles.countNum}>{count} / {maxCount}</Text>
      </View>

      {/* Next skill preview */}
      <View style={styles.skillPreview}>
        <Text style={styles.skillPreviewLabel}>다음 스킬</Text>
        <Text style={styles.skillPreviewName} numberOfLines={1}>{nextSkill.name}</Text>
        <Text style={styles.skillPreviewDesc} numberOfLines={3}>{nextSkill.desc}</Text>
      </View>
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

  const handleVol = (v: number) => { setVol(v); setMasterVolume(v); setBGMVolume(v); };

  const handleQuitConfirm = () => {
    setShowQuit(false);
    onClose();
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
            <TouchableOpacity style={mStyles.quitBtn} onPress={() => setShowQuit(true)} activeOpacity={0.8}>
              <Text style={mStyles.quitTxt}>🚪 전투 종료</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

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
  overlay:      { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", alignItems: "center", padding: 24 },
  card:         { width: "100%", maxWidth: 340, backgroundColor: "#FFFFFF", borderRadius: 20, padding: 22, elevation: 10 },
  header:       { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title:        { fontSize: 18, fontWeight: "900", color: "#1A1A3E" },
  closeBtn:     { width: 28, height: 28, borderRadius: 14, backgroundColor: "#F0F0F8", alignItems: "center", justifyContent: "center" },
  closeTxt:     { fontSize: 14, color: "#555", fontWeight: "700" },
  divider:      { height: 1, backgroundColor: "#EEEEEE", marginVertical: 14 },
  section:      { gap: 10 },
  sectionTitle: { fontSize: 14, fontWeight: "800", color: "#1A1A3E" },
  sectionLabel: { fontSize: 12, color: "#7788AA", fontWeight: "600" },
  sliderRow:    { flexDirection: "row", alignItems: "center", gap: 10 },
  sliderTrack:  { height: 8, backgroundColor: "#E0E0EE", borderRadius: 4, position: "relative", justifyContent: "center" },
  sliderFill:   { position: "absolute", left: 0, top: 0, bottom: 0, backgroundColor: "#7C3AED", borderRadius: 4 },
  sliderThumb:  { position: "absolute", width: 24, height: 24, borderRadius: 12, backgroundColor: "#FFF", borderWidth: 2, borderColor: "#7C3AED", top: -8 },
  sliderIcon:   { fontSize: 16 },
  sliderPct:    { fontSize: 12, fontWeight: "700", color: "#445566", width: 34 },
  quitBtn:      { marginTop: 4, paddingVertical: 12, backgroundColor: "#FEE2E2", borderRadius: 12, alignItems: "center" },
  quitTxt:      { fontSize: 14, fontWeight: "800", color: "#DC2626" },
  confirmCard:  { width: "90%", maxWidth: 320, backgroundColor: "#FFF", borderRadius: 20, padding: 24, gap: 14, alignItems: "center" },
  confirmTitle: { fontSize: 16, fontWeight: "900", color: "#1A1A3E", textAlign: "center" },
  confirmSub:   { fontSize: 12, color: "#DC2626", fontWeight: "600", textAlign: "center" },
  confirmBtns:  { flexDirection: "row", gap: 12, width: "100%" },
  confirmNo:    { flex: 1, backgroundColor: "#F0F0F8", borderRadius: 12, paddingVertical: 12, alignItems: "center" },
  confirmNoTxt: { fontSize: 14, fontWeight: "700", color: "#334155" },
  confirmYes:   { flex: 1, backgroundColor: "#DC2626", borderRadius: 12, paddingVertical: 12, alignItems: "center" },
  confirmYesTxt:{ fontSize: 14, fontWeight: "900", color: "#FFF" },
});

// ─── Boss info modal ──────────────────────────────────────────────────────────

function BossInfoModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { boss, bossSkills } = useGame();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>👾 {boss.name}</Text>
            <TouchableOpacity onPress={onClose} style={styles.modalCloseBtn}>
              <Text style={styles.modalCloseTxt}>✕</Text>
            </TouchableOpacity>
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
              <Text style={styles.statVal}>{boss.def.toLocaleString()}</Text>
            </View>
            <View style={styles.statRow}>
              <Text style={styles.statKey}>⚡ 속성</Text>
              <Text style={styles.statVal}>빛</Text>
            </View>
            <View style={styles.statRow}>
              <Text style={styles.statKey}>⏱ 기본 카운트</Text>
              <Text style={styles.statVal}>{boss.maxCount} (광폭화 시 2)</Text>
            </View>
          </View>

          <View style={styles.skillSection}>
            <Text style={styles.skillHeader}>🗡️ 스킬 순환 (카운트 0마다)</Text>
            {bossSkills.map((sk, i) => (
              <View key={i} style={[styles.skillItem, i === boss.skillIndex && styles.skillItemActive]}>
                <View style={styles.skillItemHeader}>
                  <Text style={styles.skillOrder}>{i + 1}회차</Text>
                  {i === boss.skillIndex && <Text style={styles.skillNext}>▶ 다음</Text>}
                </View>
                <Text style={styles.skillName}>{sk.name}</Text>
                <Text style={styles.skillDesc}>{sk.desc}</Text>
              </View>
            ))}
          </View>

          <View style={styles.enrageSection}>
            <Text style={styles.skillHeader}>💢 광폭화 (HP 30% 이하)</Text>
            <Text style={styles.skillDesc}>카운트 2로 감소, 보스 몸이 붉게 물듦.</Text>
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
  const { tileType } = useLocalSearchParams<{ tileType?: string }>();
  const isBossBattleTile = tileType === "boss";
  const { boss, bossAnim, score, combatHits, attackEvents, battleLog, bossSkillEffect } = useGame();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const [bgSize, setBgSize] = useState({ w: W, h: 220 });
  const [showInfo, setShowInfo] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showLog,  setShowLog]  = useState(false);

  // Boss hit flash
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

  // Enrage red overlay on boss area
  const enrageOp = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (boss.isEnraged) {
      Animated.loop(Animated.sequence([
        Animated.timing(enrageOp, { toValue: 0.22, duration: 500, useNativeDriver: true }),
        Animated.timing(enrageOp, { toValue: 0,    duration: 500, useNativeDriver: true }),
      ])).start();
    } else {
      enrageOp.setValue(0);
    }
  }, [boss.isEnraged]);

  // ElementMatchBanner — shows BOOST! or WEAK! on elemental match/mismatch
  const bannerOp     = useRef(new Animated.Value(0)).current;
  const bannerScale  = useRef(new Animated.Value(0.7)).current;
  const [bannerInfo, setBannerInfo] = useState<{ label: string; color: string } | null>(null);
  const lastBannerIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!attackEvents.length) return;
    const latest = attackEvents[attackEvents.length - 1];
    if (latest.id === lastBannerIdRef.current || latest.isMatched === undefined) return;
    lastBannerIdRef.current = latest.id;
    const isM = latest.isMatched;
    setBannerInfo(
      isM
        ? { label: "⚡ ELEMENTAL BOOST!", color: "#FFDD00" }
        : { label: "▽ WEAK",              color: "#AAAACC" }
    );
    Animated.sequence([
      Animated.parallel([
        Animated.timing(bannerOp,    { toValue: 1,   duration: 100, useNativeDriver: true }),
        Animated.timing(bannerScale, { toValue: isM ? 1.1 : 0.9, duration: 120, useNativeDriver: true }),
      ]),
      Animated.delay(650),
      Animated.timing(bannerOp, { toValue: 0, duration: 350, useNativeDriver: true }),
    ]).start(() => setBannerInfo(null));
  }, [attackEvents]);

  // BossType is always Grak (fixed boss)
  const bossType = 0;

  return (
    <View
      style={[styles.container, { paddingTop: topPad }]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setBgSize({ w: width, h: height });
      }}
    >
      <NeonGeoBg w={bgSize.w} h={bgSize.h} />

      {/* Top bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => setShowLog(true)} style={styles.logBtn}>
          <Text style={styles.logBtnTxt}>전투 로그</Text>
        </TouchableOpacity>
        <View style={styles.comboCenterWrap} pointerEvents="none">
          <ComboBadge />
        </View>
        <TouchableOpacity onPress={() => setShowMenu(true)} style={styles.menuBtn}>
          <Text style={styles.menuBtnTxt}>☰</Text>
        </TouchableOpacity>
      </View>

      {/* Boss section */}
      <View style={styles.bossSection}>
        {/* HP bar */}
        <View style={styles.bossHpRow}>
          <Text style={[styles.bossHpLabel, boss.isEnraged && { color: "#FF2222" }]}>
            {isBossBattleTile
              ? (boss.isEnraged ? "💢 BOSS" : "⚔️ BOSS")
              : (boss.isEnraged ? "💢 ENEMY" : "⚔️ ENEMY")}
          </Text>
          <AnimatedHpBar
            current={boss.hp}
            max={boss.maxHp}
            color={boss.isEnraged ? "#FF2222" : "#EF4444"}
            bgColor="#FFE0E0"
            height={14}
          />
        </View>

        {/* Info button */}
        <View style={styles.infoRow}>
          <TouchableOpacity style={styles.infoBtn} onPress={() => setShowInfo(true)}>
            <Text style={styles.infoBtnText}>📋 적군 정보</Text>
          </TouchableOpacity>
        </View>

        {/* Boss sprite */}
        <View style={styles.bossCanvas}>
          <PixelBoss bossAnim={bossAnim} bossType={bossType} />
          {/* ElementMatchBanner — elemental match/mismatch indicator */}
          {bannerInfo && (
            <Animated.View
              pointerEvents="none"
              style={[styles.matchBanner, { opacity: bannerOp, transform: [{ scale: bannerScale }] }]}
            >
              <Text style={[styles.matchBannerText, { color: bannerInfo.color }]}>
                {bannerInfo.label}
              </Text>
            </Animated.View>
          )}
          {/* Enrage red tint overlay on boss sprite */}
          {boss.isEnraged && (
            <Animated.View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, {
                backgroundColor: "#FF0000",
                opacity: enrageOp,
                borderRadius: 12,
              }]}
            />
          )}
          {boss.hp <= 0 && (
            <View style={styles.deadOverlay}>
              <Text style={styles.deadText}>DEFEATED</Text>
            </View>
          )}
        </View>

        {/* Boss count display — replaces rage bar */}
        <BossCountDisplay />
      </View>

      {/* Boss skill overlay — full area flicker */}
      <BossSkillOverlay />

      {/* Boss hit flash overlay */}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, {
          backgroundColor: "#FFFFFF",
          opacity: bossFlashOp,
          zIndex: 50,
        }]}
      />

      {/* Rock-fall warning overlay */}
      {bossSkillEffect === "rock_fall" && <RockFallOverlay />}

      <BossInfoModal visible={showInfo} onClose={() => setShowInfo(false)} />
      <BattleMenuModal visible={showMenu} onClose={() => setShowMenu(false)} />
      <BattleLogModal visible={showLog} onClose={() => setShowLog(false)} log={battleLog ?? []} />
    </View>
  );
}

// ─── Rock-fall overlay ────────────────────────────────────────────────────────

function RockFallOverlay() {
  const rocks = useRef(
    Array.from({ length: 8 }, (_, i) => ({
      x: new Animated.Value((i * 0.13 + 0.07) * W),
      y: new Animated.Value(-60),
      r: 14 + Math.floor(i * 3.1) % 10,
    }))
  ).current;

  useEffect(() => {
    rocks.forEach((rock, i) => {
      rock.y.setValue(-60);
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 140),
          Animated.timing(rock.y, {
            toValue: 500,
            duration: 900 + i * 80,
            useNativeDriver: true,
          }),
        ])
      ).start();
    });
  }, []);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {rocks.map((rock, i) => (
        <Animated.View
          key={i}
          style={{
            position: "absolute",
            left: rock.x,
            width: rock.r * 2,
            height: rock.r * 2,
            borderRadius: rock.r,
            backgroundColor: "#7C5E3A",
            borderWidth: 2,
            borderColor: "#5A3E1A",
            transform: [{ translateY: rock.y }],
            opacity: 0.82,
          }}
        />
      ))}
    </View>
  );
}

// ─── Battle Log Modal ─────────────────────────────────────────────────────────

function BattleLogModal({ visible, onClose, log }: { visible: boolean; onClose: () => void; log: string[] }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={logStyles.overlay}>
        <View style={logStyles.card}>
          <View style={logStyles.header}>
            <Text style={logStyles.title}>전투 로그</Text>
            <TouchableOpacity onPress={onClose} style={logStyles.closeBtn}>
              <Text style={logStyles.closeTxt}>✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView style={logStyles.scroll} contentContainerStyle={{ gap: 4 }}>
            {log.length === 0 ? (
              <Text style={logStyles.emptyText}>아직 기록이 없습니다.</Text>
            ) : (
              [...log].reverse().map((entry, i) => (
                <Text key={i} style={logStyles.entry}>{entry}</Text>
              ))
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const logStyles = StyleSheet.create({
  overlay:  { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
  card:     { backgroundColor: "#111122", borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 18, maxHeight: "60%" },
  header:   { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  title:    { fontSize: 15, fontWeight: "900", color: "#CCDDFF", letterSpacing: 1 },
  closeBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: "#2A2A4A", alignItems: "center", justifyContent: "center" },
  closeTxt: { fontSize: 14, color: "#AAAACC", fontWeight: "700" },
  scroll:   { flex: 1 },
  emptyText:{ color: "#667799", fontSize: 12, textAlign: "center", marginTop: 20 },
  entry:    { fontSize: 11, color: "#BBEEFF", lineHeight: 16, paddingVertical: 3, borderBottomWidth: 1, borderBottomColor: "#1A2A44" },
});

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
  logBtn:       { backgroundColor: "rgba(30,20,80,0.85)", borderRadius: 10, borderWidth: 1, borderColor: "#4455AA", paddingHorizontal: 10, paddingVertical: 6 },
  logBtnTxt:    { fontSize: 11, color: "#AACCFF", fontWeight: "900", letterSpacing: 0.5 },
  statLabel:    { fontSize: 9, color: "#6688AA", fontWeight: "700", letterSpacing: 1.5 },
  statValue:    { fontSize: 18, color: "#1A2A4A", fontWeight: "800" },
  comboBadge:   { backgroundColor: "#7700FF", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1.5, borderColor: "#CC88FF", marginTop: 2, alignItems: "center" },
  comboText:    { color: "#FFF", fontWeight: "900", fontSize: 12, letterSpacing: 0.8 },
  comboCenterWrap: { position: "absolute", left: 0, right: 0, alignItems: "center", top: 0 },
  menuBtn:      { width: 34, height: 34, backgroundColor: "rgba(255,255,255,0.9)", borderRadius: 9, borderWidth: 1, borderColor: "#BBCCEE", alignItems: "center", justifyContent: "center" },
  menuBtnTxt:   { fontSize: 18, fontWeight: "700", color: "#2244AA" },
  bossSection:  { flex: 1, alignItems: "center", justifyContent: "center", gap: 3, zIndex: 2 },
  bossHpRow:    { width: "92%", flexDirection: "row", alignItems: "center", gap: 8 },
  bossHpLabel:  { fontSize: 10, fontWeight: "800", color: "#DC2626", letterSpacing: 0.5, width: 52 },
  infoRow:      { width: "92%", alignItems: "flex-end" },
  infoBtn:      { backgroundColor: "#5C3AED", borderWidth: 1.5, borderColor: "#9966FF", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  infoBtnText:  { fontSize: 10, fontWeight: "900", color: "#FFFFFF" },
  hpBarWrap:    { flex: 1, overflow: "hidden", position: "relative", justifyContent: "center" },
  hpBarFill:    { position: "absolute", left: 0, top: 0, bottom: 0 },
  hpBarText:    { position: "absolute", right: 6, fontSize: 8, color: "#555577", fontWeight: "700" },
  bossCanvas:   { alignItems: "center", justifyContent: "center", position: "relative", width: "100%" },
  skillOverlay: {
    backgroundColor: "rgba(90,20,130,0.62)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 40,
    gap: 6,
  },
  skillOverlayTitle: {
    fontSize: 28,
    fontWeight: "900",
    color: "#FFFFFF",
    letterSpacing: 3,
    textShadowColor: "#DD44FF",
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 18,
  },
  skillOverlaySub: {
    fontSize: 12,
    fontWeight: "700",
    color: "rgba(255,180,255,0.9)",
    letterSpacing: 2.5,
    textShadowColor: "#AA00CC",
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  deadOverlay:  { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(255,255,255,0.65)", alignItems: "center", justifyContent: "center" },
  matchBanner:  { position: "absolute", top: "30%", alignSelf: "center", zIndex: 99, alignItems: "center", paddingHorizontal: 14, paddingVertical: 5, backgroundColor: "rgba(0,0,0,0.55)", borderRadius: 8 },
  matchBannerText: { fontSize: 17, fontWeight: "800", textShadowColor: "#000", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 },
  deadText:     { color: "#DC2626", fontWeight: "900", fontSize: 14, letterSpacing: 3 },

  // Boss count display
  countRow:     { width: "92%", flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 4 },
  countLeft:    { alignItems: "center", gap: 2, minWidth: 70 },
  countLabel:   { fontSize: 9, fontWeight: "800", color: "#EF4444", letterSpacing: 0.5 },
  countDots:    { flexDirection: "row", gap: 5 },
  countDot:     { width: 14, height: 14, borderRadius: 7 },
  countNum:     { fontSize: 10, fontWeight: "900", color: "#EF4444" },
  skillPreview: { flex: 1, backgroundColor: "#FFF5F5", borderRadius: 10, padding: 7, borderWidth: 1, borderColor: "#FFCCCC" },
  skillPreviewLabel: { fontSize: 8, color: "#999", fontWeight: "700", marginBottom: 1 },
  skillPreviewName:  { fontSize: 11, fontWeight: "900", color: "#DC2626", marginBottom: 1 },
  skillPreviewDesc:  { fontSize: 11, color: "#443333", lineHeight: 15 },

  // Boss info modal
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center", padding: 20 },
  modalCard:    { width: "100%", maxWidth: 360, backgroundColor: "#FFFFFF", borderRadius: 20, padding: 20, borderWidth: 2, borderColor: "#EEF0FF", maxHeight: "90%" },
  modalHeader:  { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  modalTitle:   { fontSize: 16, fontWeight: "900", color: "#1A1A3E", flex: 1 },
  modalCloseBtn:{ width: 28, height: 28, borderRadius: 14, backgroundColor: "#F0F0F8", alignItems: "center", justifyContent: "center" },
  modalCloseTxt:{ fontSize: 14, color: "#555", fontWeight: "700" },
  statGrid:     { backgroundColor: "#F8F9FF", borderRadius: 12, padding: 10, marginBottom: 12, gap: 6 },
  statRow:      { flexDirection: "row", justifyContent: "space-between" },
  statKey:      { fontSize: 12, color: "#6677AA", fontWeight: "600" },
  statVal:      { fontSize: 12, color: "#1A1A3E", fontWeight: "800" },
  skillSection: { marginBottom: 10, gap: 6 },
  enrageSection:{ marginBottom: 14, gap: 4 },
  skillHeader:  { fontSize: 13, fontWeight: "900", color: "#1A1A3E", marginBottom: 4 },
  skillItem:    { backgroundColor: "#F0F4FF", borderRadius: 10, padding: 8, borderLeftWidth: 3, borderLeftColor: "#7C3AED" },
  skillItemActive: { borderLeftColor: "#DC2626", backgroundColor: "#FFF0F0" },
  skillItemHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 2 },
  skillOrder:   { fontSize: 10, fontWeight: "800", color: "#6677AA" },
  skillNext:    { fontSize: 10, fontWeight: "900", color: "#DC2626" },
  skillName:    { fontSize: 12, fontWeight: "800", color: "#3344AA", marginBottom: 2 },
  skillDesc:    { fontSize: 11, color: "#445566", lineHeight: 16 },
  modalOkBtn:   { backgroundColor: "#6C3AED", borderRadius: 12, paddingVertical: 12, alignItems: "center" },
  modalOkTxt:   { color: "#FFFFFF", fontWeight: "900", fontSize: 14, letterSpacing: 0.5 },
});
