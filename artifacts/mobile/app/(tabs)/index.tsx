// app/(tabs)/index.tsx
import React from "react";
import { SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { useGame } from "../../context/GameContext";

export default function MainHomeScreen() {
  const router = useRouter();
  const { boss, allies, score, crystals, addCrystals } = useGame();
  const aliveCount = allies.filter((a) => a.hp > 0).length;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>CODE BREAKER</Text>
        <Text style={styles.subtitle}>HOME</Text>
      </View>

      <View style={styles.statsCard}>
        <View style={styles.crystalRow}>
          <Text style={styles.crystalText}>💎 크리스탈: {crystals.toLocaleString()}</Text>
          <TouchableOpacity
            style={styles.cheatButton}
            onPress={() => addCrystals(1000)}
            activeOpacity={0.85}
          >
            <Text style={styles.cheatButtonText}>+1000</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.statsText}>파티 생존: {aliveCount}/{allies.length}</Text>
        <Text style={styles.statsText}>
          보스 체력: {boss.hp.toLocaleString()} / {boss.maxHp.toLocaleString()}
        </Text>
        <Text style={styles.statsText}>현재 점수: {score.toLocaleString()}</Text>
      </View>

      <View style={styles.menuContainer}>
        <TouchableOpacity style={styles.button} onPress={() => router.push("/battle-ready")}>
          <Text style={styles.buttonText}>던전 입장</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.button, styles.codexButton]} onPress={() => router.push("/codex")}>
          <Text style={styles.buttonText}>캐릭터 도감</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.button, styles.summonButton]} onPress={() => router.push("/summon")}>
          <Text style={styles.buttonText}>소환</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#141827", padding: 20 },
  header: { alignItems: "center", marginVertical: 30 },
  title: { fontSize: 32, fontWeight: "bold", color: "#fff", letterSpacing: 2 },
  subtitle: { fontSize: 14, color: "#9CA3AF", marginTop: 5 },
  statsCard: {
    backgroundColor: "#21293C",
    padding: 16,
    borderRadius: 15,
    marginBottom: 24,
    gap: 6,
  },
  crystalRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 },
  crystalText: { color: "#FDE68A", fontSize: 18, fontWeight: "900" },
  cheatButton: {
    backgroundColor: "#10B981",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  cheatButtonText: { color: "#fff", fontSize: 12, fontWeight: "900" },
  statsText: { color: "#E5E7EB", fontSize: 15 },
  menuContainer: { gap: 15 },
  button: {
    backgroundColor: "#2563EB",
    padding: 18,
    borderRadius: 10,
    alignItems: "center",
  },
  codexButton: { backgroundColor: "#6D28D9" },
  summonButton: { backgroundColor: "#EA580C" },
  buttonText: { color: "#fff", fontSize: 18, fontWeight: "bold" },
});