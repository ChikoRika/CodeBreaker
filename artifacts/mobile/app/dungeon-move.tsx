import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Easing,
  Modal,
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Svg, { Circle, Defs, Line, LinearGradient, Polygon, Rect, Stop, Text as SvgText } from "react-native-svg";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { playDiceRoll, playTileStep } from "@/utils/SoundManager";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { GameErrorFallback } from "@/components/GameErrorFallback";

const { width: SW, height: SH } = Dimensions.get("window");

/** 테스트: 던전 맵의 전투 관련 타일을 모두 일반 전투(⚔️)로 둡니다. 출시 전 `false`로 되돌리세요. */
const TEST_ALL_BATTLE_TILES = true;

// ─── Tile types ───────────────────────────────────────────────────────────────

type TileType = "start" | "normal" | "battle" | "boss" | "trap" | "heal";

interface TileInfo {
  id:         number;
  type:       TileType;
  col:        number;   // normalized grid column
  row:        number;   // normalized grid row (0 = top = near boss)
  nextIds:    number[];
  isMainPath: boolean;
  isDeadEnd:  boolean;
}

// ─── Visual config ─────────────────────────────────────────────────────────────

const TILE_W   = 78;
const TILE_H   = 78;
const TILE_GAP = 14;
const UNIT     = TILE_W + TILE_GAP;

const TILE_CFG: Record<TileType, { bg: string; border: string; icon: string; label: string; labelColor: string }> = {
  start:  { bg: "#D1FAE5", border: "#10B981", icon: "🏁", label: "시작",    labelColor: "#047857" },
  normal: { bg: "#EFF6FF", border: "#93C5FD", icon: "",   label: "",        labelColor: "#3B82F6" },
  battle: { bg: "#FEF2F2", border: "#F87171", icon: "⚔️", label: "전투",    labelColor: "#DC2626" },
  boss:   { bg: "#F5F3FF", border: "#A855F7", icon: "👹", label: "BOSS",    labelColor: "#7C3AED" },
  trap:   { bg: "#FFF7ED", border: "#FB923C", icon: "⚡", label: "함정",    labelColor: "#C2410C" },
  heal:   { bg: "#F0FDF4", border: "#34D399", icon: "💚", label: "회복",    labelColor: "#059669" },
};

const TILE_NAMES: Record<TileType, string> = {
  start: "시작", normal: "일반", battle: "일반 전투",
  boss: "보스 전투", trap: "함정", heal: "회복",
};

// ─── Dungeon difficulty mapping ───────────────────────────────────────────────

const DUNGEON_DIFF: Record<number, number> = {
  1: 1, 2: 2, 3: 3, 4: 3, 5: 4, 6: 4, 7: 5, 8: 5, 9: 6, 10: 6,
};

// ─── Seeded RNG ───────────────────────────────────────────────────────────────

function seededRand(seed: number) {
  let s = seed;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return (s >>> 0) / 0xFFFFFFFF; };
}

// ─── Map generator ───────────────────────────────────────────────────────────
//
// Algorithm:
//  1. Random-walk main path from bottom-center upward (snake-like, 50–100 tiles)
//  2. Branching: fork points on the main path sprout 2–5 tile side branches
//     that either loop back to the main path (Loop) or dead-end (Dead-end)
//  3. Tile types distributed probabilistically; start = tile 0, boss = last main

