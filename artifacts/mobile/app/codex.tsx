import React, { useMemo } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useGame } from "@/context/GameContext";
import { sortByGradeThenName, type UnitData, type UnitGrade } from "@/data/units";

const GRADE_ORDER: UnitGrade[] = ["SSR", "SR", "R"];
const GRADE_COLORS: Record<UnitGrade, string> = {
  SSR: "#F59E0B",
  SR: "#7C3AED",
  R: "#64748B",
};

function UnitCard({ unit }: { unit: UnitData }) {
  return (
    <View style={styles.card}>
      <View style={[styles.gradeBadge, { backgroundColor: GRADE_COLORS[unit.grade] }]}>
        <Text style={styles.gradeBadgeText}>{unit.grade}</Text>
      </View>
      <View style={[styles.thumb, { backgroundColor: unit.color }]}>
        <Text style={styles.thumbText}>{unit.name.slice(0, 2).toUpperCase()}</Text>
      </View>
      <Text style={styles.unitName} numberOfLines={1}>
        {unit.name}
      </Text>
    </View>
  );
}

export default function CodexScreen() {
  const insets = useSafeAreaInsets();
  const { ownedUnits } = useGame();

  const grouped = useMemo(() => {
    const sorted = [...ownedUnits].sort(sortByGradeThenName);
    const sections: Record<UnitGrade, UnitData[]> = { SSR: [], SR: [], R: [] };
    sorted.forEach((u) => sections[u.grade].push(u));
    return sections;
  }, [ownedUnits]);

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>← 뒤로</Text>
        </TouchableOpacity>
        <Text style={styles.title}>캐릭터 도감</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {GRADE_ORDER.map((grade) => {
          const units = grouped[grade];
          if (!units.length) return null;
          return (
            <View key={grade} style={styles.section}>
              <Text style={[styles.sectionTitle, { color: GRADE_COLORS[grade] }]}>
                {grade} ({units.length})
              </Text>
              <View style={styles.grid}>
                {units.map((unit, idx) => (
                  <UnitCard key={`${unit.id}-${idx}`} unit={unit} />
                ))}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0F172A" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    marginBottom: 10,
    gap: 10,
  },
  backBtn: { backgroundColor: "#1E293B", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  backBtnText: { color: "#E2E8F0", fontWeight: "700" },
  title: { color: "#fff", fontSize: 22, fontWeight: "900" },
  content: { paddingHorizontal: 10, paddingBottom: 24, gap: 14 },
  section: { gap: 8 },
  sectionTitle: { fontSize: 16, fontWeight: "900" },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  card: {
    width: "23%",
    minWidth: 74,
    backgroundColor: "#1E293B",
    borderRadius: 10,
    padding: 6,
    alignItems: "center",
    position: "relative",
  },
  gradeBadge: {
    position: "absolute",
    top: 4,
    right: 4,
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 2,
    zIndex: 2,
  },
  gradeBadgeText: { color: "#fff", fontSize: 9, fontWeight: "900" },
  thumb: {
    marginTop: 4,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  thumbText: { color: "#fff", fontWeight: "900" },
  unitName: {
    marginTop: 6,
    color: "#E2E8F0",
    fontSize: 11,
    fontWeight: "700",
    width: "100%",
    textAlign: "center",
  },
});
