import React, { useEffect, useRef } from "react";
import {
  Animated,
  Dimensions,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { useGame } from "@/context/GameContext";

const { width: SCREEN_W } = Dimensions.get("window");

function HpBar({
  current,
  max,
  color,
  label,
}: {
  current: number;
  max: number;
  color: string;
  label: string;
}) {
  const pct = Math.max(0, Math.min(1, current / max));
  const animated = useRef(new Animated.Value(pct)).current;
  useEffect(() => {
    Animated.timing(animated, {
      toValue: pct,
      duration: 400,
      useNativeDriver: false,
    }).start();
  }, [pct]);

  return (
    <View style={styles.hpRow}>
      <Text style={styles.hpLabel}>{label}</Text>
      <View style={styles.hpBg}>
        <Animated.View
          style={[
            styles.hpFill,
            {
              backgroundColor: color,
              width: animated.interpolate({
                inputRange: [0, 1],
                outputRange: ["0%", "100%"],
              }),
            },
          ]}
        />
      </View>
      <Text style={styles.hpText}>
        {current}/{max}
      </Text>
    </View>
  );
}

function EnemyCard({ enemy }: { enemy: ReturnType<typeof useGame>["enemies"][0] }) {
  const colors = useColors();
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const prevHp = useRef(enemy.hp);

  useEffect(() => {
    if (enemy.hp < prevHp.current) {
      Animated.sequence([
        Animated.timing(shakeAnim, { toValue: 8, duration: 60, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: -8, duration: 60, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: 6, duration: 60, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: 0, duration: 60, useNativeDriver: true }),
      ]).start();
    }
    prevHp.current = enemy.hp;
  }, [enemy.hp]);

  const isDead = enemy.hp <= 0;

  return (
    <Animated.View
      style={[
        styles.enemyCard,
        { backgroundColor: colors.card, opacity: isDead ? 0.35 : 1, transform: [{ translateX: shakeAnim }] },
      ]}
    >
      <Text style={[styles.enemySprite, { opacity: isDead ? 0.4 : 1 }]}>{enemy.sprite}</Text>
      <Text style={styles.enemyName}>{enemy.name}</Text>
      <HpBar
        current={enemy.hp}
        max={enemy.maxHp}
        color={colors.enemyHp}
        label="HP"
      />
      {isDead && (
        <View style={styles.deadOverlay}>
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
  const isWeb = Platform.OS === "web";
  const topPad = isWeb ? 67 : insets.top;

  return (
    <View style={[styles.container, { backgroundColor: colors.battleBg, paddingTop: topPad + 8 }]}>
      <View style={styles.topRow}>
        <View>
          <Text style={styles.scoreLabel}>SCORE</Text>
          <Text style={styles.scoreValue}>{score.toLocaleString()}</Text>
        </View>
        <View style={{ alignItems: "center" }}>
          <Text style={styles.turnLabel}>TURN</Text>
          <Text style={styles.turnValue}>{turn}</Text>
        </View>
        {comboCount > 1 && (
          <View style={styles.comboBadge}>
            <Text style={styles.comboText}>COMBO x{comboCount}</Text>
          </View>
        )}
      </View>

      <View style={styles.heroRow}>
        <View style={styles.heroBox}>
          <Text style={styles.heroSprite}>🧙</Text>
          <HpBar
            current={hero.hp}
            max={hero.maxHp}
            color={colors.playerHp}
            label="HP"
          />
          <HpBar
            current={hero.mana}
            max={hero.maxMana}
            color={colors.mana}
            label="MP"
          />
        </View>

        <View style={styles.enemiesBox}>
          {enemies.map((enemy) => (
            <EnemyCard key={enemy.id} enemy={enemy} />
          ))}
        </View>
      </View>

      {hero.hp <= 0 && (
        <View style={styles.gameOverOverlay}>
          <Text style={styles.gameOverText}>GAME OVER</Text>
        </View>
      )}
      {enemies.every((e) => e.hp <= 0) && (
        <View style={styles.victoryOverlay}>
          <Text style={styles.victoryText}>VICTORY!</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 12,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  scoreLabel: {
    fontSize: 10,
    color: "#7070A0",
    fontWeight: "700",
    letterSpacing: 1.5,
  },
  scoreValue: {
    fontSize: 22,
    color: "#E8E8F0",
    fontWeight: "800",
  },
  turnLabel: {
    fontSize: 10,
    color: "#7070A0",
    fontWeight: "700",
    letterSpacing: 1.5,
  },
  turnValue: {
    fontSize: 22,
    color: "#E8E8F0",
    fontWeight: "800",
  },
  comboBadge: {
    backgroundColor: "#9B6DFF",
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  comboText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 13,
  },
  heroRow: {
    flexDirection: "row",
    flex: 1,
    gap: 10,
  },
  heroBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  heroSprite: {
    fontSize: 52,
    marginBottom: 8,
  },
  enemiesBox: {
    flex: 2,
    gap: 8,
    justifyContent: "center",
  },
  enemyCard: {
    borderRadius: 10,
    padding: 8,
    position: "relative",
  },
  enemySprite: {
    fontSize: 30,
    textAlign: "center",
    marginBottom: 4,
  },
  enemyName: {
    color: "#E8E8F0",
    fontWeight: "700",
    fontSize: 12,
    marginBottom: 4,
    textAlign: "center",
  },
  hpRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 3,
  },
  hpLabel: {
    fontSize: 9,
    color: "#7070A0",
    width: 18,
    fontWeight: "700",
  },
  hpBg: {
    flex: 1,
    height: 8,
    backgroundColor: "#1A1A2E",
    borderRadius: 4,
    overflow: "hidden",
  },
  hpFill: {
    height: "100%",
    borderRadius: 4,
  },
  hpText: {
    fontSize: 9,
    color: "#7070A0",
    width: 40,
    textAlign: "right",
  },
  deadOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.5)",
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  deadText: {
    color: "#FF4444",
    fontWeight: "800",
    fontSize: 12,
    letterSpacing: 2,
  },
  gameOverOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.8)",
    alignItems: "center",
    justifyContent: "center",
  },
  gameOverText: {
    color: "#FF4444",
    fontSize: 40,
    fontWeight: "900",
    letterSpacing: 4,
  },
  victoryOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.7)",
    alignItems: "center",
    justifyContent: "center",
  },
  victoryText: {
    color: "#FFD700",
    fontSize: 40,
    fontWeight: "900",
    letterSpacing: 4,
  },
});
