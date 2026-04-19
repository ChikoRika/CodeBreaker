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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import PixelBoss from "@/components/PixelBoss";
import { useGame } from "@/context/GameContext";

const { width: W } = Dimensions.get("window");

// ─── Pokemon-style green battle background ────────────────────────────────────

function PokeBackground({ w, h }: { w: number; h: number }) {
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: "#78C850", overflow: "hidden" }]}>
      {/* Sky strip at top */}
      <View style={{ position: "absolute", top: 0, left: 0, right: 0, height: h * 0.52, backgroundColor: "#90D8F0" }} />

      {/* Enemy platform (upper-right arc) */}
      <View style={{
        position: "absolute",
        right: -20, top: h * 0.08,
        width: w * 0.72, height: 36,
        backgroundColor: "#A8E060",
        borderRadius: 20,
        borderBottomWidth: 5, borderBottomColor: "#5A9830",
      }} />

      {/* Player platform (lower-left arc) */}
      <View style={{
        position: "absolute",
        left: -20, bottom: h * 0.12,
        width: w * 0.72, height: 44,
        backgroundColor: "#58A820",
        borderRadius: 22,
        borderBottomWidth: 6, borderBottomColor: "#356818",
      }} />

      {/* Ground base */}
      <View style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: h * 0.18, backgroundColor: "#4A9018" }} />

      {/* Pixel-art grid dots */}
      {Array.from({ length: 6 }, (_, r) =>
        Array.from({ length: 12 }, (_, c) => (
          <View key={`d${r}_${c}`} style={{
            position: "absolute",
            top: h * 0.55 + r * 14,
            left: c * (w / 11),
            width: 3, height: 3,
            backgroundColor: "rgba(0,0,0,0.12)",
            borderRadius: 1,
          }} />
        ))
      )}
    </View>
  );
}

// ─── Pokemon-style HP bar ─────────────────────────────────────────────────────

function PokeHpBar({ current, max, small = false }: { current: number; max: number; small?: boolean }) {
  const pct  = Math.max(0, Math.min(1, current / max));
  const anim = useRef(new Animated.Value(pct)).current;

  useEffect(() => {
    Animated.timing(anim, { toValue: pct, duration: 500, useNativeDriver: false }).start();
  }, [pct]);

  const barColor = pct > 0.5 ? "#50C840" : pct > 0.25 ? "#F8D020" : "#F03020";
  const h = small ? 6 : 8;

  return (
    <View style={{ width: "100%" }}>
      <View style={[pkStyles.hpBarOuter, { height: h }]}>
        <View style={[pkStyles.hpBarInner, { height: h }]}>
          <Animated.View style={{
            position: "absolute", left: 0, top: 0, bottom: 0,
            backgroundColor: barColor,
            width: anim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
            borderRadius: 2,
          }} />
        </View>
      </View>
    </View>
  );
}

// ─── RAGE progress bar (enemy skill charge) ───────────────────────────────────

function RageStrip({ current, max }: { current: number; max: number }) {
  const pct     = current / max;
  const anim    = useRef(new Animated.Value(pct)).current;
  const pulseOp = useRef(new Animated.Value(1)).current;
  const loopRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    Animated.timing(anim, { toValue: pct, duration: 300, useNativeDriver: false }).start();
  }, [pct]);

  useEffect(() => {
    loopRef.current?.stop();
    if (pct >= 1) {
      loopRef.current = Animated.loop(Animated.sequence([
        Animated.timing(pulseOp, { toValue: 0.2, duration: 100, useNativeDriver: true }),
        Animated.timing(pulseOp, { toValue: 1,   duration: 100, useNativeDriver: true }),
      ]));
      loopRef.current.start();
    } else {
      pulseOp.setValue(1);
    }
    return () => loopRef.current?.stop();
  }, [pct >= 1]);

  const fillColor = pct < 0.5 ? "#888" : pct < 0.8 ? "#555" : "#111";

  return (
    <Animated.View style={[pkStyles.rageRow, { opacity: pulseOp }]}>
      <Text style={pkStyles.rageLabel}>RAGE</Text>
      <View style={pkStyles.rageBarOuter}>
        <View style={pkStyles.rageBarInner}>
          <Animated.View style={{
            position: "absolute", left: 0, top: 0, bottom: 0,
            backgroundColor: fillColor,
            width: anim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
            borderRadius: 2,
          }} />
        </View>
      </View>
      {pct >= 1 && <Text style={pkStyles.rageFullText}>MAX</Text>}
    </Animated.View>
  );
}

// ─── Combo badge (absolute overlay) ──────────────────────────────────────────

