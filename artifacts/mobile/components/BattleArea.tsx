import React, { useEffect, useRef } from "react";
import {
  Animated,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { useGame } from "@/context/GameContext";

function HpBar({ current, max, color, label }: {
  current: number; max: number; color: string; label: string;
}) {
  const pct = Math.max(0, Math.min(1, current / max));
  const anim = useRef(new Animated.Value(pct)).current;
  useEffect(() => {
    Animated.timing(anim, { toValue: pct, duration: 400, useNativeDriver: false }).start();
  }, [pct]);
  return (
    <View style={styles.hpRow}>
      <Text style={styles.hpLabel}>{label}</Text>
      <View style={styles.hpBg}>
        <Animated.View style={[styles.hpFill, {
          backgroundColor: color,
          width: anim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
        }]} />
      </View>
      <Text style={styles.hpNum}>{current}/{max}</Text>
    </View>
  );
}

function EnemyCard({ enemy }: { enemy: ReturnType<typeof useGame>["enemies"][0] }) {
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const prevHp = useRef(enemy.hp);

  useEffect(() => {
    if (enemy.hp < prevHp.current) {
      Animated.sequence([
        Animated.timing(shakeAnim, { toValue:  7, duration: 55, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: -7, duration: 55, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue:  4, duration: 55, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue:  0, duration: 55, useNativeDriver: true }),
      ]).start();
    }
    prevHp.current = enemy.hp;
  }, [enemy.hp]);

  const isDead = enemy.hp <= 0;

  return (
    <Animated.View style={[styles.enemyCard, {
      opacity: isDead ? 0.4 : 1,
      transform: [{ translateX: shakeAnim }],
    }]}>
      <Text style={styles.enemySprite}>{enemy.sprite}</Text>
      <View style={styles.enemyInfo}>
        <Text style={styles.enemyName}>{enemy.name}</Text>
        <HpBar current={enemy.hp} max={enemy.maxHp} color="#FF4455" label="HP" />
      </View>
      {isDead && (
        <View style={styles.deadBadge}>
          <Text style={styles.deadText}>DEFEATED</Text>
        </View>
      )}
    </Animated.View>
  );
}

export default function BattleArea() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { hero, enemies, score, turn, comboCount } = useGame();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  return (
    <View style={[styles.container, { backgroundColor: colors.battleBg, paddingTop: topPad + 6 }]}>
      {/* Top bar: score + turn + combo */}
      <View style={styles.topBar}>
        <View>
          <Text style={styles.statLabel}>SCORE</Text>
          <Text style={styles.statValue}>{score.toLocaleString()}</Text>
        </View>
        <View style={{ alignItems: "center" }}>
          <Text style={styles.statLabel}>TURN</Text>
          <Text style={styles.statValue}>{turn}</Text>
        </View>
        {comboCount > 1 && (
          <View style={styles.comboBadge}>
            <Text style={styles.comboText}>COMBO ×{comboCount}</Text>
          </View>
        )}
      </View>

      {/* Battle row */}
      <View style={styles.battleRow}>
        {/* Hero */}
        <View style={styles.heroBox}>
          <Text style={styles.heroSprite}>🧙</Text>
          <HpBar current={hero.hp}   max={hero.maxHp}   color={colors.playerHp} label="HP" />
          <HpBar current={hero.mana} max={hero.maxMana} color={colors.mana}     label="MP" />
        </View>

        {/* VS divider */}
        <View style={styles.vsDivider}>
          <Text style={styles.vsText}>VS</Text>
        </View>

        {/* Enemies */}
        <View style={styles.enemiesBox}>
          {enemies.map((e) => <EnemyCard key={e.id} enemy={e} />)}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 12,
    paddingBottom: 4,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  statLabel: {
    fontSize: 10,
    color: "#AAAACC",
    fontWeight: "700",
    letterSpacing: 1.5,
  },
  statValue: {
    fontSize: 20,
    color: "#1A1A2E",
    fontWeight: "800",
  },
  comboBadge: {
    backgroundColor: "#9575CD",
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  comboText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 12,
  },
  battleRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  heroBox: {
    width: 90,
    alignItems: "center",
    justifyContent: "center",
  },
  heroSprite: {
    fontSize: 46,
    marginBottom: 6,
  },
  vsDivider: {
    alignItems: "center",
    justifyContent: "center",
    width: 24,
  },
  vsText: {
    color: "#BBBBCC",
    fontWeight: "900",
    fontSize: 11,
    letterSpacing: 1,
  },
  enemiesBox: {
    flex: 1,
    gap: 7,
    justifyContent: "center",
  },
  enemyCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: "#E4E6F0",
    gap: 8,
    position: "relative",
  },
  enemySprite: {
    fontSize: 28,
  },
  enemyInfo: {
    flex: 1,
    gap: 3,
  },
  enemyName: {
    color: "#1A1A2E",
    fontWeight: "700",
    fontSize: 12,
  },
  hpRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  hpLabel: {
    fontSize: 9,
    color: "#AAAACC",
    width: 16,
    fontWeight: "700",
  },
  hpBg: {
    flex: 1,
    height: 7,
    backgroundColor: "#EEF0F8",
    borderRadius: 4,
    overflow: "hidden",
  },
  hpFill: {
    height: "100%",
    borderRadius: 4,
  },
  hpNum: {
    fontSize: 9,
    color: "#AAAACC",
    width: 38,
    textAlign: "right",
  },
  deadBadge: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255,255,255,0.75)",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  deadText: {
    color: "#FF4455",
    fontWeight: "800",
    fontSize: 11,
    letterSpacing: 2,
  },
});
