import React, { useMemo, useState } from "react";
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CSV_UNITS } from "@/data/battleCsvData";
import { useGame } from "@/context/GameContext";

export default function BattleReadyScreen() {
  const insets = useSafeAreaInsets();
  const { battleDeckUnitIds, setBattleDeck } = useGame();
  const [selected, setSelected] = useState<string[]>(battleDeckUnitIds);
  const [inspecting, setInspecting] = useState<number | null>(null);

  const sortedUnits = useMemo(() => [...CSV_UNITS].sort((a, b) => b.maxHp + b.atk - (a.maxHp + a.atk)), []);

  const togglePick = (unitId: string) => {
    setSelected((prev) => {
      if (prev.includes(unitId)) return prev.filter((id) => id !== unitId);
      if (prev.length >= 3) return prev;
      return [...prev, unitId];
    });
  };

  const pickedUnits = selected.map((id) => CSV_UNITS.find((u) => String(u.unitId) === id)).filter(Boolean);
  const inspectedUnit = inspecting ? CSV_UNITS.find((u) => u.unitId === inspecting) : null;

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>← 뒤로</Text>
        </TouchableOpacity>
        <Text style={styles.title}>전투 준비</Text>
      </View>

      <View style={styles.deckArea}>
        {[0, 1, 2].map((i) => {
          const u = pickedUnits[i];
          return (
            <View key={i} style={styles.deckSlot}>
              {u ? (
                <>
                  <Text style={styles.deckName}>{u.name}</Text>
                  <Text style={styles.deckStat}>ATK {u.atk}</Text>
                </>
              ) : (
                <Text style={styles.emptyText}>빈 슬롯</Text>
              )}
            </View>
          );
        })}
      </View>

      <ScrollView contentContainerStyle={styles.candidateWrap}>
        <Text style={styles.candidateTitle}>유닛 후보 (길게 터치: 상세)</Text>
        <View style={styles.grid}>
          {sortedUnits.map((u) => {
            const isPicked = selected.includes(String(u.unitId));
            return (
              <TouchableOpacity
                key={u.unitId}
                style={[styles.unitCard, isPicked && styles.unitCardPicked]}
                onPress={() => togglePick(String(u.unitId))}
                onLongPress={() => setInspecting(u.unitId)}
                activeOpacity={0.85}
              >
                <Text style={styles.unitName}>{u.name}</Text>
                <Text style={styles.unitMeta}>{u.elementRaw}</Text>
                <Text style={styles.unitMeta}>HP {u.maxHp}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <TouchableOpacity
        style={[styles.readyBtn, selected.length < 3 && styles.readyBtnDisabled]}
        disabled={selected.length < 3}
        onPress={() => {
          setBattleDeck(selected);
          router.push("/dungeon-move");
        }}
      >
        <Text style={styles.readyBtnText}>준비 완료</Text>
      </TouchableOpacity>

      <Modal visible={!!inspecting} transparent animationType="fade" onRequestClose={() => setInspecting(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            {inspectedUnit ? (
              <>
                <Text style={styles.modalTitle}>{inspectedUnit.name}</Text>
                <Text style={styles.modalStat}>속성: {inspectedUnit.elementRaw}</Text>
                <Text style={styles.modalStat}>HP {inspectedUnit.maxHp}</Text>
                <Text style={styles.modalStat}>ATK {inspectedUnit.atk}</Text>
                <Text style={styles.modalStat}>DEF {inspectedUnit.def}</Text>
              </>
            ) : null}
            <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setInspecting(null)}>
              <Text style={styles.modalCloseBtnText}>닫기</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0F172A" },
  header: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, marginBottom: 10 },
  backBtn: { backgroundColor: "#1E293B", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  backBtnText: { color: "#E2E8F0", fontWeight: "700" },
  title: { color: "#fff", fontSize: 22, fontWeight: "900" },
  deckArea: { flexDirection: "row", gap: 8, paddingHorizontal: 12, marginBottom: 10 },
  deckSlot: { flex: 1, minHeight: 76, backgroundColor: "#1E293B", borderRadius: 10, padding: 8, justifyContent: "center" },
  emptyText: { color: "#94A3B8", textAlign: "center", fontWeight: "700" },
  deckName: { color: "#F8FAFC", fontWeight: "900" },
  deckStat: { color: "#CBD5E1", fontSize: 12, marginTop: 4 },
  candidateWrap: { paddingHorizontal: 12, paddingBottom: 80 },
  candidateTitle: { color: "#CBD5E1", marginBottom: 8, fontWeight: "700" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  unitCard: { width: "31%", backgroundColor: "#1E293B", borderRadius: 10, padding: 8, borderWidth: 1, borderColor: "#334155" },
  unitCardPicked: { borderColor: "#22C55E", backgroundColor: "#0B3A27" },
  unitName: { color: "#F8FAFC", fontWeight: "800", fontSize: 12 },
  unitMeta: { color: "#CBD5E1", fontSize: 11, marginTop: 2 },
  readyBtn: { position: "absolute", left: 12, right: 12, bottom: 12, backgroundColor: "#2563EB", borderRadius: 12, paddingVertical: 14, alignItems: "center" },
  readyBtnDisabled: { backgroundColor: "#64748B" },
  readyBtnText: { color: "#fff", fontWeight: "900", fontSize: 16 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center", padding: 24 },
  modalCard: { width: "100%", maxWidth: 340, backgroundColor: "#111827", borderRadius: 14, padding: 16, gap: 6 },
  modalTitle: { color: "#fff", fontSize: 18, fontWeight: "900", marginBottom: 4 },
  modalStat: { color: "#CBD5E1", fontSize: 14 },
  modalCloseBtn: { marginTop: 10, backgroundColor: "#2563EB", borderRadius: 10, paddingVertical: 10, alignItems: "center" },
  modalCloseBtnText: { color: "#fff", fontWeight: "900" },
});
