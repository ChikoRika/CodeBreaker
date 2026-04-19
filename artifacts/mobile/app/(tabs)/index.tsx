import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Image,
  Modal,
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getMasterVolume, setMasterVolume } from "@/utils/SoundManager";
import { playHomeBGM, setBGMVolume, getBGMVolume } from "@/utils/AudioManager";

const { width: W, height: H } = Dimensions.get("window");
const BG_IMAGE = require("@/assets/images/home_bg.png");

const NAV_ITEMS = [
  { label: "연구",  icon: "🔬" },
  { label: "도감",  icon: "📖" },
  { label: "소환",  icon: "⭐" },
  { label: "탐색",  icon: "🗺️" },
  { label: "전투",  icon: "⚔️", active: true },
];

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
    <View style={sliderStyles.row}>
      <Text style={sliderStyles.icon}>🔈</Text>
      <View {...responder.panHandlers} style={[sliderStyles.track, { width: SLIDER_W }]}>
        <View style={[sliderStyles.fill, { width: fillW }]} />
        <View style={[sliderStyles.thumb, { left: Math.max(0, fillW - 12) }]} />
      </View>
      <Text style={sliderStyles.icon}>🔊</Text>
      <Text style={sliderStyles.pct}>{Math.round(value * 100)}%</Text>
    </View>
  );
}

const sliderStyles = StyleSheet.create({
  row:   { flexDirection: "row", alignItems: "center", gap: 10 },
  track: { height: 8, backgroundColor: "#E0E0EE", borderRadius: 4, position: "relative", justifyContent: "center" },
  fill:  { position: "absolute", left: 0, top: 0, bottom: 0, backgroundColor: "#7C3AED", borderRadius: 4 },
  thumb: { position: "absolute", width: 24, height: 24, borderRadius: 12, backgroundColor: "#FFFFFF", borderWidth: 2, borderColor: "#7C3AED", top: -8, shadowColor: "#7C3AED", shadowRadius: 4, shadowOpacity: 0.4, elevation: 4 },
  icon:  { fontSize: 16 },
  pct:   { fontSize: 12, fontWeight: "700", color: "#445566", width: 34 },
});

// ─── Menu modal ───────────────────────────────────────────────────────────────

function MenuModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [vol, setVol] = useState(getMasterVolume());

  const handleVolume = (v: number) => {
    setVol(v);
    setMasterVolume(v);
    setBGMVolume(v);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity style={menuStyles.overlay} activeOpacity={1} onPress={onClose}>
        <TouchableOpacity activeOpacity={1} style={menuStyles.card} onPress={() => {}}>
          <View style={menuStyles.header}>
            <Text style={menuStyles.title}>⚙️ 메뉴</Text>
            <TouchableOpacity onPress={onClose} style={menuStyles.closeBtn}>
              <Text style={menuStyles.closeTxt}>✕</Text>
            </TouchableOpacity>
          </View>
          <View style={menuStyles.divider} />
          <View style={menuStyles.section}>
            <Text style={menuStyles.sectionTitle}>🔊 사운드 설정</Text>
            <Text style={menuStyles.sectionLabel}>전체 볼륨</Text>
            <VolumeSlider value={vol} onChange={handleVolume} />
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const menuStyles = StyleSheet.create({
  overlay:  { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", alignItems: "center", padding: 24 },
  card:     { width: "100%", maxWidth: 340, backgroundColor: "#FFFFFF", borderRadius: 20, padding: 22, elevation: 10 },
  header:   { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title:    { fontSize: 18, fontWeight: "900", color: "#1A1A3E" },
  closeBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: "#F0F0F8", alignItems: "center", justifyContent: "center" },
  closeTxt: { fontSize: 14, color: "#555", fontWeight: "700" },
  divider:  { height: 1, backgroundColor: "#EEEEEE", marginVertical: 14 },
  section:  { gap: 10 },
  sectionTitle: { fontSize: 14, fontWeight: "800", color: "#1A1A3E" },
  sectionLabel: { fontSize: 12, color: "#7788AA", fontWeight: "600" },
});

// ─── Animated button ──────────────────────────────────────────────────────────

function NavButton({ icon, label, active, onPress }: {
  icon: string; label: string; active?: boolean; onPress?: () => void;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const onPressIn  = () => Animated.spring(scale, { toValue: 0.92, speed: 30, bounciness: 4, useNativeDriver: true }).start();
  const onPressOut = () => Animated.spring(scale, { toValue: 1,    speed: 30, bounciness: 4, useNativeDriver: true }).start();

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      activeOpacity={0.85}
      style={{ flex: 1 }}
    >
      <Animated.View style={[navStyles.btn, active && navStyles.btnActive, { transform: [{ scale }] }]}>
        <Text style={navStyles.btnIcon}>{icon}</Text>
        <Text style={[navStyles.btnLabel, active && navStyles.btnLabelActive]}>{label}</Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

const navStyles = StyleSheet.create({
  btn: {
    alignItems: "center", paddingVertical: 12, borderRadius: 14,
    backgroundColor: "#F4F6FF", gap: 4,
    borderWidth: 1.5, borderColor: "#DDE2FF",
  },
  btnActive: { backgroundColor: "#6C3AED", borderColor: "#6C3AED" },
  btnIcon: { fontSize: 22 },
  btnLabel: { fontSize: 11, fontWeight: "700", color: "#445577", letterSpacing: 0.3 },
  btnLabelActive: { color: "#FFFFFF" },
});

// ─── Home screen ──────────────────────────────────────────────────────────────

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const [showMenu, setShowMenu] = useState(false);
  const topPad = Platform.OS === "web" ? 44 : insets.top;
  const botPad = Platform.OS === "web" ? 20 : insets.bottom;

  // Animate logo in
  const logoScale = useRef(new Animated.Value(0.7)).current;
  const logoOp    = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.spring(logoScale, { toValue: 1, speed: 8, bounciness: 6, useNativeDriver: true }),
      Animated.timing(logoOp, { toValue: 1, duration: 700, useNativeDriver: true }),
    ]).start();
    playHomeBGM();
  }, []);

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      {/* Background image */}
      <Image source={BG_IMAGE} style={StyleSheet.absoluteFill} resizeMode="cover" />

      {/* Top-right buttons */}
      <View style={styles.topRight}>
        <TouchableOpacity style={styles.iconBtn} onPress={() => setShowMenu(true)} activeOpacity={0.8}>
          <Text style={styles.iconBtnText}>☰</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.iconBtn} activeOpacity={0.8}>
          <Text style={styles.iconBtnText}>🎒</Text>
        </TouchableOpacity>
      </View>

      {/* Center logo */}
      <View style={styles.centerArea}>
        <Animated.View style={{ transform: [{ scale: logoScale }], opacity: logoOp }}>
          <Text style={styles.logoTitle}>⚔️ BATTLE PUZZLE</Text>
          <Text style={styles.logoSub}>던전을 정복하라!</Text>
        </Animated.View>
      </View>

      {/* Bottom content area */}
      <View style={[styles.contentArea, { paddingBottom: botPad + 12 }]}>
        {/* Wave decoration */}
        <View style={styles.waveBar} />
        <Text style={styles.contentTitle}>콘텐츠</Text>
        <View style={styles.navRow}>
          {NAV_ITEMS.map((item) => {
            let onPress: (() => void) | undefined;
            if (item.label === "전투") onPress = () => router.push("/dungeons");
            if (item.label === "도감") onPress = () => router.push("/codex" as any);
            return (
              <NavButton
                key={item.label}
                icon={item.icon}
                label={item.label}
                active={!!onPress}
                onPress={onPress}
              />
            );
          })}
        </View>
      </View>

      <MenuModal visible={showMenu} onClose={() => setShowMenu(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topRight: {
    position: "absolute",
    top: Platform.OS === "web" ? 48 : 52,
    right: 16,
    gap: 8,
    zIndex: 10,
  },
  iconBtn: {
    width: 42, height: 42,
    backgroundColor: "rgba(255,255,255,0.9)",
    borderRadius: 12,
    alignItems: "center", justifyContent: "center",
    borderWidth: 1.5, borderColor: "rgba(0,0,0,0.08)",
    shadowColor: "#000", shadowRadius: 6, shadowOpacity: 0.12, elevation: 4,
  },
  iconBtnText: { fontSize: 20 },
  centerArea: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  logoTitle: {
    fontSize: 32, fontWeight: "900", color: "#1A1A3E",
    textAlign: "center", letterSpacing: 2,
    textShadowColor: "rgba(255,255,255,0.9)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  logoSub: {
    fontSize: 14, fontWeight: "700", color: "#445577",
    textAlign: "center", marginTop: 6, letterSpacing: 0.8,
  },
  contentArea: {
    backgroundColor: "rgba(255,255,255,0.97)",
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
    paddingTop: 10, paddingHorizontal: 14, paddingBottom: 24, gap: 10,
    shadowColor: "#000", shadowRadius: 12, shadowOpacity: 0.14, elevation: 8,
  },
  waveBar: {
    width: 40, height: 4, borderRadius: 2,
    backgroundColor: "#CCD0E8",
    alignSelf: "center", marginBottom: 2,
  },
  contentTitle: {
    fontSize: 12, fontWeight: "700", color: "#889AAA",
    letterSpacing: 1, textAlign: "center",
  },
  navRow: { flexDirection: "row", gap: 8 },
});