function generateDungeonMap(seed: number, difficulty: number = 1): TileInfo[] {
  const rand = seededRand(seed);

  // Target main-path length scales with difficulty
  const diffRatio = Math.max(0, Math.min(1, (difficulty - 1) / 5));
  const targetMainLen = Math.round(50 + diffRatio * 50); // 50–100

  const GRID_COLS = 9;
  const GRID_ROWS = Math.ceil(targetMainLen * 2.2); // generous height

  const posKey = (r: number, c: number) => `${r},${c}`;

  // --- Random walk ---
  type Pos = { r: number; c: number };
  const allOccupied = new Set<string>();

  const mainPath: Pos[] = [];
  let r = GRID_ROWS - 1;
  let c = Math.floor(GRID_COLS / 2);

  mainPath.push({ r, c });
  allOccupied.add(posKey(r, c));

  const isWalkValid = (nr: number, nc: number) => {
    if (nr < 0 || nr >= GRID_ROWS || nc < 0 || nc >= GRID_COLS) return false;
    if (allOccupied.has(posKey(nr, nc))) return false;
    // Allow at most 1 occupied neighbour (the one we came from)
    let adjOccupied = 0;
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      if (allOccupied.has(posKey(nr + dr, nc + dc))) adjOccupied++;
    }
    return adjOccupied <= 1;
  };

  while (mainPath.length < targetMainLen) {
    const rnd = rand();
    // Weighted candidate directions: strongly prefer UP
    const candidates: [number, number][] = rnd < 0.62
      ? [[-1, 0], [0, -1], [0, 1], [1, 0]]  // up first
      : rnd < 0.82
      ? [[0, -1], [0, 1], [-1, 0], [1, 0]]  // horizontal first
      : [[0, 1], [0, -1], [-1, 0], [1, 0]]; // right first

    let moved = false;
    for (const [dr, dc] of candidates) {
      const nr = r + dr, nc = c + dc;
      if (isWalkValid(nr, nc)) {
        r = nr; c = nc;
        mainPath.push({ r, c });
        allOccupied.add(posKey(r, c));
        moved = true;
        break;
      }
    }
    if (!moved) break; // completely boxed in
  }

  // Normalize so top-left of bounding box = (0, 0)
  const minR = Math.min(...mainPath.map(p => p.r));
  const minC = Math.min(...mainPath.map(p => p.c));

  const norm = (p: Pos) => ({ r: p.r - minR, c: p.c - minC });

  // --- Assign tile types for main path ---
  const tiles: TileInfo[] = [];
  let nextId = 0;

  const makeTileType = (isFirst: boolean, isLast: boolean): TileType => {
    if (isFirst) return "start";
    if (TEST_ALL_BATTLE_TILES) return "battle";
    if (isLast) return "boss";
    const roll = rand();
    if (roll < 0.22) return "battle";
    if (roll < 0.33) return "trap";
    if (roll < 0.44) return "heal";
    return "normal";
  };

  for (let i = 0; i < mainPath.length; i++) {
    const np = norm(mainPath[i]);
    tiles.push({
      id:         nextId++,
      type:       makeTileType(i === 0, i === mainPath.length - 1),
      row:        np.r,
      col:        np.c,
      nextIds:    i < mainPath.length - 1 ? [i + 1] : [],
      isMainPath: true,
      isDeadEnd:  false,
    });
  }

  // Position lookup for adjacency checks when building branches
  const posToId = new Map<string, number>();
  tiles.forEach(t => posToId.set(posKey(t.row + minR, t.col + minC), t.id));

  // --- Branching ---
  const maxBranches = 3 + Math.floor(rand() * (4 + Math.floor(diffRatio * 3)));
  const usedParents = new Set<number>();

  // Shuffle candidate parent indices (avoid first/last 5)
  const parentCandidates = Array.from(
    { length: Math.max(0, mainPath.length - 10) }, (_, i) => i + 5
  );
  for (let i = parentCandidates.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [parentCandidates[i], parentCandidates[j]] = [parentCandidates[j], parentCandidates[i]];
  }

  let branchCount = 0;

  for (const parentIdx of parentCandidates) {
    if (branchCount >= maxBranches) break;
    if (usedParents.has(parentIdx)) continue;

    const parent = tiles[parentIdx];
    const parentR = parent.row + minR;
    const parentC = parent.col + minC;
    const branchLen = 2 + Math.floor(rand() * 4); // 2–5 cells
    const isLoop = rand() < 0.45;

    // Try each direction for the first branch cell
    const startDirs: [number, number][] = [[0, -1], [0, 1], [-1, 0], [1, 0]];
    for (let i = startDirs.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [startDirs[i], startDirs[j]] = [startDirs[j], startDirs[i]];
    }

    let branchCells: [number, number][] = [];
    let loopTargetId = -1;

    for (const [ddr, ddc] of startDirs) {
      const sr = parentR + ddr, sc = parentC + ddc;
      if (sr < 0 || sr >= GRID_ROWS || sc < 0 || sc >= GRID_COLS) continue;
      if (posToId.has(posKey(sr, sc))) continue;

      const cells: [number, number][] = [[sr, sc]];
      const localOccupied = new Set<string>([posKey(parentR, parentC), posKey(sr, sc)]);

      let cr = sr, cc = sc;
      for (let step = 1; step < branchLen; step++) {
        const nexts: [number, number][] = [];
        for (const [dr2, dc2] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
          const nr2 = cr + dr2, nc2 = cc + dc2;
          if (nr2 < 0 || nr2 >= GRID_ROWS || nc2 < 0 || nc2 >= GRID_COLS) continue;
          const k2 = posKey(nr2, nc2);
          if (posToId.has(k2) || localOccupied.has(k2)) continue;
          nexts.push([nr2, nc2]);
        }
        if (nexts.length === 0) break;
        const [nr2, nc2] = nexts[Math.floor(rand() * nexts.length)];
        cells.push([nr2, nc2]);
        localOccupied.add(posKey(nr2, nc2));
        cr = nr2; cc = nc2;
      }

      if (cells.length < 2) continue;
      branchCells = cells;

      // Check for loop-back target adjacent to last branch cell
      if (isLoop) {
        const [lr, lc] = cells[cells.length - 1];
        for (const [ldr, ldc] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
          const ar = lr + ldr, ac = lc + ldc;
          const tid = posToId.get(posKey(ar, ac));
          if (tid !== undefined) {
            const t = tiles[tid];
            if (t?.isMainPath && tid > parentIdx + 2 && tid < mainPath.length - 2) {
              loopTargetId = tid;
              break;
            }
          }
        }
      }
      break;
    }

    if (branchCells.length < 2) continue;

    usedParents.add(parentIdx);
    branchCount++;

    const branchStartInArray = tiles.length;

    for (let i = 0; i < branchCells.length; i++) {
      const [br, bc] = branchCells[i];
      const roll = rand();
      const type: TileType = TEST_ALL_BATTLE_TILES
        ? "battle"
        : roll < 0.35 ? "battle" : roll < 0.55 ? "trap" : roll < 0.70 ? "heal" : "normal";
      const id = nextId++;
      posToId.set(posKey(br, bc), id);
      tiles.push({
        id,
        type,
        row: br - minR,
        col: bc - minC,
        nextIds:    [],
        isMainPath: false,
        isDeadEnd:  i === branchCells.length - 1 && loopTargetId < 0,
      });
    }

    // Fork: parent → original next AND → first branch tile
    tiles[parentIdx].nextIds.push(tiles[branchStartInArray].id);

    // Chain branch tiles
    for (let i = 0; i < branchCells.length - 1; i++) {
      tiles[branchStartInArray + i].nextIds = [tiles[branchStartInArray + i + 1].id];
    }

    // Last branch: loop or dead-end
    const lastBranchTile = tiles[branchStartInArray + branchCells.length - 1];
    if (loopTargetId >= 0) {
      lastBranchTile.nextIds = [loopTargetId];
      lastBranchTile.isDeadEnd = false;
    }
  }

  return tiles;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function tilePixelCenter(tile: TileInfo) {
  return {
    x: tile.col * UNIT + TILE_W / 2,
    y: tile.row * UNIT + TILE_H / 2,
  };
}

