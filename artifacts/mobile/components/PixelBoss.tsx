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

// ─── Boss 5: Void Dragon (20×22) ──────────────────────────────────────────────

const P5: Record<number, string | null> = {
  0: null,
  1: "#080010",   // near-black
  2: "#1A003A",   // deep void purple
  3: "#3D0087",   // dark purple
  4: "#7700CC",   // bright purple
  5: "#AA44FF",   // highlight
  6: "#FF00FF",   // magenta glow
  7: "#FF88FF",   // pink highlight
  8: "#00FFFF",   // cyan eyes
  9: "#FFFFFF",   // white hot spot
};

const ART5: number[][] = [
  [0,0,0,0,1,1,0,0,0,0,0,0,0,1,1,0,0,0,0,0],
  [0,0,0,1,2,2,1,0,0,0,0,0,1,2,2,1,0,0,0,0],
  [0,0,1,2,3,3,2,1,1,0,0,1,2,3,3,2,1,0,0,0],  // horns
  [0,1,2,3,3,3,3,2,1,0,0,1,2,3,3,3,3,2,1,0,0],
  [1,2,3,3,4,4,3,3,2,1,1,2,3,3,4,4,3,3,2,1],   // wide head
  [1,2,4,4,4,4,4,4,4,2,2,4,4,4,4,4,4,4,2,1],
  [1,3,4,1,8,8,4,4,4,3,3,4,4,4,8,8,1,4,3,1],   // cyan eyes
  [1,3,4,8,9,8,1,4,4,3,3,4,4,1,8,9,8,4,3,1],
  [1,3,4,1,8,8,4,4,4,3,3,4,4,4,8,8,1,4,3,1],
  [1,3,4,4,4,4,6,6,4,3,3,4,6,6,4,4,4,4,3,1],   // magenta glow mouth
  [1,3,4,5,5,6,6,7,6,3,3,6,7,6,6,5,5,4,3,1],
  [0,1,3,4,4,5,5,5,4,3,3,4,5,5,5,4,4,3,1,0],
  [0,0,1,3,3,4,4,4,4,4,4,4,4,4,3,3,1,0,0,0],   // neck
  [0,1,2,3,3,3,3,3,3,3,3,3,3,3,3,3,2,1,0,0],
  [1,2,3,4,5,4,3,3,3,3,3,3,3,4,5,4,3,2,1,0],   // chest
  [1,2,4,5,5,5,4,3,3,3,3,4,5,5,5,4,2,1,0,0],
  [1,3,4,4,5,4,4,4,3,3,4,4,4,5,4,4,3,1,0,0],
  [0,1,3,4,4,4,4,4,4,4,4,4,4,4,3,1,0,0,0,0],
  [0,0,1,2,3,3,4,4,4,4,4,3,3,2,1,0,0,0,0,0],
  [0,0,0,1,2,3,3,3,3,3,3,3,2,1,0,0,0,0,0,0],
  [0,0,0,0,1,2,2,3,3,3,2,2,1,0,0,0,0,0,0,0],
  [0,0,0,0,0,1,1,2,2,2,1,1,0,0,0,0,0,0,0,0],
];

// ─── Boss 6: Frost Titan (18×24) ──────────────────────────────────────────────

const P6: Record<number, string | null> = {
  0: null,
  1: "#0A1420",   // dark outline
  2: "#0F3460",   // deep blue
  3: "#1E6090",   // blue body
  4: "#2E9CCA",   // bright blue
  5: "#A8DAFF",   // ice highlight
  6: "#DFFFFF",   // bright ice
  7: "#FF4444",   // red eyes
  8: "#FFD700",   // gold crown
  9: "#F0F8FF",   // white ice
};

