import React, { useMemo, useState } from "react";
import { ActivityIndicator, Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useGame } from "@/context/GameContext";
import { SUMMON_COST_SINGLE, SUMMON_COST_TEN, type UnitData } from "@/data/units";

function ResultCard({ unit }: { unit: UnitData }) {
  return (
    <View style={styles.resultCard}>
      <View style={[styles.gradeBadge, { backgroundColor: unit.grade === "SSR" ? "#F59E0B" : unit.grade === "SR" ? "#7C3AED" : "#64748B" }]}>
        <Text style={styles.gradeBadgeText}>{unit.grade}</Text>
      </View>
      <View style={[styles.resultThumb, { backgroundColor: unit.color }]}>
        <Text style={styles.resultThumbText}>{unit.name.slice(0, 2).toUpperCase()}</Text>
      </View>
      <Text style={styles.resultName}>{unit.name}</Text>
    </View>
  );
}

export default function SummonScreen() {
  const insets = useSafeAreaInsets();
  const { crystals, summonUnits } = useGame();
  const [rolling, setRolling] = useState(false);
  const [results, setResults] = useState<UnitData[]>([]);
  const [error, setError] = useState<string | null>(null);

  const canSingle = useMemo(() => crystals >= SUMMON_COST_SINGLE, [crystals]);
  const canTen = useMemo(() => crystals >= SUMMON_COST_TEN, [crystals]);

  const runSummon = (count: 1 | 10) => {
    setError(null);
    setRolling(true);
    setResults([]);
    setTimeout(() => {
      const rolled = summonUnits(count);
      if (!rolled) {
        setError("크리스탈이 부족합니다.");
        setRolling(false);
        return;
      }
      setResults(rolled);
      setRolling(false);
    }, 1300);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>← 뒤로</Text>
        </TouchableOpacity>
        <Text style={styles.title}>소환</Text>
        <Text style={styles.crystal}>💎 {crystals.toLocaleString()}</Text>
      </View>

      <View style={styles.stage}>
        {!results.length ? (
          <Text style={styles.stageHint}>원하는 소환을 선택하세요</Text>
        ) : results.length === 1 ? (
          <View style={styles.singleWrap}>
            <ResultCard unit={results[0]} />
          </View>
        ) : (
          <View style={styles.tenGrid}>
            {results.map((unit, idx) => (
              <ResultCard key={`${unit.id}-${idx}`} unit={unit} />
            ))}
          </View>
        )}
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.summonBtn, !canSingle && styles.summonBtnDisabled]}
          onPress={() => runSummon(1)}
          disabled={!canSingle}
        >
          <Text style={styles.summonBtnText}>1회 소환 (160)</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.summonBtn, styles.tenBtn, !canTen && styles.summonBtnDisabled]}
          onPress={() => runSummon(10)}
          disabled={!canTen}
        >
          <Text style={styles.summonBtnText}>10회 소환 (1,600)</Text>
        </TouchableOpacity>
      </View>

      <Modal visible={rolling} transparent animationType="fade">
        <View style={styles.rollOverlay}>
          <View style={styles.rollCard}>
            <ActivityIndicator size="large" color="#F59E0B" />
            <Text style={styles.rollText}>가챠 연출 재생 중...</Text>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0B1020" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
  },
  backBtn: { backgroundColor: "#1E293B", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  backBtnText: { color: "#E2E8F0", fontWeight: "700" },
  title: { color: "#fff", fontSize: 24, fontWeight: "900" },
  crystal: { color: "#FDE68A", fontSize: 15, fontWeight: "900" },
  stage: {
    flex: 1,
    margin: 12,
    borderRadius: 18,
    backgroundColor: "#1E1B4B",
    borderWidth: 1,
    borderColor: "#3730A3",
    alignItems: "center",
    justifyContent: "center",
    padding: 14,
  },
  stageHint: { color: "#C7D2FE", fontSize: 16, fontWeight: "700" },
  singleWrap: { alignItems: "center", justifyContent: "center" },
  tenGrid: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "center",
  },
  resultCard: {
    width: 92,
    backgroundColor: "#111827",
    borderRadius: 10,
    padding: 8,
    alignItems: "center",
  },
  gradeBadge: {
    alignSelf: "flex-end",
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 2,
    marginBottom: 6,
  },
  gradeBadgeText: { color: "#fff", fontSize: 9, fontWeight: "900" },
  resultThumb: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
  },
  resultThumbText: { color: "#fff", fontWeight: "900" },
  resultName: { color: "#E5E7EB", marginTop: 6, fontSize: 11, fontWeight: "700" },
  footer: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 12,
    paddingBottom: 18,
  },
  summonBtn: {
    flex: 1,
    backgroundColor: "#EA580C",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  tenBtn: { backgroundColor: "#D97706" },
  summonBtnDisabled: { backgroundColor: "#6B7280" },
  summonBtnText: { color: "#fff", fontWeight: "900", fontSize: 14 },
  errorText: { color: "#FCA5A5", fontWeight: "700", textAlign: "center", marginBottom: 8 },
  rollOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  rollCard: {
    backgroundColor: "#111827",
    paddingHorizontal: 26,
    paddingVertical: 22,
    borderRadius: 14,
    alignItems: "center",
    gap: 10,
  },
  rollText: { color: "#F9FAFB", fontWeight: "700" },
});