function arrowhead(ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len < 1) return null;
  const ux = dx / len, uy = dy / len;
  const px = -uy,      py = ux;
  const tx = ax + ux * len * 0.62;
  const ty = ay + uy * len * 0.62;
  const sz = 7;
  return {
    points: [
      `${tx - ux * sz * 1.4 + px * sz},${ty - uy * sz * 1.4 + py * sz}`,
      `${tx + ux * sz},${ty + uy * sz}`,
      `${tx - ux * sz * 1.4 - px * sz},${ty - uy * sz * 1.4 - py * sz}`,
    ].join(" "),
  };
}

// ─── TileMap (SVG) ─────────────────────────────────────────────────────────────

function TileMap({
  tiles, playerTileId, visitedIds,
}: {
  tiles: TileInfo[];
  playerTileId: number;
  visitedIds: Set<number>;
}) {
  const tileById: Record<number, TileInfo> = {};
  tiles.forEach((t) => (tileById[t.id] = t));

  const maxCol = Math.max(...tiles.map(t => t.col));
  const maxRow = Math.max(...tiles.map(t => t.row));
  const MAP_W = (maxCol + 1) * UNIT + 8;
  const MAP_H = (maxRow + 1) * UNIT + 8;

  return (
    <Svg width={MAP_W} height={MAP_H}>
      <Defs>
        <LinearGradient id="mapBg" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#E8EEFF" />
          <Stop offset="1" stopColor="#F5F0FF" />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={MAP_W} height={MAP_H} fill="url(#mapBg)" />

      {/* Path connections */}
      {tiles.map((tile) =>
        tile.nextIds.map((nid) => {
          const b = tileById[nid];
          if (!b) return null;
          const a  = tilePixelCenter(tile);
          const bC = tilePixelCenter(b);
          const isFork = tile.nextIds.length > 1;
          const isLoop = !tile.isMainPath || !b.isMainPath;
          const lineColor = isLoop ? "#F97316" : isFork ? "#A855F7" : "#60A5FA";
          const shadowCol = isLoop ? "#FED7AA" : isFork ? "#E9D5FF" : "#DBEAFE";
          const arrow = arrowhead(a.x, a.y, bC.x, bC.y);
          return (
            <React.Fragment key={`conn-${tile.id}-${nid}`}>
              <Line x1={a.x} y1={a.y} x2={bC.x} y2={bC.y}
                stroke={shadowCol} strokeWidth={13} strokeLinecap="round" />
              <Line x1={a.x} y1={a.y} x2={bC.x} y2={bC.y}
                stroke={lineColor} strokeWidth={4} strokeLinecap="round"
                strokeDasharray={isFork || isLoop ? "9 5" : undefined} />
              {arrow && <Polygon points={arrow.points} fill={lineColor} />}
            </React.Fragment>
          );
        })
      )}

      {/* Tiles */}
      {tiles.map((tile) => {
        const cfg      = TILE_CFG[tile.type];
        const cx       = tile.col * UNIT + TILE_W / 2;
        const cy       = tile.row * UNIT + TILE_H / 2;
        const x        = tile.col * UNIT;
        const y        = tile.row * UNIT;
        const isPlayer = tile.id === playerTileId;
        const visited  = visitedIds.has(tile.id);
        const isFork   = tile.nextIds.length > 1;
        const rx       = 14;
        const reveal   = visited || tile.id === 0 || isPlayer;

        return (
          <React.Fragment key={`tile-${tile.id}`}>
            {/* Drop shadow */}
            <Rect x={x + 3} y={y + 5} width={TILE_W} height={TILE_H} rx={rx} fill="#00000014" />
            {/* Main tile */}
            <Rect
              x={x} y={y} width={TILE_W} height={TILE_H} rx={rx}
              fill={reveal ? cfg.bg : "#F8FAFF"}
              stroke={isPlayer ? "#FBBF24" : isFork ? "#A855F7" : cfg.border}
              strokeWidth={isPlayer ? 5 : isFork ? 3 : 1.8}
            />
            {/* Fork glow ring */}
            {isFork && !isPlayer && (
              <Rect x={x - 3} y={y - 3} width={TILE_W + 6} height={TILE_H + 6} rx={rx + 3}
                fill="none" stroke="#C084FC" strokeWidth={1.5} opacity={0.45} />
            )}
            {/* Player halo */}
            {isPlayer && (
              <Rect x={x - 5} y={y - 5} width={TILE_W + 10} height={TILE_H + 10} rx={rx + 5}
                fill="none" stroke="#FBBF24" strokeWidth={2.5} opacity={0.65} />
            )}
            {/* Dead-end badge */}
            {tile.isDeadEnd && reveal && (
              <SvgText x={cx} y={y + 12} textAnchor="middle" fontSize={9} fontWeight="700" fill="#94A3B8">막다른 길</SvgText>
            )}
            {/* Loop badge on last branch tile */}
            {!tile.isMainPath && !tile.isDeadEnd && tile.nextIds.length > 0 && reveal && (
              <SvgText x={cx} y={y + 12} textAnchor="middle" fontSize={9} fontWeight="700" fill="#F97316">루프</SvgText>
            )}
            {/* Fork label */}
            {isFork && reveal && (
              <SvgText x={cx} y={y + TILE_H - 10} textAnchor="middle" fontSize={9} fontWeight="800" fill="#A855F7">갈림길</SvgText>
            )}
            {/* Icon / ? */}
            {reveal ? (
              cfg.icon !== "" ? (
                <SvgText x={cx} y={cy + 11} textAnchor="middle" fontSize={32}>{cfg.icon}</SvgText>
              ) : isFork ? (
                <SvgText x={cx} y={cy + 11} textAnchor="middle" fontSize={26}>🔀</SvgText>
              ) : null
            ) : (
              <SvgText x={cx} y={cy + 13} textAnchor="middle" fontSize={30} fill="#CBD5E1" fontWeight="900">?</SvgText>
            )}
            {/* Label text */}
            {reveal && cfg.label !== "" && (
              <SvgText x={cx} y={y + TILE_H - (isFork ? 22 : 12)} textAnchor="middle"
                fontSize={10} fontWeight="800" fill={cfg.labelColor}>
                {cfg.label}
              </SvgText>
            )}
          </React.Fragment>
        );
      })}

      {/* Player token */}
      {(() => {
        const pt = tileById[playerTileId];
        if (!pt) return null;
        const cx = pt.col * UNIT + TILE_W / 2;
        const cy = pt.row * UNIT + TILE_H / 2;
        return (
          <>
            <Circle cx={cx} cy={cy} r={17} fill="#FEF9C3" opacity={0.75} />
            <Circle cx={cx} cy={cy} r={11} fill="#FBBF24" />
            <Circle cx={cx} cy={cy} r={5} fill="#1A2A4A" />
            <Circle cx={cx - 2.5} cy={cy - 2.5} r={2} fill="#FFFFFF" opacity={0.65} />
          </>
        );
      })()}
    </Svg>
  );
}