const ART6: number[][] = [
  [0,0,0,0,1,8,8,8,8,8,8,8,1,0,0,0,0,0],   // crown
  [0,0,0,1,8,8,9,8,8,8,9,8,8,1,0,0,0,0],
  [0,0,0,1,8,8,8,8,8,8,8,8,8,1,0,0,0,0],
  [0,0,1,2,2,2,2,2,2,2,2,2,2,2,1,0,0,0],   // head top
  [0,1,2,3,3,3,3,3,3,3,3,3,3,3,2,1,0,0],
  [1,2,3,4,4,4,4,4,4,4,4,4,4,4,3,2,1,0],   // wide face
  [1,2,3,1,7,7,3,3,3,3,7,7,1,4,3,2,1,0],   // eyes
  [1,2,3,7,9,7,1,3,3,1,7,9,7,4,3,2,1,0],
  [1,2,3,1,7,7,3,3,3,3,7,7,1,4,3,2,1,0],
  [1,2,4,4,4,4,5,5,5,5,4,4,4,4,4,2,1,0],   // nose/cheeks
  [1,2,4,5,5,6,6,6,6,6,6,5,5,4,2,1,0,0],   // mouth area
  [0,1,2,4,5,5,6,9,9,6,5,5,4,2,1,0,0,0],
  [0,0,1,2,3,4,4,4,4,4,4,3,2,1,0,0,0,0],   // chin
  [0,1,3,3,3,3,3,3,3,3,3,3,3,3,1,0,0,0],   // thick neck
  [1,2,4,4,4,4,4,4,4,4,4,4,4,4,2,1,0,0],   // collarbone
  [1,2,4,5,6,4,4,4,4,4,4,6,5,4,2,1,0,0],   // ice chest
  [1,3,4,5,6,6,5,4,4,5,6,6,5,4,3,1,0,0],
  [1,3,5,6,9,6,6,5,5,6,6,9,6,5,3,1,0,0],
  [1,3,4,5,6,6,5,5,5,5,6,6,5,4,3,1,0,0],
  [0,1,3,4,5,5,5,4,4,5,5,5,4,3,1,0,0,0],
  [0,0,1,3,4,4,4,4,4,4,4,4,3,1,0,0,0,0],
  [0,0,0,1,2,3,3,3,3,3,3,2,1,0,0,0,0,0],
  [0,0,0,0,1,2,2,2,2,2,2,1,0,0,0,0,0,0],
  [0,0,0,0,0,1,1,2,2,1,1,0,0,0,0,0,0,0],
];

// ─── Boss 7: Soul Reaper (16×26) ──────────────────────────────────────────────

const P7: Record<number, string | null> = {
  0: null,
  1: "#050508",   // near-black
  2: "#111122",   // dark robe
  3: "#1E1E40",   // dark body
  4: "#2D2D6E",   // purple-black
  5: "#FF6600",   // fire orange
  6: "#FFB800",   // fire yellow
  7: "#00FF88",   // soul-green glow
  8: "#44FF44",   // bright green eyes
  9: "#FFEEAA",   // bone/skull
};

const ART7: number[][] = [
  [0,0,0,0,5,6,6,5,5,6,6,5,0,0,0,0],   // scythe blade
  [0,0,0,5,6,9,9,6,6,9,9,6,5,0,0,0],
  [0,0,5,6,9,9,5,6,6,5,9,9,6,5,0,0],
  [0,0,0,5,6,5,0,0,0,0,5,6,5,0,0,0],   // scythe shaft
  [0,0,0,0,5,5,0,0,0,0,0,5,5,0,0,0],
  [0,0,0,0,0,1,1,1,1,1,1,0,0,0,0,0],   // skull top
  [0,0,0,1,9,9,9,9,9,9,9,1,0,0,0,0],
  [0,0,1,9,9,9,9,9,9,9,9,9,1,0,0,0],
  [0,1,9,9,1,8,8,9,9,8,8,1,9,9,1,0],   // green glowing eyes
  [0,1,9,8,8,7,8,9,9,8,7,8,8,9,1,0],
  [0,1,9,9,1,8,8,9,9,8,8,1,9,9,1,0],
  [0,1,9,9,9,9,9,9,9,9,9,9,9,9,1,0],
  [0,1,9,1,9,1,9,9,9,9,1,9,1,9,1,0],   // teeth
  [0,0,1,9,9,9,9,9,9,9,9,9,9,1,0,0],
  [0,0,0,1,9,9,9,9,9,9,9,9,1,0,0,0],
  [0,0,1,2,3,3,3,3,3,3,3,3,2,1,0,0],   // robe
  [0,1,2,3,4,4,4,4,4,4,4,3,2,1,0,0],
  [1,2,3,4,7,7,4,4,4,7,7,4,3,2,1,0],   // soul glow
  [1,2,3,4,7,7,7,4,4,7,7,7,4,3,1,0],
  [1,2,3,4,4,7,7,7,7,7,7,4,4,3,1,0],
  [1,2,3,4,4,4,7,7,7,7,4,4,4,3,1,0],
  [0,1,2,3,4,4,4,4,4,4,4,3,2,1,0,0],
  [0,0,1,2,3,3,4,4,4,4,3,3,2,1,0,0],
  [0,0,0,1,2,3,3,3,3,3,3,2,1,0,0,0],
  [0,0,0,0,1,2,2,3,3,2,2,1,0,0,0,0],
  [0,0,0,0,0,1,1,2,2,1,1,0,0,0,0,0],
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
  { art: ART5, palette: P5 },
  { art: ART6, palette: P6 },
  { art: ART7, palette: P7 },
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