function ComboBadge() {
  const { comboCount, isFever } = useGame();
  const flash = useRef(new Animated.Value(1)).current;
  const loopRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    loopRef.current?.stop();
    if (comboCount > 1 && isFever) {
      loopRef.current = Animated.loop(Animated.sequence([
        Animated.timing(flash, { toValue: 0.2, duration: 110, useNativeDriver: true }),
        Animated.timing(flash, { toValue: 1,   duration: 110, useNativeDriver: true }),
      ]));
      loopRef.current.start();
    } else {
      flash.setValue(1);
    }
    return () => loopRef.current?.stop();
  }, [comboCount, isFever]);

  if (comboCount <= 1 || !isFever) return null;
  return (
    <Animated.View style={[pkStyles.comboBadge, { opacity: flash }]}>
      <Text style={pkStyles.comboTxt}>COMBO ×{comboCount}</Text>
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

// ─── Boss info modal ───────────────────────────────────────────────────────────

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
      <View style={infoStyles.overlay}>
        <View style={infoStyles.card}>
          <View style={infoStyles.header}>
            <Text style={infoStyles.title}>👾 적군 정보</Text>
            <TouchableOpacity onPress={onClose} style={infoStyles.closeBtn}>
              <Text style={infoStyles.closeTxt}>✕</Text>
            </TouchableOpacity>
          </View>
          <View style={infoStyles.portrait}>
            <PixelBoss bossAnim="idle" bossType={bossType} />
            <Text style={infoStyles.portraitName}>{bossName}</Text>
          </View>
          {[
            ["❤️ HP", boss.maxHp.toLocaleString()],
            ["⚔️ ATK", boss.atk.toLocaleString()],
            ["🛡️ DEF", String(boss.def)],
            ["⚡ RAGE", String(boss.maxRage)],
          ].map(([k, v]) => (
            <View key={k} style={infoStyles.statRow}>
              <Text style={infoStyles.statKey}>{k}</Text>
              <Text style={infoStyles.statVal}>{v}</Text>
            </View>
          ))}
          <View style={infoStyles.skillSection}>
            <Text style={infoStyles.skillHeader}>🗡️ 스킬</Text>
            <Text style={infoStyles.skillDesc}>
              일반 공격: RAGE 10%마다 발동 — {boss.atk.toLocaleString()} 고정 데미지{"\n"}
              천지개벽: RAGE MAX — 전체 10,000 고정 데미지
            </Text>
          </View>
          <TouchableOpacity style={infoStyles.okBtn} onPress={onClose}>
            <Text style={infoStyles.okTxt}>확인</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// ─── Ally pixel-art placeholder ───────────────────────────────────────────────

function AllySprite({ emoji, color }: { emoji: string; color: string }) {
  return (
    <View style={[pkStyles.allySprite, { borderColor: color }]}>
      <Text style={pkStyles.allyEmoji}>{emoji}</Text>
    </View>
  );
}

// ─── BattleArea ───────────────────────────────────────────────────────────────

export default function BattleArea() {
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 44 : insets.top;

  const { boss, bossAnim, allies, currentAllyIdx, allySkillGauges, combatHits } = useGame();

  const [size, setSize]       = useState({ w: W, h: 220 });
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

  const { dungeonId, tileType } = useLocalSearchParams<{ dungeonId: string; tileType: string }>();
  const numericDungeonId = parseInt(String(dungeonId ?? "0"), 10) || 0;
  const isBossTile = tileType === "boss";
  const bossType = isBossTile ? 4 + (numericDungeonId % 4) : numericDungeonId % 4;

  const currentAlly = allies[currentAllyIdx];
  const bossNames   = ["다크 드래곤", "아이스 위저드", "라바 골렘", "섀도우 나이트", "썬더 이글"];
  const bossName    = bossNames[bossType % bossNames.length];
  const bossLv      = 20 + numericDungeonId * 8;

  return (
    <View
      style={pkStyles.container}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setSize({ w: width, h: height });
      }}
    >
      {/* Background */}
      <PokeBackground w={size.w} h={size.h} />

      {/* ── ENEMY SIDE (top) ── */}
      {/* Enemy stats box — top LEFT */}
      <View style={[pkStyles.enemyStatBox, { top: topPad + 2 }]}>
        <View style={pkStyles.statBoxHeader}>
          <Text style={pkStyles.pokeName} numberOfLines={1}>{bossName}</Text>
          <Text style={pkStyles.pokeLv}>Lv{bossLv}</Text>
        </View>
        <View style={pkStyles.hpLabelRow}>
          <Text style={pkStyles.hpLabel}>HP</Text>
          <PokeHpBar current={boss.hp} max={boss.maxHp} />
        </View>
        <RageStrip current={boss.rage} max={boss.maxRage} />
      </View>

      {/* Boss sprite — top RIGHT */}
      <View style={[pkStyles.bossArea, { top: topPad }]} pointerEvents="none">
        <PixelBoss bossAnim={bossAnim} bossType={bossType} />
        {boss.hp <= 0 && (
          <View style={pkStyles.deadOverlay}>
            <Text style={pkStyles.deadText}>DEFEATED</Text>
          </View>
        )}
      </View>

      {/* ── PLAYER SIDE (bottom) ── */}
      {/* Ally sprite — bottom LEFT */}
      {currentAlly && (
        <View style={pkStyles.allyArea} pointerEvents="none">
          <AllySprite emoji={currentAlly.emoji} color={currentAlly.borderColor} />
        </View>
      )}

      {/* Player stats box — bottom RIGHT */}
      {currentAlly && (
        <View style={pkStyles.playerStatBox}>
          <View style={pkStyles.statBoxHeader}>
            <Text style={pkStyles.pokeName} numberOfLines={1}>{currentAlly.name}</Text>
            <Text style={pkStyles.pokeLv}>Lv{Math.floor((allySkillGauges[currentAllyIdx] ?? 0) / 10 + 15)}</Text>
          </View>
          <View style={pkStyles.hpLabelRow}>
            <Text style={pkStyles.hpLabel}>HP</Text>
            <PokeHpBar current={currentAlly.hp} max={currentAlly.maxHp} />
          </View>
          <Text style={pkStyles.hpNumbers}>
            {currentAlly.hp.toLocaleString()} / {currentAlly.maxHp.toLocaleString()}
          </Text>
        </View>
      )}

      {/* Boss hit flash */}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: "#FFFFFF", opacity: bossFlashOp, zIndex: 50 }]}
      />

      {/* Combo badge (center top) */}
      <View style={pkStyles.comboCenterWrap} pointerEvents="none">
        <ComboBadge />
      </View>

      {/* Menu + info buttons — top right corner */}
      <View style={[pkStyles.topBtns, { top: topPad + 2 }]}>
        <TouchableOpacity style={pkStyles.iconBtn} onPress={() => setShowInfo(true)}>
          <Text style={pkStyles.iconBtnTxt}>📋</Text>
        </TouchableOpacity>
        <TouchableOpacity style={pkStyles.iconBtn} onPress={() => setShowMenu(true)}>
          <Text style={pkStyles.iconBtnTxt}>☰</Text>
        </TouchableOpacity>
      </View>

      <BossInfoModal visible={showInfo} boss={boss} bossType={bossType} onClose={() => setShowInfo(false)} />
      <BattleMenuModal visible={showMenu} onClose={() => setShowMenu(false)} />
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const pkStyles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: "hidden",
    position: "relative",
  },

  // Enemy stat box — top-left (top is set dynamically via topPad)
  enemyStatBox: {
    position: "absolute",
    left: 8,
    width: "52%",
    backgroundColor: "#FFFFF0",
    borderWidth: 3,
    borderColor: "#202820",
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 3,
    zIndex: 10,
    shadowColor: "#000",
    shadowRadius: 3,
    shadowOpacity: 0.3,
    elevation: 4,
  },
  // Player stat box — bottom-right
  playerStatBox: {
    position: "absolute",
    bottom: 14,
    right: 8,
    width: "54%",
    backgroundColor: "#FFFFF0",
    borderWidth: 3,
    borderColor: "#202820",
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 3,
    zIndex: 10,
    shadowColor: "#000",
    shadowRadius: 3,
    shadowOpacity: 0.3,
    elevation: 4,
  },
  statBoxHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  pokeName: {
    fontSize: 12,
    fontWeight: "900",
    color: "#101010",
    flex: 1,
    letterSpacing: 0.3,
  },
  pokeLv: {
    fontSize: 10,
    fontWeight: "800",
    color: "#303030",
    marginLeft: 4,
  },
  hpLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  hpLabel: {
    fontSize: 9,
    fontWeight: "900",
    color: "#202820",
    letterSpacing: 0.5,
    width: 16,
  },
  hpNumbers: {
    fontSize: 9,
    fontWeight: "700",
    color: "#303030",
    textAlign: "right",
    marginTop: 1,
  },

  // HP bar
  hpBarOuter: {
    flex: 1,
    backgroundColor: "#606060",
    borderRadius: 3,
    padding: 1,
    borderWidth: 1,
    borderColor: "#303030",
  },
  hpBarInner: {
    flex: 1,
    backgroundColor: "#202020",
    borderRadius: 2,
    overflow: "hidden",
    position: "relative",
  },

  // Rage strip
  rageRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 1,
  },
  rageLabel: {
    fontSize: 7,
    fontWeight: "900",
    color: "#444",
    letterSpacing: 0.3,
    width: 28,
  },
  rageBarOuter: {
    flex: 1,
    height: 5,
    backgroundColor: "#606060",
    borderRadius: 2,
    padding: 1,
    borderWidth: 1,
    borderColor: "#303030",
  },
  rageBarInner: {
    flex: 1,
    backgroundColor: "#202020",
    borderRadius: 1,
    overflow: "hidden",
    position: "relative",
  },
  rageFullText: {
    fontSize: 7,
    fontWeight: "900",
    color: "#CC0000",
    marginLeft: 2,
  },

  // Boss sprite area — right side, upper half (top set dynamically)
  bossArea: {
    position: "absolute",
    right: 4,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 5,
  },

  // Ally sprite area — left side, lower half
  allyArea: {
    position: "absolute",
    left: 8,
    bottom: 10,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 5,
  },
  allySprite: {
    width: 72,
    height: 72,
    borderRadius: 8,
    borderWidth: 2.5,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  allyEmoji: {
    fontSize: 46,
  },

  deadOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 4,
  },
  deadText: {
    color: "#FFAA00",
    fontWeight: "900",
    fontSize: 13,
    letterSpacing: 2,
  },

  // Combo badge
  comboBadge: {
    backgroundColor: "#7700FF",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderWidth: 1.5,
    borderColor: "#CC88FF",
  },
  comboTxt: {
    color: "#FFF",
    fontWeight: "900",
    fontSize: 11,
    letterSpacing: 0.8,
  },
  comboCenterWrap: {
    position: "absolute",
    left: 0, right: 0,
    bottom: 8,
    alignItems: "center",
    zIndex: 20,
  },

  // Top buttons (menu + info) — top set dynamically via topPad
  topBtns: {
    position: "absolute",
    right: 8,
    flexDirection: "row",
    gap: 6,
    zIndex: 30,
  },
  iconBtn: {
    width: 30,
    height: 30,
    backgroundColor: "rgba(255,255,240,0.92)",
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: "#404040",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowRadius: 2,
    shadowOpacity: 0.25,
    elevation: 3,
  },
  iconBtnTxt: {
    fontSize: 14,
  },
});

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
  quitBtn:     { marginTop: 4, paddingVertical: 12, backgroundColor: "#FEE2E2", borderRadius: 12, alignItems: "center" },
  quitTxt:     { fontSize: 14, fontWeight: "800", color: "#DC2626" },
  confirmCard: { width: "90%", maxWidth: 320, backgroundColor: "#FFF", borderRadius: 20, padding: 24, gap: 14, alignItems: "center" },
  confirmTitle:{ fontSize: 16, fontWeight: "900", color: "#1A1A3E", textAlign: "center" },
  confirmSub:  { fontSize: 12, color: "#DC2626", fontWeight: "600", textAlign: "center" },
  confirmBtns: { flexDirection: "row", gap: 12, width: "100%" },
  confirmNo:   { flex: 1, backgroundColor: "#F0F0F8", borderRadius: 12, paddingVertical: 12, alignItems: "center" },
  confirmNoTxt:{ fontSize: 14, fontWeight: "700", color: "#334155" },
  confirmYes:  { flex: 1, backgroundColor: "#DC2626", borderRadius: 12, paddingVertical: 12, alignItems: "center" },
  confirmYesTxt:{ fontSize: 14, fontWeight: "900", color: "#FFF" },
});