// ─── Dice face ─────────────────────────────────────────────────────────────────

const DICE_FACES = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];

function DiceFace({ value, rolling }: { value: number; rolling: boolean }) {
  const scale   = useRef(new Animated.Value(1)).current;
  const rotateZ = useRef(new Animated.Value(0)).current;
  const bounceY = useRef(new Animated.Value(0)).current;
  const loopRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (rolling) {
      loopRef.current = Animated.loop(
        Animated.parallel([
          Animated.sequence([
            Animated.timing(scale,   { toValue: 1.5,  duration: 90,  useNativeDriver: true, easing: Easing.out(Easing.quad) }),
            Animated.timing(scale,   { toValue: 0.85, duration: 90,  useNativeDriver: true, easing: Easing.in(Easing.quad) }),
          ]),
          Animated.timing(rotateZ,   { toValue: 360,  duration: 200, useNativeDriver: true, easing: Easing.linear }),
          Animated.sequence([
            Animated.timing(bounceY, { toValue: -10,  duration: 90,  useNativeDriver: true }),
            Animated.timing(bounceY, { toValue: 4,    duration: 90,  useNativeDriver: true }),
          ]),
        ])
      );
      loopRef.current.start();
    } else {
      loopRef.current?.stop();
      loopRef.current = null;
      rotateZ.setValue(0);
      bounceY.setValue(0);
      Animated.spring(scale, { toValue: 1, speed: 25, bounciness: 10, useNativeDriver: true }).start();
    }
  }, [rolling]);

  const rotation = rotateZ.interpolate({ inputRange: [0, 360], outputRange: ["0deg", "360deg"] });
  return (
    <Animated.Text style={[ds.face, { transform: [{ scale }, { rotate: rotation }, { translateY: bounceY }] }]}>
      {rolling ? "🎲" : value > 0 ? DICE_FACES[value] : "🎲"}
    </Animated.Text>
  );
}
const ds = StyleSheet.create({ face: { fontSize: 50 } });

// ─── Tile effect modal ─────────────────────────────────────────────────────────

