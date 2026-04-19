import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { BossAnimState } from "@/context/GameContext";

// ─── Pixel palette ─────────────────────────────────────────────────────────

const P: Record<number, string | null> = {
  0: null,
  1: "#0F0F23",   // outline
  2: "#3B0764",   // deep dark purple
  3: "#581C87",   // dark purple body
  4: "#7C3AED",   // mid purple
  5: "#A78BFA",   // highlight
  6: "#F59E0B",   // golden eyes
  7: "#FEF9C3",   // eye shine
  8: "#DC2626",   // red mouth
  9: "#F3F4F6",   // white teeth
};

const SZ = 4; // dp per pixel

// ─── 16×22 Boss pixel art: "Demon Lord" ──────────────────────────────────

const ART: number[][] = [
  [0,0,0,1,0,0,0,0,0,0,0,0,1,0,0,0],  //  0 horn tip
  [0,0,1,2,1,0,0,0,0,0,0,1,2,1,0,0],  //  1 horns
  [0,1,2,2,2,1,0,0,0,0,1,2,2,2,1,0],  //  2
  [0,1,2,2,2,2,1,0,0,1,2,2,2,2,1,0],  //  3 horn base
  [1,1,1,1,3,3,3,1,1,3,3,3,1,1,1,1],  //  4 head crown
  [1,3,3,3,3,3,3,3,3,3,3,3,3,3,3,1],  //  5 forehead
  [1,3,3,3,3,3,3,3,3,3,3,3,3,3,3,1],  //  6
  [1,3,1,1,6,6,1,3,3,1,6,6,1,1,3,1],  //  7 eye socket
  [1,3,1,6,6,7,1,3,3,1,6,7,6,1,3,1],  //  8 eyes + highlight
  [1,3,1,1,1,1,3,3,3,3,1,1,1,1,3,1],  //  9 under eyes
  [1,3,3,3,3,3,3,3,3,3,3,3,3,3,3,1],  // 10 cheeks
  [1,3,3,3,1,3,3,3,3,3,3,1,3,3,3,1],  // 11 nostrils
  [1,3,3,3,3,8,8,8,8,8,8,3,3,3,3,1],  // 12 mouth open
  [1,3,1,9,1,8,8,8,8,8,1,9,1,3,3,1],  // 13 fangs top
  [1,1,1,1,1,1,8,8,8,1,1,1,1,1,1,1],  // 14 chin
  [0,1,2,3,3,3,3,3,3,3,3,3,2,1,0,0],  // 15 neck
  [0,1,3,3,3,3,3,3,3,3,3,3,3,1,0,0],  // 16
  [1,3,3,4,5,4,3,3,3,3,4,5,4,3,3,1],  // 17 chest armor
  [1,3,4,5,5,4,4,3,3,4,4,5,5,4,3,1],  // 18
  [1,3,3,4,4,3,3,3,3,3,3,4,4,3,3,1],  // 19
  [0,1,3,3,3,3,3,3,3,3,3,3,3,1,0,0],  // 20
  [0,1,1,3,3,3,3,3,3,3,3,3,1,1,0,0],  // 21 body bottom
];

// ─── Hit tint overlay (same shape, red tint) ──────────────────────────────

function PixelRow({
  row,
  hitOpacity,
}: {
  row: number[];
  hitOpacity: Animated.Value;
}) {
  return (
    <View style={{ flexDirection: "row" }}>
      {row.map((code, i) => {
        const base = P[code];
        return (
          <View
            key={i}
            style={{
              width: SZ,
              height: SZ,
              backgroundColor: base ?? "transparent",
            }}
          >
            {base && (
              <Animated.View
                style={{
                  ...StyleSheet.absoluteFillObject,
                  backgroundColor: "#FF2222",
                  opacity: hitOpacity,
                }}
              />
            )}
          </View>
        );
      })}
    </View>
  );
}

// ─── Main PixelBoss ────────────────────────────────────────────────────────

export default function PixelBoss({ bossAnim }: { bossAnim: BossAnimState }) {
  const breathY  = useRef(new Animated.Value(0)).current;
  const shakeX   = useRef(new Animated.Value(0)).current;
  const attackY  = useRef(new Animated.Value(0)).current;
  const hitFlash = useRef(new Animated.Value(0)).current;

  // Idle breathing loop
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathY, { toValue: -3, duration: 1100, useNativeDriver: true }),
        Animated.timing(breathY, { toValue:  3, duration: 1100, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);

  // Hit reaction
  useEffect(() => {
    if (bossAnim === "hit") {
      Animated.parallel([
        Animated.sequence([
          Animated.timing(hitFlash, { toValue: 0.6, duration: 50,  useNativeDriver: true }),
          Animated.timing(hitFlash, { toValue: 0.3, duration: 100, useNativeDriver: true }),
          Animated.timing(hitFlash, { toValue: 0,   duration: 300, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.timing(shakeX, { toValue:  6, duration: 50, useNativeDriver: true }),
          Animated.timing(shakeX, { toValue: -6, duration: 50, useNativeDriver: true }),
          Animated.timing(shakeX, { toValue:  4, duration: 50, useNativeDriver: true }),
          Animated.timing(shakeX, { toValue:  0, duration: 60, useNativeDriver: true }),
        ]),
      ]).start();
    }
  }, [bossAnim]);

  // Attack lunge
  useEffect(() => {
    if (bossAnim === "attack") {
      Animated.sequence([
        Animated.timing(attackY, { toValue: 14, duration: 100, useNativeDriver: true }),
        Animated.timing(attackY, { toValue:  0, duration: 350, useNativeDriver: true }),
      ]).start();
    }
  }, [bossAnim]);

  return (
    <Animated.View
      style={{
        transform: [
          { translateY: Animated.add(breathY, attackY) },
          { translateX: shakeX },
        ],
      }}
    >
      {ART.map((row, ri) => (
        <PixelRow key={ri} row={row} hitOpacity={hitFlash} />
      ))}
    </Animated.View>
  );
}