const infoStyles = StyleSheet.create({
  overlay:     { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", alignItems: "center", padding: 24 },
  card:        { width: "100%", maxWidth: 340, backgroundColor: "#FFF", borderRadius: 16, padding: 20, gap: 10, elevation: 10 },
  header:      { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title:       { fontSize: 16, fontWeight: "900", color: "#1A1A3E" },
  closeBtn:    { width: 28, height: 28, borderRadius: 14, backgroundColor: "#F0F0F8", alignItems: "center", justifyContent: "center" },
  closeTxt:    { fontSize: 14, color: "#555", fontWeight: "700" },
  portrait:    { alignItems: "center", gap: 6, paddingVertical: 8 },
  portraitName:{ fontSize: 14, fontWeight: "800", color: "#1A2A4A" },
  statRow:     { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3, borderBottomWidth: 1, borderBottomColor: "#EEEEEE" },
  statKey:     { fontSize: 13, color: "#445566", fontWeight: "600" },
  statVal:     { fontSize: 13, color: "#1A1A3E", fontWeight: "800" },
  skillSection:{ backgroundColor: "#F8F8FF", borderRadius: 8, padding: 12, gap: 4 },
  skillHeader: { fontSize: 13, fontWeight: "900", color: "#1A1A3E", marginBottom: 4 },
  skillDesc:   { fontSize: 11, color: "#445566", lineHeight: 18 },
  okBtn:       { backgroundColor: "#6C3AED", borderRadius: 12, paddingVertical: 12, alignItems: "center", marginTop: 4 },
  okTxt:       { color: "#FFF", fontWeight: "900", fontSize: 15 },
});