function TileEffectModal({
  tileType, onEnter, onClose,
}: {
  tileType: TileType;
  onEnter?: () => void;
  onClose: () => void;
}) {
  const configs: Record<TileType, { icon: string; title: string; body: string; btnLabel: string; btnColor: string }> = {
    start:  { icon: "🏁", title: "시작 지점",        body: "모험의 출발점입니다.",                     btnLabel: "확인",         btnColor: "#10B981" },
    normal: { icon: "🌿", title: "일반 타일",         body: "평화로운 지점입니다. 계속 전진하세요!",    btnLabel: "확인",         btnColor: "#60A5FA" },
    battle: { icon: "⚔️", title: "일반 전투!",        body: "일반 적이 나타났습니다! 전투 씬으로 입장합니다.", btnLabel: "전투 시작!", btnColor: "#EF4444" },
    boss:   { icon: "👹", title: "보스 전투!",        body: "강력한 보스가 기다리고 있습니다!",          btnLabel: "도전!",        btnColor: "#A855F7" },
    trap:   { icon: "⚡", title: "함정 타일!",        body: "아군 유닛 전체의 체력이 20% 감소합니다!",  btnLabel: "계속",         btnColor: "#F97316" },
    heal:   { icon: "💚", title: "회복 타일",         body: "아군 유닛 전체의 체력이 15% 회복됩니다!", btnLabel: "감사합니다",   btnColor: "#10B981" },
  };
  const cfg = configs[tileType];
  const needsEnter = tileType === "battle" || tileType === "boss";

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={ms.overlay}>
        <View style={ms.card}>
          <Text style={ms.icon}>{cfg.icon}</Text>
          <Text style={ms.title}>{cfg.title}</Text>
          <Text style={ms.body}>{cfg.body}</Text>
          <View style={ms.btnRow}>
            {needsEnter && (
              <TouchableOpacity style={ms.closeBtn} onPress={onClose} activeOpacity={0.8}>
                <Text style={ms.closeTxt}>취소</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[ms.enterBtn, { backgroundColor: cfg.btnColor, flex: needsEnter ? 1 : undefined, minWidth: needsEnter ? undefined : 120 }]}
              onPress={needsEnter ? onEnter : onClose}
              activeOpacity={0.8}
            >
              <Text style={ms.enterTxt}>{cfg.btnLabel}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}
const ms = StyleSheet.create({
  overlay:  { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "center", alignItems: "center", padding: 28 },
  card:     { width: "100%", maxWidth: 320, backgroundColor: "#FFF", borderRadius: 24, padding: 24, alignItems: "center", gap: 10 },
  icon:     { fontSize: 54 },
  title:    { fontSize: 20, fontWeight: "900", color: "#1A1A3E", textAlign: "center" },
  body:     { fontSize: 14, color: "#556677", textAlign: "center", lineHeight: 20 },
  btnRow:   { flexDirection: "row", gap: 10, marginTop: 6, width: "100%" },
  closeBtn: { flex: 1, paddingVertical: 13, borderRadius: 14, backgroundColor: "#F0F2F8", alignItems: "center" },
  closeTxt: { fontWeight: "700", color: "#556677", fontSize: 14 },
  enterBtn: { paddingVertical: 13, borderRadius: 14, alignItems: "center" },
  enterTxt: { fontWeight: "900", color: "#FFF", fontSize: 14 },
});

// ─── Fork choice modal ─────────────────────────────────────────────────────────

function ForkModal({ choices, tileById, onChoose }: {
  choices: number[];
  tileById: Record<number, TileInfo>;
  onChoose: (id: number) => void;
}) {
  return (
    <Modal visible transparent animationType="slide" onRequestClose={() => {}}>
      <View style={fs.overlay}>
        <View style={fs.card}>
          <Text style={fs.title}>🔀 갈림길</Text>
          <Text style={fs.sub}>어느 경로로 이동하시겠습니까?</Text>
          {choices.map((id, i) => {
            const t = tileById[id];
            if (!t) return null;
            const cfg = TILE_CFG[t.type];
            return (
              <TouchableOpacity key={id} style={[fs.choice, { borderColor: cfg.border }]} onPress={() => onChoose(id)} activeOpacity={0.8}>
                <Text style={fs.choiceIcon}>{cfg.icon || "🔀"}</Text>
                <View style={fs.choiceInfo}>
                  <Text style={[fs.choiceName, { color: cfg.labelColor }]}>{TILE_NAMES[t.type]}</Text>
                  <Text style={fs.choiceSub}>{t.isMainPath ? "메인 경로" : t.isDeadEnd ? "막다른 길" : "갈림길"}</Text>
                </View>
                <Text style={fs.arrow}>→</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </Modal>
  );
}
const fs = StyleSheet.create({
  overlay:    { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "flex-end" },
  card:       { backgroundColor: "#FFF", borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 36, gap: 12 },
  title:      { fontSize: 22, fontWeight: "900", color: "#1A1A3E", textAlign: "center" },
  sub:        { fontSize: 13, color: "#7788AA", textAlign: "center", marginBottom: 4 },
  choice:     { flexDirection: "row", alignItems: "center", borderWidth: 2, borderRadius: 16, padding: 14, gap: 12, backgroundColor: "#FAFBFF" },
  choiceIcon: { fontSize: 28 },
  choiceInfo: { flex: 1 },
  choiceName: { fontSize: 16, fontWeight: "900" },
  choiceSub:  { fontSize: 12, color: "#94A3B8", fontWeight: "600", marginTop: 2 },
  arrow:      { fontSize: 18, color: "#94A3B8", fontWeight: "700" },
});

// ─── Dice reveal modal ─────────────────────────────────────────────────────────

function DiceRevealModal({ value, onConfirm }: { value: number; onConfirm: () => void }) {
  return (
    <Modal visible transparent animationType="fade">
      <View style={drs.overlay}>
        <View style={drs.card}>
          <Text style={drs.num}>{DICE_FACES[value]}</Text>
          <Text style={drs.label}>{value}칸 이동!</Text>
          <TouchableOpacity style={drs.btn} onPress={onConfirm} activeOpacity={0.85}>
            <Text style={drs.btnTxt}>이동 시작 →</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
const drs = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "center", alignItems: "center" },
  card:    { backgroundColor: "#FFF", borderRadius: 24, padding: 32, alignItems: "center", gap: 14, minWidth: 200 },
  num:     { fontSize: 72 },
  label:   { fontSize: 22, fontWeight: "900", color: "#1A1A3E" },
  btn:     { backgroundColor: "#6C3AED", borderRadius: 16, paddingHorizontal: 32, paddingVertical: 14 },
  btnTxt:  { color: "#FFF", fontWeight: "900", fontSize: 16 },
});

// ─── Main screen ──────────────────────────────────────────────────────────────

const MIN_ZOOM  = 0.25;
const MAX_ZOOM  = 1.6;
const INIT_ZOOM = 0.72;

function DungeonMoveScreenInner() {
  const insets    = useSafeAreaInsets();
  const params    = useLocalSearchParams<{ dungeonId?: string; returnTileId?: string }>();
  const dungeonId = Number(params.dungeonId ?? 1);
  const topPad    = Platform.OS === "web" ? 44 : insets.top;
  const botPad    = Platform.OS === "web" ? 24 : insets.bottom;

  const difficulty = DUNGEON_DIFF[dungeonId] ?? 1;

  const tiles = useMemo(() => generateDungeonMap(dungeonId * 42 + 7, difficulty), [dungeonId, difficulty]);
  const tileById = useMemo(() => {
    const m: Record<number, TileInfo> = {};
    tiles.forEach((t) => (m[t.id] = t));
    return m;
  }, [tiles]);

  // Main path tile count (for progress display)
  const mainPathLen = useMemo(() => tiles.filter(t => t.isMainPath).length, [tiles]);

  const initTileId = Number(params.returnTileId ?? 0);

  const [playerTileId, setPlayerTileId] = useState(initTileId);
  const [visitedIds,   setVisitedIds]   = useState<Set<number>>(() => new Set([0, initTileId]));
  const [diceVal,        setDiceVal]        = useState(0);
  const [rolling,        setRolling]        = useState(false);
  const [isMoving,       setIsMoving]       = useState(false);
  const [status,         setStatus]         = useState("주사위를 굴려 모험을 시작하세요!");
  const [showFork,       setShowFork]       = useState(false);
  const [forkChoices,    setForkChoices]    = useState<number[]>([]);
  const [showDiceReveal, setShowDiceReveal] = useState(false);
  const [pendingDice,    setPendingDice]    = useState(0);
  const [tileEffect,     setTileEffect]     = useState<TileType | null>(null);

  // ─── Pan/zoom ────────────────────────────────────────────────────────────────

  const [zoom,    setZoom]    = useState(INIT_ZOOM);
  const panX      = useRef(new Animated.Value(0)).current;
  const panY      = useRef(new Animated.Value(0)).current;
  const panXValue = useRef(0);
  const panYValue = useRef(0);
  const zoomRef   = useRef(zoom);

  useEffect(() => { zoomRef.current = zoom; }, [zoom]);
  useEffect(() => {
    const idX = panX.addListener(({ value }) => { panXValue.current = value; });
    const idY = panY.addListener(({ value }) => { panYValue.current = value; });
    return () => { panX.removeListener(idX); panY.removeListener(idY); };
  }, []);

  const mapViewH = Math.max(300, SH - topPad - 54 - 154 - botPad);
  const mapViewW = Math.min(SW, 420);

  const maxCol = useMemo(() => Math.max(...tiles.map(t => t.col)), [tiles]);
  const maxRow = useMemo(() => Math.max(...tiles.map(t => t.row)), [tiles]);
  const MAP_W  = (maxCol + 1) * UNIT + 8;
  const MAP_H  = (maxRow + 1) * UNIT + 8;

  const clampPan = (x: number, y: number, z: number) => {
    const mapW = MAP_W * z, mapH = MAP_H * z;
    return {
      x: Math.max(Math.min(0, mapViewW - mapW), Math.min(0, x)),
      y: Math.max(Math.min(0, mapViewH - mapH), Math.min(0, y)),
    };
  };

  const lastPan = useRef({ x: 0, y: 0 });
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder:  () => true,
      onMoveShouldSetPanResponder:   (_, gs) => Math.abs(gs.dx) > 3 || Math.abs(gs.dy) > 3,
      onPanResponderGrant: () => { lastPan.current = { x: panXValue.current, y: panYValue.current }; },
      onPanResponderMove:  (_, gs) => {
        const { x, y } = clampPan(lastPan.current.x + gs.dx, lastPan.current.y + gs.dy, zoomRef.current);
        panX.setValue(x); panY.setValue(y);
      },
      onPanResponderRelease: () => {},
    })
  ).current;

  const adjustZoom = (delta: number) => {
    setZoom((prev) => {
      const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, prev + delta));
      const { x, y } = clampPan(panXValue.current, panYValue.current, next);
      panX.setValue(x); panY.setValue(y);
      return next;
    });
  };

  const centerOnPlayer = useCallback((tileId: number, z: number = zoomRef.current) => {
    const tile = tileById[tileId];
    if (!tile) return;
    const tileCx = (tile.col * UNIT + TILE_W / 2) * z;
    const tileCy = (tile.row * UNIT + TILE_H / 2) * z;
    const { x, y } = clampPan(mapViewW / 2 - tileCx, mapViewH / 2 - tileCy, z);
    Animated.parallel([
      Animated.spring(panX, { toValue: x, speed: 20, bounciness: 2, useNativeDriver: false }),
      Animated.spring(panY, { toValue: y, speed: 20, bounciness: 2, useNativeDriver: false }),
    ]).start();
  }, [tileById, mapViewW, mapViewH]);

  // Initial camera
  useEffect(() => {
    const tile = tileById[initTileId];
    if (!tile) return;
    const tileCx = (tile.col * UNIT + TILE_W / 2) * INIT_ZOOM;
    const tileCy = (tile.row * UNIT + TILE_H / 2) * INIT_ZOOM;
    const mapWz  = MAP_W * INIT_ZOOM, mapHz = MAP_H * INIT_ZOOM;
    const tx = Math.max(Math.min(0, mapViewW - mapWz), Math.min(0, mapViewW / 2 - tileCx));
    const ty = Math.max(Math.min(0, mapViewH - mapHz), Math.min(0, mapViewH / 2 - tileCy));
    panX.setValue(tx); panY.setValue(ty);
    panXValue.current = tx; panYValue.current = ty;
  }, [tileById]);

  // ─── Movement ────────────────────────────────────────────────────────────────

  const forkResolveRef = useRef<((id: number) => void) | null>(null);

  const moveTo = useCallback((targetId: number) => {
    return new Promise<void>((resolve) => {
      setPlayerTileId(targetId);
      setVisitedIds((prev) => new Set([...prev, targetId]));
      centerOnPlayer(targetId);
      playTileStep();
      setTimeout(resolve, 440);
    });
  }, [centerOnPlayer]);

  const askFork = useCallback((choices: number[]): Promise<number> => {
    return new Promise((resolve) => {
      forkResolveRef.current = resolve;
      setForkChoices(choices);
      setShowFork(true);
    });
  }, []);

  const chooseFork = (choiceId: number) => {
    setShowFork(false);
    forkResolveRef.current?.(choiceId);
  };

  const moveSteps = useCallback(async (steps: number, fromId: number) => {
    let cur = fromId;
    for (let i = 0; i < steps; i++) {
      const tile = tileById[cur];
      if (!tile || tile.nextIds.length === 0) break;
      let nextId: number;
      if (tile.nextIds.length === 1) {
        nextId = tile.nextIds[0];
      } else {
        setStatus("갈림길입니다! 경로를 선택하세요.");
        nextId = await askFork(tile.nextIds);
      }
      await moveTo(nextId);
      cur = nextId;
    }
    return cur;
  }, [tileById, moveTo, askFork]);

  // ─── Dice roll ───────────────────────────────────────────────────────────────

  const rollDice = useCallback(async () => {
    if (rolling || isMoving) return;
    setRolling(true);
    setStatus("주사위 굴리는 중...");
    playDiceRoll();
    const interval = setInterval(() => setDiceVal(Math.ceil(Math.random() * 6)), 80);
    await new Promise((r) => setTimeout(r, 1200));
    clearInterval(interval);
    const result = Math.ceil(Math.random() * 6);
    setDiceVal(result);
    setRolling(false);
    setPendingDice(result);
    await new Promise((r) => setTimeout(r, 280));
    setShowDiceReveal(true);
  }, [rolling, isMoving]);

  const confirmDiceReveal = useCallback(async () => {
    setShowDiceReveal(false);
    setIsMoving(true);
    setStatus(`${pendingDice}칸 이동합니다!`);
    const finalId = await moveSteps(pendingDice, playerTileId);
    setIsMoving(false);
    const landed = tileById[finalId];
    if (landed) {
      const statusMap: Partial<Record<TileType, string>> = {
        battle: "⚔️ 전투 타일! 적이 나타났습니다!",
        boss:   "👹 보스 타일! 강력한 적이 기다리고 있습니다!",
        trap:   "⚡ 함정 타일! 아군 체력이 감소합니다!",
        heal:   "💚 회복 타일! 아군 체력이 회복됩니다!",
        start:  "🏁 시작 지점으로 돌아왔습니다.",
      };
      setStatus(statusMap[landed.type] ?? "일반 타일. 계속 모험하세요!");
      if (landed.type !== "normal") {
        setTileEffect(landed.type);
      }
    }
  }, [pendingDice, playerTileId, moveSteps, tileById]);

  const enterBattle = () => {
    setTileEffect(null);
    const landed = tileById[playerTileId];
    router.push({
      pathname: "/battle",
      params: {
        dungeonId:    String(dungeonId),
        tileType:     landed?.type ?? "battle",
        returnTileId: String(playerTileId),
      },
    });
  };

  const currentTile     = tileById[playerTileId];
  const visitedMainPath = [...visitedIds].filter(id => tileById[id]?.isMainPath).length;

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} activeOpacity={0.8}>
          <Text style={styles.backBtnTxt}>← 뒤로</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>던전 {dungeonId}</Text>
        <View style={styles.stepBadge}>
          <Text style={styles.stepTxt}>{visitedMainPath} / {mainPathLen}</Text>
        </View>
      </View>

      {/* Map canvas */}
      <View style={[styles.mapContainer, { height: mapViewH }]} {...panResponder.panHandlers}>
        <Animated.View style={{
          transform: [{ translateX: panX }, { translateY: panY }, { scale: zoom }],
          width: MAP_W, height: MAP_H, transformOrigin: "top left",
        } as any}>
          <TileMap tiles={tiles} playerTileId={playerTileId} visitedIds={visitedIds} />
        </Animated.View>

        {/* Zoom controls */}
        <View style={styles.zoomControls}>
          <TouchableOpacity style={styles.zoomBtn} onPress={() => adjustZoom(+0.15)} activeOpacity={0.75}>
            <Text style={styles.zoomBtnTxt}>＋</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.zoomBtn} onPress={() => adjustZoom(-0.15)} activeOpacity={0.75}>
            <Text style={styles.zoomBtnTxt}>－</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.zoomBtn} onPress={() => centerOnPlayer(playerTileId)} activeOpacity={0.75}>
            <Text style={styles.zoomBtnTxt}>📍</Text>
          </TouchableOpacity>
        </View>

        {/* Legend */}
        <View style={styles.legend}>
          {(["battle", "boss", "trap", "heal"] as TileType[]).map(type => {
            const cfg = TILE_CFG[type];
            return (
              <View key={type} style={styles.legendItem}>
                <Text style={styles.legendIcon}>{cfg.icon}</Text>
                <Text style={[styles.legendLabel, { color: cfg.labelColor }]}>{cfg.label}</Text>
              </View>
            );
          })}
        </View>
      </View>

      {/* Bottom panel */}
      <View style={[styles.bottomPanel, { paddingBottom: botPad + 10 }]}>
        <Text style={styles.statusTxt} numberOfLines={1}>{status}</Text>
        <View style={styles.tileInfoRow}>
          <Text style={styles.tileInfoLabel}>현재 타일</Text>
          <Text style={[styles.tileInfoVal, { color: TILE_CFG[currentTile?.type ?? "normal"].labelColor }]}>
            {TILE_CFG[currentTile?.type ?? "normal"].icon} {TILE_NAMES[currentTile?.type ?? "normal"]}
          </Text>
        </View>
        <View style={styles.diceRow}>
          <DiceFace value={diceVal} rolling={rolling} />
          <TouchableOpacity
            style={[styles.rollBtn, (rolling || isMoving) && styles.rollBtnDisabled]}
            onPress={rollDice}
            activeOpacity={0.85}
            disabled={rolling || isMoving}
          >
            <Text style={styles.rollBtnTxt}>{rolling ? "굴리는 중..." : isMoving ? "이동 중..." : "🎲 주사위 굴리기"}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Modals */}
      {showDiceReveal && (
        <DiceRevealModal value={pendingDice} onConfirm={confirmDiceReveal} />
      )}
      {showFork && (
        <ForkModal choices={forkChoices} tileById={tileById} onChoose={chooseFork} />
      )}
      {tileEffect !== null && (
        <TileEffectModal
          tileType={tileEffect}
          onClose={() => setTileEffect(null)}
          onEnter={tileEffect === "battle" || tileEffect === "boss" ? enterBattle : undefined}
        />
      )}
    </View>
  );
}

