import React, { useState } from "react";
import {
  Dimensions,
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const { width: W, height: H } = Dimensions.get("window");
const BG_IMAGE = require("@/assets/images/home_bg.png");

const CARD_W = Math.min(W * 0.62, 240);
const CARD_H = Math.min(CARD_W * 1.3, H * 0.52);

interface Dungeon {
  id: number;
  name: string;
  subtitle: string;
  difficulty: number;
  unlocked: boolean;
  gradientTop: string;
  gradientBot: string;
  icon: string;
}

const DUNGEONS: Dungeon[] = [
  { id: 1,  name: "입문의 동굴",     subtitle: "Beginner's Cave",   difficulty: 1, unlocked: true,  gradientTop: "#22C55E", gradientBot: "#16A34A", icon: "🌿" },
  { id: 2,  name: "어둠의 숲",       subtitle: "Dark Forest",       difficulty: 2, unlocked: false, gradientTop: "#1E293B", gradientBot: "#0F172A", icon: "🌲" },
  { id: 3,  name: "불꽃의 사막",     subtitle: "Fire Desert",       difficulty: 3, unlocked: false, gradientTop: "#F97316", gradientBot: "#EA580C", icon: "🔥" },
  { id: 4,  name: "얼음 왕국",       subtitle: "Ice Kingdom",       difficulty: 3, unlocked: false, gradientTop: "#38BDF8", gradientBot: "#0EA5E9", icon: "❄️" },
  { id: 5,  name: "전기 폭풍",       subtitle: "Electric Storm",    difficulty: 4, unlocked: false, gradientTop: "#FDE047", gradientBot: "#EAB308", icon: "⚡" },
  { id: 6,  name: "심해의 성",       subtitle: "Deep Sea Castle",   difficulty: 4, unlocked: false, gradientTop: "#1D4ED8", gradientBot: "#1E40AF", icon: "🏰" },
  { id: 7,  name: "용의 둥지",       subtitle: "Dragon's Nest",     difficulty: 5, unlocked: false, gradientTop: "#DC2626", gradientBot: "#B91C1C", icon: "🐉" },
  { id: 8,  name: "마왕의 탑",       subtitle: "Dark Lord's Tower", difficulty: 5, unlocked: false, gradientTop: "#7C3AED", gradientBot: "#6D28D9", icon: "🗼" },
  { id: 9,  name: "신들의 전쟁터",   subtitle: "Gods' Battlefield", difficulty: 6, unlocked: false, gradientTop: "#D97706", gradientBot: "#B45309", icon: "⚔️" },
  { id: 10, name: "절대 심연",       subtitle: "Absolute Abyss",    difficulty: 6, unlocked: false, gradientTop: "#111827", gradientBot: "#030712", icon: "🌑" },
];

function StarRow({ count, max = 6 }: { count: number; max?: number }) {
  return (
    <View style={{ flexDirection: "row", gap: 3 }}>
      {Array.from({ length: max }, (_, i) => (
        <Text key={i} style={{ fontSize: 11, opacity: i < count ? 1 : 0.25 }}>★</Text>
      ))}
    </View>
  );
}

function DungeonCard({ dungeon, onPress }: { dungeon: Dungeon; onPress: () => void }) {
  return (
    <TouchableOpacity
      style={styles.card}
      onPress={dungeon.unlocked ? onPress : undefined}
      activeOpacity={dungeon.unlocked ? 0.85 : 1}
    >
      {/* Gradient bg */}
      <View style={[styles.cardBg, { backgroundColor: dungeon.gradientTop }]}>
        <View style={[styles.cardBgBottom, { backgroundColor: dungeon.gradientBot }]} />
        {/* Large icon */}
        <Text style={styles.cardBigIcon}>{dungeon.icon}</Text>
        {/* Dungeon number badge */}
        <View style={styles.cardBadge}>
          <Text style={styles.cardBadgeTxt}>#{dungeon.id}</Text>
        </View>
      </View>

      {/* Info section */}
      <View style={styles.cardInfo}>
        <Text style={styles.cardName} numberOfLines={1}>{dungeon.name}</Text>
        <Text style={styles.cardSub} numberOfLines={1}>{dungeon.subtitle}</Text>
        <StarRow count={dungeon.difficulty} />
      </View>

      {/* Locked overlay */}
      {!dungeon.unlocked && (
        <View style={styles.lockedOverlay}>
          <Text style={styles.lockIcon}>🔒</Text>
          <Text style={styles.lockText}>잠김</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

// ─── Confirm Modal ────────────────────────────────────────────────────────────

function ConfirmModal({ dungeon, onConfirm, onClose }: {
  dungeon: Dungeon;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={modalStyles.overlay}>
        <View style={modalStyles.card}>
          <Text style={modalStyles.cardIcon}>{dungeon.icon}</Text>
          <Text style={modalStyles.title}>{dungeon.name}</Text>
          <Text style={modalStyles.sub}>{dungeon.subtitle}</Text>
          <View style={modalStyles.starRow}>
            <Text style={modalStyles.diffLabel}>난이도</Text>
            <StarRow count={dungeon.difficulty} />
          </View>
          <Text style={modalStyles.message}>이 던전에 입장하시겠습니까?</Text>
          <View style={modalStyles.btnRow}>
            <TouchableOpacity style={modalStyles.closeBtn} onPress={onClose} activeOpacity={0.8}>
              <Text style={modalStyles.closeBtnTxt}>닫기</Text>
            </TouchableOpacity>
            <TouchableOpacity style={modalStyles.enterBtn} onPress={onConfirm} activeOpacity={0.8}>
              <Text style={modalStyles.enterBtnTxt}>입장 →</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const modalStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "center", alignItems: "center", padding: 24 },
  card: { width: "100%", maxWidth: 320, backgroundColor: "#FFF", borderRadius: 24, padding: 24, alignItems: "center", gap: 8 },
  cardIcon: { fontSize: 52 },
  title: { fontSize: 20, fontWeight: "900", color: "#1A1A3E" },
  sub: { fontSize: 12, color: "#7788AA", fontWeight: "600" },
  starRow: { flexDirection: "row", alignItems: "center", gap: 8, marginVertical: 4 },
  diffLabel: { fontSize: 12, fontWeight: "700", color: "#556677" },
  message: { fontSize: 14, color: "#445566", textAlign: "center", marginTop: 8 },
  btnRow: { flexDirection: "row", gap: 10, marginTop: 8, width: "100%" },
  closeBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, backgroundColor: "#F0F2F8", alignItems: "center" },
  closeBtnTxt: { fontWeight: "700", color: "#556677", fontSize: 14 },
  enterBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, backgroundColor: "#6C3AED", alignItems: "center" },
  enterBtnTxt: { fontWeight: "900", color: "#FFFFFF", fontSize: 14 },
});

// ─── Dungeon List ─────────────────────────────────────────────────────────────

export default function DungeonsScreen() {
  const insets = useSafeAreaInsets();
  const [selectedDungeon, setSelectedDungeon] = useState<Dungeon | null>(null);
  const topPad = Platform.OS === "web" ? 44 : insets.top;
  const botPad = Platform.OS === "web" ? 20 : insets.bottom;

  const handleEnter = () => {
    const dungeonId = selectedDungeon?.id;
    setSelectedDungeon(null);
    if (dungeonId) router.push({ pathname: "/dungeon-move", params: { dungeonId: String(dungeonId) } });
  };

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <Image source={BG_IMAGE} style={StyleSheet.absoluteFill} resizeMode="cover" />
      {/* White blur layer on top for readability */}
      <View style={styles.bgDim} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} activeOpacity={0.8}>
          <Text style={styles.backBtnTxt}>← 홈</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>⚔️ 던전 선택</Text>
        <View style={{ width: 60 }} />
      </View>

      {/* Centered card section */}
      <View style={styles.cardSection}>
        <Text style={styles.subtitle}>던전을 선택하여 모험을 시작하세요!</Text>

        {/* Horizontal card list — scrollable */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          style={styles.scroll}
          decelerationRate="fast"
          snapToInterval={CARD_W + 16}
          snapToAlignment="center"
        >
          {DUNGEONS.map((d) => (
            <DungeonCard
              key={d.id}
              dungeon={d}
              onPress={() => setSelectedDungeon(d)}
            />
          ))}
        </ScrollView>

        <Text style={[styles.hint, { marginBottom: botPad + 8 }]}>
          {DUNGEONS.filter((d) => d.unlocked).length}/10 던전 해금됨
        </Text>
      </View>

      {selectedDungeon && (
        <ConfirmModal
          dungeon={selectedDungeon}
          onConfirm={handleEnter}
          onClose={() => setSelectedDungeon(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  bgDim: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(255,255,255,0.55)" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: {
    paddingHorizontal: 12, paddingVertical: 7,
    backgroundColor: "rgba(255,255,255,0.85)",
    borderRadius: 10, borderWidth: 1, borderColor: "rgba(0,0,0,0.08)",
  },
  backBtnTxt: { fontSize: 13, fontWeight: "700", color: "#2233AA" },
  headerTitle: { fontSize: 20, fontWeight: "900", color: "#1A1A3E" },
  cardSection: {
    flex: 1,
    justifyContent: "center",
    paddingTop: "8%",
    gap: 16,
  },
  subtitle: { textAlign: "center", fontSize: 13, color: "#556677", fontWeight: "600" },
  scroll: { height: CARD_H + 24, flexGrow: 0 },
  scrollContent: { paddingHorizontal: 28, gap: 16, alignItems: "center" },
  card: {
    width: CARD_W,
    height: CARD_H,
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: "#FFFFFF",
    elevation: 8,
    shadowColor: "#000",
    shadowRadius: 12,
    shadowOpacity: 0.18,
  },
  cardBg: {
    height: CARD_H * 0.62,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    overflow: "hidden",
  },
  cardBgBottom: {
    position: "absolute",
    bottom: 0, left: 0, right: 0,
    height: "40%",
    opacity: 0.7,
  },
  cardBigIcon: { fontSize: 72, opacity: 0.9 },
  cardBadge: {
    position: "absolute", top: 10, left: 10,
    backgroundColor: "rgba(0,0,0,0.35)",
    borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3,
  },
  cardBadgeTxt: { color: "#FFF", fontWeight: "800", fontSize: 11 },
  cardInfo: { padding: 14, gap: 5 },
  cardName: { fontSize: 16, fontWeight: "900", color: "#1A1A3E" },
  cardSub:  { fontSize: 11, color: "#7788AA", fontWeight: "600" },
  lockedOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.58)",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  lockIcon: { fontSize: 36 },
  lockText: { fontSize: 16, fontWeight: "900", color: "#FFFFFF", letterSpacing: 2 },
  hint: { textAlign: "center", fontSize: 12, color: "#7788AA", fontWeight: "600" },
});
