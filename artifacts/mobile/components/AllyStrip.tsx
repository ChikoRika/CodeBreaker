import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { useGame } from "@/context/GameContext";

const ALLIES = [
  { id: "mage",   sprite: "🧙", name: "마법사", color: "#9575CD", isHero: true },
  { id: "knight", sprite: "⚔️",  name: "기사",   color: "#EF6C00", isHero: false },
  { id: "archer", sprite: "🏹", name: "궁수",   color: "#0288D1", isHero: false },
];

function AllyAvatar({ ally, hp, maxHp, isActive }: {
  ally: typeof ALLIES[0];
  hp: number;
  maxHp: number;
  isActive: boolean;
}) {
  const hpPct = Math.max(0, Math.min(1, hp / maxHp));
  const hpAnim = useRef(new Animated.Value(hpPct)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(hpAnim, { toValue: hpPct, duration: 400, useNativeDriver: false }).start();
  }, [hpPct]);

  useEffect(() => {
    if (isActive) {
      const loop = Animated.loop(Animated.sequence([
        Animated.timing(glowAnim, { toValue: 1, duration: 900, useNativeDriver: false }),
        Animated.timing(glowAnim, { toValue: 0.3, duration: 900, useNativeDriver: false }),
      ]));
      loop.start();
      return () => loop.stop();
    }
    glowAnim.setValue(0);
  }, [isActive]);

  const isDead = hp <= 0;

  return (
    <View style={styles.allyWrap}>
      {/* Avatar circle */}
      <Animated.View style={[styles.avatarCircle, {
        borderColor: isActive
          ? glowAnim.interpolate({ inputRange: [0, 1], outputRange: ["#D0C8FF", ally.color] })
          : "#E0E4F0",
        borderWidth: isActive ? 2.5 : 1.5,
        opacity: isDead ? 0.38 : 1,
      }]}>
        <Text style={styles.avatarSprite}>{ally.sprite}</Text>
        {isDead && (
          <View style={styles.deadX}>
            <Text style={styles.deadXText}>✕</Text>
          </View>
        )}
      </Animated.View>

      {/* Name */}
      <Text style={[styles.allyName, {
        color: isActive ? ally.color : "#999AAA",
        fontWeight: isActive ? "700" : "500",
      }]}>{ally.name}</Text>

      {/* Mini HP bar */}
      <View style={styles.miniHpBg}>
        <Animated.View style={[styles.miniHpFill, {
          backgroundColor: isActive ? ally.color : "#BBBBCC",
          width: hpAnim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
        }]} />
      </View>
    </View>
  );
}

export default function AllyStrip() {
  const { hero } = useGame();

  return (
    <View style={styles.strip}>
      {ALLIES.map((ally) => {
        const hp    = ally.isHero ? hero.hp    : ally.id === "knight" ? 80 : 65;
        const maxHp = ally.isHero ? hero.maxHp : ally.id === "knight" ? 80 : 65;
        return (
          <AllyAvatar
            key={ally.id}
            ally={ally}
            hp={hp}
            maxHp={maxHp}
            isActive={ally.isHero}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    backgroundColor: "#FFFFFF",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#E4E6F0",
  },
  allyWrap: {
    alignItems: "center",
    gap: 3,
    flex: 1,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#F4F4FA",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    overflow: "hidden",
  },
  avatarSprite: {
    fontSize: 22,
  },
  deadX: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255,255,255,0.7)",
    alignItems: "center",
    justifyContent: "center",
  },
  deadXText: {
    color: "#FF4455",
    fontWeight: "900",
    fontSize: 18,
  },
  allyName: {
    fontSize: 10,
  },
  miniHpBg: {
    width: 48,
    height: 4,
    backgroundColor: "#EEF0F8",
    borderRadius: 2,
    overflow: "hidden",
  },
  miniHpFill: {
    height: "100%",
    borderRadius: 2,
  },
});
