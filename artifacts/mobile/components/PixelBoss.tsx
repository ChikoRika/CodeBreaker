import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { BossAnimState } from "@/context/GameContext";

const SZ = 4; // dp per pixel

// ─── Boss 0: Demon Lord (16×22 — original) ────────────────────────────────────

const P0: Record<number, string | null> = {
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

const ART0: number[][] = [
  [0,0,0,1,0,0,0,0,0,0,0,0,1,0,0,0],
  [0,0,1,2,1,0,0,0,0,0,0,1,2,1,0,0],
  [0,1,2,2,2,1,0,0,0,0,1,2,2,2,1,0],
  [0,1,2,2,2,2,1,0,0,1,2,2,2,2,1,0],
  [1,1,1,1,3,3,3,1,1,3,3,3,1,1,1,1],
  [1,3,3,3,3,3,3,3,3,3,3,3,3,3,3,1],
  [1,3,3,3,3,3,3,3,3,3,3,3,3,3,3,1],
  [1,3,1,1,6,6,1,3,3,1,6,6,1,1,3,1],
  [1,3,1,6,6,7,1,3,3,1,6,7,6,1,3,1],
  [1,3,1,1,1,1,3,3,3,3,1,1,1,1,3,1],
  [1,3,3,3,3,3,3,3,3,3,3,3,3,3,3,1],
  [1,3,3,3,1,3,3,3,3,3,3,1,3,3,3,1],
  [1,3,3,3,3,8,8,8,8,8,8,3,3,3,3,1],
  [1,3,1,9,1,8,8,8,8,8,1,9,1,3,3,1],
  [1,1,1,1,1,1,8,8,8,1,1,1,1,1,1,1],
  [0,1,2,3,3,3,3,3,3,3,3,3,2,1,0,0],
  [0,1,3,3,3,3,3,3,3,3,3,3,3,1,0,0],
  [1,3,3,4,5,4,3,3,3,3,4,5,4,3,3,1],
  [1,3,4,5,5,4,4,3,3,4,4,5,5,4,3,1],
  [1,3,3,4,4,3,3,3,3,3,3,4,4,3,3,1],
  [0,1,3,3,3,3,3,3,3,3,3,3,3,1,0,0],
  [0,1,1,3,3,3,3,3,3,3,3,3,1,1,0,0],
];

// ─── Boss 1: Ice Wizard (16×20) ───────────────────────────────────────────────

const P1: Record<number, string | null> = {
  0: null,
  1: "#0A1628",   // dark outline
  2: "#1E3A5F",   // deep blue
  3: "#2563EB",   // blue robe
  4: "#60A5FA",   // light blue
  5: "#BFDBFE",   // ice highlight
  6: "#F0FFFF",   // white/glint
  7: "#7DD3FC",   // sky blue
  8: "#FEF08A",   // gold (star on hat)
  9: "#DC2626",   // eyes (red glow)
};

const ART1: number[][] = [
  [0,0,0,0,0,0,1,1,0,0,0,0,0,0,0,0],  // hat tip
  [0,0,0,0,0,1,2,2,1,0,0,0,0,0,0,0],  // hat upper
  [0,0,0,0,1,2,3,3,2,1,0,0,0,0,0,0],
  [0,0,0,1,2,3,3,8,3,3,2,1,0,0,0,0],  // hat with star
  [0,0,1,2,2,3,3,3,3,3,2,2,1,0,0,0],
  [0,1,2,4,4,4,4,4,4,4,4,4,2,1,0,0],  // hat brim
  [0,1,5,5,5,4,5,5,5,4,5,5,5,1,0,0],  // brim highlight
  [0,0,1,5,4,4,1,4,4,1,4,5,1,0,0,0],  // face top
  [0,0,1,4,9,9,1,4,4,1,9,9,4,1,0,0],  // eyes
  [0,0,1,4,1,1,4,4,4,4,1,1,4,1,0,0],
  [0,0,1,4,4,4,4,6,6,4,4,4,4,1,0,0],  // beard/mouth
  [0,0,1,4,5,5,5,5,5,5,5,5,4,1,0,0],
  [0,0,1,4,4,4,4,4,4,4,4,4,4,1,0,0],  // chin
  [0,1,3,3,3,3,3,3,3,3,3,3,3,3,1,0],  // robe top
  [1,3,3,7,7,3,3,3,3,3,3,7,7,3,3,1],  // robe
  [1,3,7,7,7,7,3,3,3,3,7,7,7,7,3,1],
  [1,3,3,7,3,3,3,3,3,3,3,3,7,3,3,1],
  [0,1,3,3,3,3,3,3,3,3,3,3,3,3,1,0],
  [0,0,1,3,3,3,3,3,3,3,3,3,3,1,0,0],
  [0,0,1,1,3,3,3,3,3,3,3,3,1,1,0,0],
];

// ─── Boss 2: Lava Golem (18×18) ──────────────────────────────────────────────

const P2: Record<number, string | null> = {
  0: null,
  1: "#0F0A08",   // dark outline
  2: "#450A0A",   // very dark red
  3: "#991B1B",   // dark red body
  4: "#DC2626",   // red
  5: "#F97316",   // orange lava
  6: "#FEF08A",   // yellow glow
  7: "#FAFAFA",   // white hot spot
  8: "#57534E",   // stone gray
  9: "#78716C",   // light stone
};

const ART2: number[][] = [
  [0,1,1,1,0,0,0,0,0,0,0,0,1,1,1,0,0,0],  // horns
  [1,2,2,2,1,0,0,0,0,0,0,1,2,2,2,1,0,0],
  [0,1,2,1,3,1,0,0,0,0,1,3,1,2,1,0,0,0],
  [0,0,1,3,3,3,1,1,1,1,3,3,3,1,0,0,0,0],  // wide head top
  [0,1,3,3,3,3,3,8,8,3,3,3,3,3,1,0,0,0],
  [1,3,3,8,3,4,4,3,3,4,4,3,8,3,3,1,0,0],  // eye row
  [1,3,3,1,6,5,5,1,1,5,5,6,1,3,3,1,0,0],  // glowing eyes
  [1,3,3,3,1,1,3,3,3,3,1,1,3,3,3,1,0,0],
  [1,3,3,5,5,3,3,3,3,3,3,5,5,3,3,1,0,0],  // lava cracks
  [1,3,3,4,5,6,4,3,3,4,6,5,4,3,3,1,0,0],  // mouth/lava
  [0,1,3,3,3,3,3,3,3,3,3,3,3,3,1,0,0,0],
  [0,1,3,3,3,3,3,3,3,3,3,3,3,3,1,0,0,0],  // neck
  [1,8,3,3,5,4,3,3,3,3,4,5,3,3,8,1,0,0],  // shoulder lava
  [1,8,9,3,3,3,3,3,3,3,3,3,3,9,8,1,0,0],
  [1,8,9,9,3,3,3,3,3,3,3,3,9,9,8,1,0,0],  // wide shoulders
  [0,1,8,8,9,9,3,3,3,3,9,9,8,8,1,0,0,0],
  [0,0,1,8,8,8,9,9,9,9,8,8,8,1,0,0,0,0],
  [0,0,0,1,1,8,8,8,8,8,8,1,1,0,0,0,0,0],
];

// ─── Boss 3: Shadow Knight (14×24) ───────────────────────────────────────────

const P3: Record<number, string | null> = {
  0: null,
  1: "#0A0A12",   // near-black outline
  2: "#1E1E2E",   // dark helmet
  3: "#2D2D44",   // armor
  4: "#4A4A6A",   // lighter armor
  5: "#6B6B9A",   // accent
  6: "#FFD700",   // gold trim
  7: "#FF4444",   // eye glow
  8: "#CC3333",   // dark eye
  9: "#FFFFFF",   // white visor slit
};

const ART3: number[][] = [
  [0,0,0,1,1,1,1,1,1,0,0,0,0,0],  // helmet top
  [0,0,1,2,2,2,2,2,2,1,0,0,0,0],
  [0,1,2,6,2,2,2,2,6,2,1,0,0,0],  // gold trim
  [0,1,2,2,2,2,2,2,2,2,1,0,0,0],
  [1,2,2,2,2,2,2,2,2,2,2,1,0,0],
  [1,2,6,6,6,6,6,6,6,6,6,2,1,0],  // gold visor band
  [1,2,2,9,9,9,9,9,9,9,2,2,1,0],  // visor slit (white)
  [1,2,2,1,7,7,1,1,7,7,1,2,1,0],  // glowing eyes
  [1,2,2,1,8,7,1,1,7,8,1,2,1,0],
  [1,2,2,2,1,1,2,2,1,1,2,2,1,0],
  [0,1,2,2,2,2,2,2,2,2,2,1,0,0],  // cheek/chin
  [0,1,2,6,2,2,2,2,2,6,2,1,0,0],
  [0,0,1,2,2,2,2,2,2,2,1,0,0,0],  // chin
  [0,1,3,3,3,3,3,3,3,3,3,1,0,0],  // neck
  [1,3,3,6,3,3,3,3,6,3,3,3,1,0],  // shoulder pads
  [1,3,6,6,6,3,3,6,6,6,3,3,1,0],
  [1,4,4,4,4,4,4,4,4,4,4,4,1,0],  // chest plate
  [1,4,6,6,4,4,4,4,4,6,6,4,1,0],
  [1,4,4,5,5,4,4,4,5,5,4,4,1,0],
  [1,3,4,4,4,4,4,4,4,4,4,3,1,0],
  [0,1,3,4,4,4,4,4,4,4,3,1,0,0],
  [0,1,3,3,4,4,4,4,4,3,3,1,0,0],
  [0,0,1,3,3,3,3,3,3,3,1,0,0,0],
  [0,0,0,1,1,3,3,3,1,1,0,0,0,0],
];

// ─── Boss 4: Thunder Eagle (22×16) ───────────────────────────────────────────

const P4: Record<number, string | null> = {
  0: null,
  1: "#1A1500",   // dark outline
  2: "#3D2B00",   // dark brown wing
  3: "#78550A",   // brown
  4: "#B8860B",   // gold brown
  5: "#FFD700",   // gold
  6: "#FFF44F",   // bright yellow
  7: "#FFFFFF",   // white feathers
  8: "#FF6600",   // beak/talons
  9: "#4AF0FF",   // lightning blue
};

const ART4: number[][] = [
  [1,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,1,0,0],  // wing tips
  [1,2,3,1,0,0,0,0,0,0,0,0,0,0,0,0,1,3,2,1,0,0],
  [0,1,3,3,2,1,0,0,0,0,0,0,0,0,1,2,3,3,1,0,0,0],
  [0,0,1,3,3,3,1,0,0,0,0,0,0,1,3,3,3,1,0,0,0,0],
  [0,0,0,1,4,3,3,1,0,7,7,7,1,3,3,4,1,0,0,0,0,0],  // head row start
  [0,0,0,1,4,4,3,1,7,7,7,7,7,1,3,4,4,1,0,0,0,0],
  [0,0,0,0,1,4,7,1,7,5,5,5,7,1,7,4,1,0,0,0,0,0],  // white head
  [0,0,0,0,1,5,6,1,6,8,1,8,6,1,6,5,1,0,0,0,0,0],  // eyes + beak
  [0,0,0,0,1,5,5,6,6,8,8,6,6,5,5,1,0,0,0,0,0,0],  // beak open
  [0,0,0,0,1,4,5,5,5,5,5,5,5,5,4,1,0,0,0,0,0,0],
  [0,0,0,1,3,4,4,9,9,4,4,9,9,4,4,3,1,0,0,0,0,0],  // lightning
  [0,0,1,3,3,4,9,9,9,9,9,9,9,4,3,3,1,0,0,0,0,0],
  [0,1,3,3,3,4,4,9,6,6,6,9,4,4,3,3,3,1,0,0,0,0],
  [1,3,3,3,4,4,4,4,4,4,4,4,4,4,4,3,3,3,1,0,0,0],  // body
  [0,1,2,3,3,4,4,4,4,4,4,4,4,3,3,2,1,0,0,0,0,0],
  [0,0,1,2,3,3,4,4,4,4,4,3,3,2,1,0,0,0,0,0,0,0],
];

// ─── Boss gallery ─────────────────────────────────────────────────────────────

const BOSSES: Array<{
  art:     number[][];
  palette: Record<number, string | null>;
}> = [
  { art: ART0, palette: P0 },
  { art: ART1, palette: P1 },
  { art: ART2, palette: P2 },
  { art: ART3, palette: P3 },
  { art: ART4, palette: P4 },
];

// ─── Pixel row ────────────────────────────────────────────────────────────────

function PixelRow({
  row,
  palette,
  hitOpacity,
}: {
  row: number[];
  palette: Record<number, string | null>;
  hitOpacity: Animated.Value;
}) {
  return (
    <View style={{ flexDirection: "row" }}>
      {row.map((code, i) => {
        const base = palette[code];
        return (
          <View
            key={i}
            style={{ width: SZ, height: SZ, backgroundColor: base ?? "transparent" }}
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

// ─── Main PixelBoss ───────────────────────────────────────────────────────────

export default function PixelBoss({
  bossAnim,
  bossType = 0,
}: {
  bossAnim: BossAnimState;
  bossType?: number;
}) {
  const idx    = Math.max(0, Math.min(BOSSES.length - 1, bossType ?? 0));
  const boss   = BOSSES[idx];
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
      {boss.art.map((row, ri) => (
        <PixelRow key={ri} row={row} palette={boss.palette} hitOpacity={hitFlash} />
      ))}
    </Animated.View>
  );
}