// ─── Export ───────────────────────────────────────────────────────────────────

export default function DungeonMoveScreen() {
  return (
    <ErrorBoundary FallbackComponent={GameErrorFallback}>
      <DungeonMoveScreenInner />
    </ErrorBoundary>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container:    { flex: 1, backgroundColor: "#F0F4FF" },
  header:       { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 10 },
  backBtn:      { paddingHorizontal: 12, paddingVertical: 7, backgroundColor: "rgba(255,255,255,0.9)", borderRadius: 10, borderWidth: 1, borderColor: "rgba(0,0,0,0.08)" },
  backBtnTxt:   { fontSize: 13, fontWeight: "700", color: "#2233AA" },
  headerTitle:  { fontSize: 18, fontWeight: "900", color: "#1A1A3E" },
  stepBadge:    { backgroundColor: "#6C3AED", borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5 },
  stepTxt:      { fontSize: 12, fontWeight: "800", color: "#FFF" },
  mapContainer: { flex: 1, overflow: "hidden", backgroundColor: "#E8EEFF", position: "relative" },
  zoomControls: { position: "absolute", right: 10, bottom: 12, gap: 6 },
  zoomBtn:      { width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.92)", alignItems: "center", justifyContent: "center", elevation: 3, shadowColor: "#000", shadowOpacity: 0.12, shadowRadius: 4 },
  zoomBtnTxt:   { fontSize: 18, fontWeight: "700", color: "#334155" },
  legend:       { position: "absolute", left: 8, bottom: 12, gap: 4 },
  legendItem:   { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "rgba(255,255,255,0.88)", borderRadius: 8, paddingHorizontal: 6, paddingVertical: 3 },
  legendIcon:   { fontSize: 13 },
  legendLabel:  { fontSize: 10, fontWeight: "700" },
  bottomPanel:  { backgroundColor: "#FFF", paddingTop: 12, paddingHorizontal: 18, borderTopWidth: 1, borderTopColor: "#E2E8F0", gap: 8 },
  statusTxt:    { fontSize: 13, color: "#475569", fontWeight: "600", textAlign: "center" },
  tileInfoRow:  { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  tileInfoLabel:{ fontSize: 12, color: "#94A3B8", fontWeight: "600" },
  tileInfoVal:  { fontSize: 14, fontWeight: "800" },
  diceRow:      { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 16 },
  rollBtn:      { backgroundColor: "#6C3AED", borderRadius: 16, paddingHorizontal: 22, paddingVertical: 13 },
  rollBtnDisabled: { backgroundColor: "#A5B4FC" },
  rollBtnTxt:   { color: "#FFF", fontWeight: "900", fontSize: 15 },
});
