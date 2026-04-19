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
import Svg, { Circle, Line, Polygon, Rect, Text as SvgText } from "react-native-svg";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { playDiceRoll, playTileStep } from "@/utils/SoundManager";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { GameErrorFallback } from "@/components/GameErrorFallback";

const { width: SW, height: SH } = Dimensions.get("window");

// ─── Tile types ───────────────────────────────────────────────────────────────

type TileType = "start" | "normal" | "battle" | "boss";

interface TileInfo {
  id: number;
  type: TileType;
  col: number;
  row: number;
  nextIds: number[];
}

// ─── Tile sizing ──────────────────────────────────────────────────────────────

const TILE_W   = 150;
const TILE_H   = 150;
const TILE_GAP = 14;
const UNIT     = TILE_W + TILE_GAP;
const COLS     = 6;
const ROWS     = 8;
const MAIN     = COLS * ROWS; // 48
const MAP_COLS_DATA = COLS + 1; // 7 (branch at col 6)

const TILE_COLORS: Record<TileType, { bg: string; border: string; icon: string; label: string }> = {
  start:  { bg: "#D1FAE5", border: "#10B981", icon: "🏁", label: "START" },
  normal: { bg: "#EFF6FF", border: "#60A5FA", icon: "",   label: "" },
  battle: { bg: "#FEF2F2", border: "#F87171", icon: "⚔️", label: "전투" },
  boss:   { bg: "#F5F3FF", border: "#A855F7", icon: "👹", label: "BOSS" },
};

// ─── Map generation ───────────────────────────────────────────────────────────

function seededRand(seed: number) {
  let s = seed;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return (s >>> 0) / 0xFFFFFFFF; };
}

function generateDungeonMap(seed: number): TileInfo[] {
  const rand  = seededRand(seed);
  const tiles: TileInfo[] = [];

  const tileType = (i: number): TileType => {
    if (i === 0)        return "start";
    if (i === MAIN - 1) return "boss";
    return rand() < 0.28 ? "battle" : "normal";
  };

  // Main snake path
  for (let i = 0; i < MAIN; i++) {
    const row = Math.floor(i / COLS);
    const pos = i % COLS;
    const col = row % 2 === 0 ? pos : COLS - 1 - pos;
    tiles.push({
      id: i, type: tileType(i), col, row,
      nextIds: i < MAIN - 1 ? [i + 1] : [],
    });
  }

  // Branch 1 (col 6, row 0–3)
  for (let b = 0; b < 4; b++) {
    tiles.push({
      id: MAIN + b,
      type: rand() < 0.4 ? "battle" : "normal",
      col: 6, row: b,
      nextIds: b < 3 ? [MAIN + b + 1] : [18],
    });
  }
  tiles[5].nextIds.push(MAIN);

  // Branch 2 (col 6, row 4–7)
  for (let b = 0; b < 4; b++) {
    tiles.push({
      id: MAIN + 4 + b,
      type: rand() < 0.4 ? "battle" : "normal",
      col: 6, row: b + 4,
      nextIds: b < 3 ? [MAIN + 4 + b + 1] : [42],
    });
  }
  tiles[29].nextIds.push(MAIN + 4);

  return tiles;
}

// ─── Build 2D mapData from tiles ─────────────────────────────────────────────
// mapData[row][col] = 1 → 이동 가능한 타일, 0 → 빈 공간

function buildMapData(tiles: TileInfo[]): number[][] {
  const data: number[][] = Array.from(
    { length: ROWS },
    () => Array(MAP_COLS_DATA).fill(0)
  );
  tiles.forEach(t => {
    if (t.row < ROWS && t.col < MAP_COLS_DATA) data[t.row][t.col] = 1;
  });
  return data;
}

function tileCenter(tile: TileInfo) {
  return {
    x: tile.col * UNIT + TILE_W / 2,
    y: tile.row * UNIT + TILE_H / 2,
  };
}

const MAP_W = MAP_COLS_DATA * UNIT;
const MAP_H = ROWS * UNIT;

// ─── Arrow direction between two points ───────────────────────────────────────

function arrowhead(ax: number, ay: number, bx: number, by: number) {
  const dx  = bx - ax;
  const dy  = by - ay;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len < 1) return null;
  const ux = dx / len, uy = dy / len;
  const px = -uy,      py = ux;
  const tx = ax + ux * len * 0.65;
  const ty = ay + uy * len * 0.65;
  const sz = 8;
  return {
    points: `${tx - ux*sz*1.5 + px*sz},${ty - uy*sz*1.5 + py*sz} ${tx + ux*sz},${ty + uy*sz} ${tx - ux*sz*1.5 - px*sz},${ty - uy*sz*1.5 - py*sz}`,
  };
}

// ─── TileMap (SVG) ────────────────────────────────────────────────────────────

function TileMap({
  tiles, mapData, playerTileId, visitedIds,
}: {
  tiles: TileInfo[];
  mapData: number[][];
  playerTileId: number;
  visitedIds: Set<number>;
}) {
  const tileById: Record<number, TileInfo> = {};
  tiles.forEach((t) => (tileById[t.id] = t));

  // Build a quick lookup: "row,col" → TileInfo
  const tileAtPos: Record<string, TileInfo> = {};
  tiles.forEach((t) => (tileAtPos[`${t.row},${t.col}`] = t));

  return (
    <Svg width={MAP_W} height={MAP_H}>
      {/* Background */}
      <Rect x={0} y={0} width={MAP_W} height={MAP_H} fill="#FAFBFF" />

      {/* Subtle grid — only in tile-occupied rows/cols */}
      {Array.from({ length: ROWS + 1 }, (_, r) => (
        <Line key={`hg${r}`} x1={0} y1={r * UNIT} x2={MAP_W} y2={r * UNIT} stroke="#E2E8F0" strokeWidth={0.8} />
      ))}
      {Array.from({ length: MAP_COLS_DATA + 1 }, (_, c) => (
        <Line key={`vg${c}`} x1={c * UNIT} y1={0} x2={c * UNIT} y2={MAP_H} stroke="#E2E8F0" strokeWidth={0.8} />
      ))}

      {/* Connection lines — only between tiles in mapData */}
      {tiles.map((tile) =>
        tile.nextIds.map((nid) => {
          const b   = tileById[nid];
          if (!b) return null;
          const a   = tileCenter(tile);
          const bC  = tileCenter(b);
          const isBranch  = tile.id >= MAIN || nid >= MAIN;
          const lineColor = isBranch ? "#A855F7" : "#93C5FD";
          const arrow     = arrowhead(a.x, a.y, bC.x, bC.y);
          return (
            <React.Fragment key={`conn-${tile.id}-${nid}`}>
              <Line x1={a.x} y1={a.y} x2={bC.x} y2={bC.y} stroke={isBranch ? "#E9D5FF" : "#DBEAFE"} strokeWidth={12} strokeLinecap="round" />
              <Line x1={a.x} y1={a.y} x2={bC.x} y2={bC.y} stroke={lineColor} strokeWidth={4} strokeLinecap="round" />
              {arrow && <Polygon points={arrow.points} fill={lineColor} />}
            </React.Fragment>
          );
        })
      )}

      {/* Tiles — only where mapData[row][col] === 1 */}
      {Array.from({ length: ROWS }, (_, row) =>
        Array.from({ length: MAP_COLS_DATA }, (_, col) => {
          if (!mapData[row]?.[col]) return null;
          const tile = tileAtPos[`${row},${col}`];
          if (!tile) return null;

          const c        = TILE_COLORS[tile.type];
          const cx       = col * UNIT + TILE_W / 2;
          const cy       = row * UNIT + TILE_H / 2;
          const x        = col * UNIT;
          const y        = row * UNIT;
          const isPlayer = tile.id === playerTileId;
          const visited  = visitedIds.has(tile.id);
          const r        = 18;

          return (
            <React.Fragment key={`tile-${tile.id}`}>
              {/* Drop shadow */}
              <Rect x={x + 3} y={y + 4} width={TILE_W} height={TILE_H} rx={r} fill="#00000010" />
              {/* Tile face */}
              <Rect
                x={x} y={y} width={TILE_W} height={TILE_H} rx={r}
                fill={visited || tile.id === 0 ? c.bg : "#F1F5F9"}
                stroke={isPlayer ? "#FBBF24" : c.border}
                strokeWidth={isPlayer ? 5 : 2.5}
              />
              {/* Player glow halo */}
              {isPlayer && (
                <Rect x={x - 5} y={y - 5} width={TILE_W + 10} height={TILE_H + 10} rx={r + 5}
                  fill="none" stroke="#FBBF24" strokeWidth={2} opacity={0.5} />
              )}
              {/* Tile number */}
              <SvgText x={cx} y={y + 24} textAnchor="middle" fontSize={13} fontWeight="600" fill={visited ? "#94A3B8" : "#CBD5E1"}>
                {`#${tile.id + 1}`}
              </SvgText>
              {/* Icon */}
              {visited || tile.id === 0 || isPlayer ? (
                <SvgText x={cx} y={cy + 8} textAnchor="middle" fontSize={46}>
                  {tile.type === "start" ? "🏁" : tile.type === "boss" ? "👹" : tile.type === "battle" ? "⚔️" : ""}
                </SvgText>
              ) : (
                <SvgText x={cx} y={cy + 16} textAnchor="middle" fontSize={46} fontWeight="900" fill="#CBD5E1">{"?"}</SvgText>
              )}
              {/* Label */}
              {(visited || tile.id === 0) && c.label !== "" && (
                <SvgText x={cx} y={y + TILE_H - 16} textAnchor="middle" fontSize={12} fontWeight="800" fill={c.border}>
                  {c.label}
                </SvgText>
              )}
            </React.Fragment>
          );
        })
      )}

      {/* Player token */}
      {(() => {
        const pt = tileById[playerTileId];
        if (!pt) return null;
        const cx = pt.col * UNIT + TILE_W / 2;
        const cy = pt.row * UNIT + TILE_H / 2;
        return (
          <>
            <Circle cx={cx} cy={cy} r={20} fill="#FEF9C3" opacity={0.7} />
            <Circle cx={cx} cy={cy} r={13} fill="#FBBF24" />
            <Circle cx={cx} cy={cy} r={6}  fill="#1A2A4A" />
            <Circle cx={cx - 3} cy={cy - 3} r={2.5} fill="#FFFFFF" opacity={0.6} />
          </>
        );
      })()}
    </Svg>
  );
}

// ─── Dice face with rolling animation ────────────────────────────────────────

const DICE_FACES = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];

function DiceFace({ value, rolling }: { value: number; rolling: boolean }) {
  const scale    = useRef(new Animated.Value(1)).current;
  const rotateZ  = useRef(new Animated.Value(0)).current;
  const bounceY  = useRef(new Animated.Value(0)).current;
  const loopRef  = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (rolling) {
      loopRef.current = Animated.loop(
        Animated.parallel([
          Animated.sequence([
            Animated.timing(scale, { toValue: 1.5, duration: 90, useNativeDriver: true, easing: Easing.out(Easing.quad) }),
            Animated.timing(scale, { toValue: 0.8, duration: 90, useNativeDriver: true, easing: Easing.in(Easing.quad) }),
          ]),
          Animated.timing(rotateZ, { toValue: 360, duration: 200, useNativeDriver: true, easing: Easing.linear }),
          Animated.sequence([
            Animated.timing(bounceY, { toValue: -10, duration: 90, useNativeDriver: true }),
            Animated.timing(bounceY, { toValue: 4, duration: 90, useNativeDriver: true }),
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
    <Animated.Text style={[diceStyles.face, {
      transform: [{ scale }, { rotate: rotation }, { translateY: bounceY }],
    }]}>
      {rolling ? "🎲" : value > 0 ? DICE_FACES[value] : "🎲"}
    </Animated.Text>
  );
}

const diceStyles = StyleSheet.create({
  face: { fontSize: 50 },
});

// ─── Dungeon Move Screen ──────────────────────────────────────────────────────

const MIN_ZOOM = 0.3;
const MAX_ZOOM = 1.5;
const INIT_ZOOM = 0.52;

// How much margin from the left/top edge when centering player
const EDGE_MARGIN_X = TILE_W * 0.35;
const EDGE_MARGIN_Y = TILE_H * 0.35;

function DungeonMoveScreenInner() {
  const insets    = useSafeAreaInsets();
  const params    = useLocalSearchParams<{ dungeonId?: string; returnTileId?: string }>();
  const dungeonId = Number(params.dungeonId ?? 1);
  const topPad    = Platform.OS === "web" ? 44 : insets.top;
  const botPad    = Platform.OS === "web" ? 24 : insets.bottom;

  const tiles    = useMemo(() => generateDungeonMap(dungeonId * 42 + 7), [dungeonId]);
  const mapData  = useMemo(() => buildMapData(tiles), [tiles]);
  const tileById = useMemo(() => {
    const m: Record<number, TileInfo> = {};
    tiles.forEach((t) => (m[t.id] = t));
    return m;
  }, [tiles]);

  // Restore position from battle return, default 0
  const initTileId = Number(params.returnTileId ?? 0);

  const [playerTileId, setPlayerTileId] = useState(initTileId);
  const [visitedIds,   setVisitedIds]   = useState<Set<number>>(new Set(
    initTileId > 0
      ? Array.from({ length: initTileId + 1 }, (_, i) => i)
      : [0]
  ));
  const [diceVal,        setDiceVal]        = useState(0);
  const [rolling,        setRolling]        = useState(false);
  const [isMoving,       setIsMoving]       = useState(false);
  const [status,         setStatus]         = useState("주사위를 굴려 모험을 시작하세요!");
  const [showFork,       setShowFork]       = useState(false);
  const [forkChoices,    setForkChoices]    = useState<number[]>([]);
  const [showDiceReveal, setShowDiceReveal] = useState(false);
  const [pendingDice,    setPendingDice]    = useState(0);
  const [showTileEffect, setShowTileEffect] = useState<{ type: TileType; tileId: number } | null>(null);

  // ─── Pan/zoom state — track raw values in refs for reliable drag ─────────

  const [zoom,    setZoom]    = useState(INIT_ZOOM);
  const panX      = useRef(new Animated.Value(0)).current;
  const panY      = useRef(new Animated.Value(0)).current;
  const panXValue = useRef(0);
  const panYValue = useRef(0);
  const zoomRef   = useRef(zoom);

  // Keep refs in sync
  useEffect(() => { zoomRef.current = zoom; }, [zoom]);
  useEffect(() => {
    const idX = panX.addListener(({ value }) => { panXValue.current = value; });
    const idY = panY.addListener(({ value }) => { panYValue.current = value; });
    return () => { panX.removeListener(idX); panY.removeListener(idY); };
  }, []);

  const clampPan = (x: number, y: number, z: number) => {
    const mapW  = MAP_W * z;
    const mapH  = MAP_H * z;
    const viewW = SW;
    const viewH = SH * 0.52;
    const minX  = Math.min(0, viewW - mapW);
    const minY  = Math.min(0, viewH - mapH);
    return {
      x: Math.max(minX, Math.min(0, x)),
      y: Math.max(minY, Math.min(0, y)),
    };
  };

  const lastPan = useRef({ x: 0, y: 0 });

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder:        () => true,
      onMoveShouldSetPanResponder:         (_, gs) => Math.abs(gs.dx) > 3 || Math.abs(gs.dy) > 3,
      onPanResponderGrant: () => {
        // Use tracked ref values — not __getValue()
        lastPan.current = { x: panXValue.current, y: panYValue.current };
      },
      onPanResponderMove: (_, gs) => {
        const { x, y } = clampPan(
          lastPan.current.x + gs.dx,
          lastPan.current.y + gs.dy,
          zoomRef.current,
        );
        panX.setValue(x);
        panY.setValue(y);
      },
      onPanResponderRelease: () => {},
    })
  ).current;

  const adjustZoom = (delta: number) => {
    setZoom((prev) => {
      const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, prev + delta));
      const { x, y } = clampPan(panXValue.current, panYValue.current, next);
      panX.setValue(x);
      panY.setValue(y);
      return next;
    });
  };

  // ─── Center on player — tile appears near top-left of viewport ─────────────

  const centerOnPlayer = useCallback((tileId: number, z: number = zoomRef.current) => {
    const tile = tileById[tileId];
    if (!tile) return;
    const tx = tile.col * UNIT;
    const ty = tile.row * UNIT;
    // Place tile near top-left with small margin
    const targetX = EDGE_MARGIN_X - tx * z;
    const targetY = EDGE_MARGIN_Y - ty * z;
    const { x, y } = clampPan(targetX, targetY, z);
    Animated.parallel([
      Animated.spring(panX, { toValue: x, speed: 20, bounciness: 2, useNativeDriver: false }),
      Animated.spring(panY, { toValue: y, speed: 20, bounciness: 2, useNativeDriver: false }),
    ]).start();
  }, [tileById]);

  // Center on player on mount
  useEffect(() => {
    setTimeout(() => centerOnPlayer(initTileId, INIT_ZOOM), 120);
  }, []);

  // ─── Movement logic ─────────────────────────────────────────────────────────

  const forkResolveRef = useRef<((choice: number) => void) | null>(null);

  const moveTo = useCallback((targetId: number) => {
    return new Promise<void>((resolve) => {
      setPlayerTileId(targetId);
      setVisitedIds((prev) => new Set([...prev, targetId]));
      centerOnPlayer(targetId);
      playTileStep();
      setTimeout(resolve, 430);
    });
  }, [tileById, centerOnPlayer]);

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

  // ─── Dice roll ──────────────────────────────────────────────────────────────

  const rollDice = useCallback(async () => {
    if (rolling || isMoving) return;
    setRolling(true);
    setStatus("주사위 굴리는 중...");
    playDiceRoll();

    // Rapid face cycling while rolling
    const interval = setInterval(() => {
      setDiceVal(Math.ceil(Math.random() * 6));
    }, 80);

    await new Promise((r) => setTimeout(r, 1200));
    clearInterval(interval);
    const result = Math.ceil(Math.random() * 6);
    setDiceVal(result);
    setRolling(false);
    setPendingDice(result);

    // Brief pause before showing modal
    await new Promise((r) => setTimeout(r, 300));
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
      if (landed.type === "battle") {
        setStatus("⚔️ 전투 타일! 적이 나타났습니다!");
        setShowTileEffect({ type: "battle", tileId: finalId });
      } else if (landed.type === "boss") {
        setStatus("👹 보스 타일! 강력한 적이 기다리고 있습니다!");
        setShowTileEffect({ type: "boss", tileId: finalId });
      } else if (landed.type === "start") {
        setStatus("🏁 시작 지점으로 돌아왔습니다.");
      } else {
        setStatus("일반 타일. 계속 모험하세요!");
      }
    }
  }, [pendingDice, playerTileId, moveSteps, tileById]);

  const currentTile    = tileById[playerTileId];
  const TILE_NAMES: Record<TileType, string> = {
    start: "시작", normal: "일반", battle: "일반 전투", boss: "보스 전투",
  };
  const currentTypeName = TILE_NAMES[currentTile?.type ?? "normal"];

  const enterBattle = () => {
    setShowTileEffect(null);
    router.push({
      pathname: "/battle",
      params: {
        dungeonId:    String(dungeonId),
        tileType:     showTileEffect?.type ?? "battle",
        returnTileId: String(playerTileId),
      },
    });
  };

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} activeOpacity={0.8}>
          <Text style={styles.backBtnTxt}>← 뒤로</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>던전 {dungeonId}</Text>
        <View style={styles.stepBadge}>
          <Text style={styles.stepTxt}>{playerTileId + 1} / {tiles.length}</Text>
        </View>
      </View>

      {/* Tile map — panning canvas */}
      <View style={styles.mapContainer} {...panResponder.panHandlers}>
        <Animated.View style={{
          transform: [
            { translateX: panX },
            { translateY: panY },
            { scale: zoom },
          ],
          width:  MAP_W,
          height: MAP_H,
          transformOrigin: "top left",
        } as any}>
          <TileMap
            tiles={tiles}
            mapData={mapData}
            playerTileId={playerTileId}
            visitedIds={visitedIds}
          />
        </Animated.View>

        {/* Zoom controls */}
        <View style={styles.zoomControls}>
          <TouchableOpacity style={styles.zoomBtn} onPress={() => adjustZoom(+0.15)} activeOpacity={0.75}>
            <Text style={styles.zoomBtnTxt}>＋</Text>
          </TouchableOpacity>
          <Text style={styles.zoomPct}>{Math.round(zoom * 100)}%</Text>
          <TouchableOpacity style={styles.zoomBtn} onPress={() => adjustZoom(-0.15)} activeOpacity={0.75}>
            <Text style={styles.zoomBtnTxt}>－</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.zoomBtn, { marginTop: 8 }]} onPress={() => centerOnPlayer(playerTileId)} activeOpacity={0.75}>
            <Text style={styles.zoomBtnTxt}>👁</Text>
          </TouchableOpacity>
        </View>

        {/* Legend overlay */}
        <View style={styles.legendOverlay}>
          {(["start", "normal", "battle", "boss"] as TileType[]).map((t) => (
            <View key={t} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: TILE_COLORS[t].border }]} />
              <Text style={styles.legendTxt}>{TILE_NAMES[t]}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Bottom panel */}
      <View style={[styles.bottomPanel, { paddingBottom: botPad + 8 }]}>
        <View style={styles.currentTileRow}>
          <View style={[styles.currentTileDot, { backgroundColor: TILE_COLORS[currentTile?.type ?? "normal"].border }]} />
          <Text style={styles.currentTileLabel}>
            현재: <Text style={{ color: TILE_COLORS[currentTile?.type ?? "normal"].border, fontWeight: "800" }}>{currentTypeName}</Text>
          </Text>
          <Text style={styles.statusText} numberOfLines={1}>{status}</Text>
        </View>

        <View style={styles.diceRow}>
          <DiceFace value={diceVal} rolling={rolling} />
          <TouchableOpacity
            style={[styles.rollBtn, (rolling || isMoving) && styles.rollBtnDisabled]}
            onPress={rollDice}
            disabled={rolling || isMoving}
            activeOpacity={0.8}
          >
            <Text style={styles.rollBtnTxt}>
              {rolling ? "굴리는 중..." : isMoving ? "이동 중..." : "🎲 주사위 굴리기"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ─── Dice reveal modal ─────────────────────────────────────────────── */}
      <Modal visible={showDiceReveal} transparent animationType="fade">
        <View style={modalStyles.overlay}>
          <View style={modalStyles.card}>
            <Text style={modalStyles.title}>주사위 결과!</Text>
            <View style={modalStyles.diceBig}>
              <Text style={[diceStyles.face, { fontSize: 88, textAlign: "center" }]}>
                {DICE_FACES[pendingDice] ?? "🎲"}
              </Text>
            </View>
            <Text style={modalStyles.diceResultText}>{pendingDice}칸 이동합니다!</Text>
            <TouchableOpacity style={modalStyles.confirmBtn} onPress={confirmDiceReveal} activeOpacity={0.8}>
              <Text style={modalStyles.confirmTxt}>▶ 이동 시작!</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ─── Fork choice modal ─────────────────────────────────────────────── */}
      <Modal visible={showFork} transparent animationType="fade">
        <View style={modalStyles.overlay}>
          <View style={modalStyles.card}>
            <Text style={modalStyles.title}>🔀 갈림길</Text>
            <Text style={modalStyles.sub}>어느 경로로 이동하시겠습니까?</Text>
            <View style={modalStyles.choices}>
              {forkChoices.map((cid, i) => {
                const ct = tileById[cid];
                const c  = TILE_COLORS[ct?.type ?? "normal"];
                return (
                  <TouchableOpacity
                    key={cid}
                    style={[modalStyles.choiceBtn, { borderColor: c.border }]}
                    onPress={() => chooseFork(cid)} activeOpacity={0.8}
                  >
                    <Text style={modalStyles.choiceIcon}>{i === 0 ? "→" : "↓"}</Text>
                    <Text style={[modalStyles.choiceTxt, { color: c.border }]}>
                      {c.icon} {TILE_NAMES[ct?.type ?? "normal"]} 경로
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>

      {/* ─── Tile effect modal (battle / boss) ─────────────────────────────── */}
      <Modal visible={!!showTileEffect} transparent animationType="slide">
        <View style={modalStyles.overlay}>
          <View style={modalStyles.card}>
            <Text style={{ fontSize: 64, textAlign: "center" }}>
              {showTileEffect?.type === "boss" ? "👹" : "⚔️"}
            </Text>
            <Text style={modalStyles.title}>
              {showTileEffect?.type === "boss" ? "보스 전투!" : "전투 발생!"}
            </Text>
            <Text style={modalStyles.sub}>
              {showTileEffect?.type === "boss"
                ? "강력한 보스가 당신을 기다리고 있습니다!"
                : "적이 나타났습니다! 전투를 시작하세요."}
            </Text>
            <View style={[modalStyles.choices, { gap: 10 }]}>
              <TouchableOpacity style={modalStyles.enterBtn} onPress={enterBattle} activeOpacity={0.8}>
                <Text style={modalStyles.enterTxt}>⚔️ 전투 시작!</Text>
              </TouchableOpacity>
              <TouchableOpacity style={modalStyles.cancelBtn} onPress={() => setShowTileEffect(null)} activeOpacity={0.8}>
                <Text style={modalStyles.cancelTxt}>취소</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

export default function DungeonMoveScreen() {
  return (
    <ErrorBoundary FallbackComponent={GameErrorFallback}>
      <DungeonMoveScreenInner />
    </ErrorBoundary>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FAFBFF" },

  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 14, paddingVertical: 10,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1, borderBottomColor: "#E2E8F0",
  },
  backBtn: { paddingHorizontal: 12, paddingVertical: 7, backgroundColor: "#F1F5F9", borderRadius: 10, borderWidth: 1, borderColor: "#CBD5E1" },
  backBtnTxt: { color: "#64748B", fontWeight: "700", fontSize: 12 },
  headerTitle: { color: "#1E293B", fontWeight: "900", fontSize: 16, letterSpacing: 0.5 },
  stepBadge: { backgroundColor: "#EFF6FF", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: "#BFDBFE" },
  stepTxt: { color: "#3B82F6", fontWeight: "700", fontSize: 11 },

  mapContainer: {
    flex: 1,
    backgroundColor: "#FAFBFF",
    overflow: "hidden",
    position: "relative",
    ...(Platform.OS === "web" ? { cursor: "grab" } as any : {}),
  },

  zoomControls: {
    position: "absolute", right: 12, top: 12,
    alignItems: "center", gap: 4,
    backgroundColor: "rgba(255,255,255,0.92)",
    borderRadius: 14, padding: 6,
    borderWidth: 1, borderColor: "#E2E8F0",
  },
  zoomBtn: {
    width: 36, height: 36, borderRadius: 9,
    backgroundColor: "#F1F5F9",
    alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: "#CBD5E1",
  },
  zoomBtnTxt: { fontSize: 18, fontWeight: "700", color: "#475569" },
  zoomPct: { fontSize: 10, fontWeight: "700", color: "#64748B" },

  legendOverlay: {
    position: "absolute", left: 10, top: 10,
    backgroundColor: "rgba(255,255,255,0.92)",
    borderRadius: 12, padding: 8, gap: 5,
    borderWidth: 1, borderColor: "#E2E8F0",
  },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendDot: { width: 9, height: 9, borderRadius: 5 },
  legendTxt: { fontSize: 10, color: "#64748B", fontWeight: "600" },

  bottomPanel: {
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1, borderTopColor: "#E2E8F0",
    paddingHorizontal: 16, paddingTop: 10, gap: 8,
  },
  currentTileRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  currentTileDot: { width: 10, height: 10, borderRadius: 5 },
  currentTileLabel: { color: "#64748B", fontSize: 12, fontWeight: "600" },
  statusText: { flex: 1, color: "#1E293B", fontSize: 11, fontWeight: "600", textAlign: "right" },

  diceRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  rollBtn: {
    flex: 1, backgroundColor: "#6C3AED", borderRadius: 14,
    paddingVertical: 14, alignItems: "center",
    borderWidth: 1.5, borderColor: "#9966FF",
  },
  rollBtnDisabled: { backgroundColor: "#CBD5E1", borderColor: "#94A3B8" },
  rollBtnTxt: { color: "#FFFFFF", fontWeight: "900", fontSize: 15, letterSpacing: 0.5 },
});

const modalStyles = StyleSheet.create({
  overlay: {
    flex: 1, backgroundColor: "rgba(0,0,0,0.50)",
    justifyContent: "center", alignItems: "center", padding: 24,
  },
  card: {
    width: "100%", maxWidth: 340,
    backgroundColor: "#FFFFFF", borderRadius: 22, padding: 24,
    gap: 10, alignItems: "center",
  },
  title: { fontSize: 22, fontWeight: "900", color: "#1E293B" },
  sub: { fontSize: 13, color: "#64748B", textAlign: "center", lineHeight: 18 },

  diceBig: {
    width: 120, height: 120,
    backgroundColor: "#F8F0FF",
    borderRadius: 24,
    alignItems: "center", justifyContent: "center",
    borderWidth: 2, borderColor: "#C4B5FD",
  },
  diceResultText: { fontSize: 22, fontWeight: "900", color: "#7C3AED", letterSpacing: 0.5 },
  confirmBtn: {
    width: "100%", backgroundColor: "#7C3AED", borderRadius: 14,
    paddingVertical: 14, alignItems: "center",
  },
  confirmTxt: { color: "#FFFFFF", fontWeight: "900", fontSize: 16, letterSpacing: 0.5 },

  choices: { width: "100%", gap: 8, marginTop: 4 },
  choiceBtn: {
    paddingVertical: 14, borderRadius: 12, borderWidth: 2,
    backgroundColor: "#F8FAFC", alignItems: "center",
    flexDirection: "row", justifyContent: "center", gap: 8,
  },
  choiceIcon: { fontSize: 18, color: "#475569" },
  choiceTxt: { fontSize: 15, fontWeight: "700" },

  enterBtn: {
    width: "100%", backgroundColor: "#7C3AED", borderRadius: 14,
    paddingVertical: 14, alignItems: "center",
  },
  enterTxt: { color: "#FFFFFF", fontWeight: "900", fontSize: 15, letterSpacing: 0.5 },
  cancelBtn: {
    width: "100%", paddingVertical: 12, alignItems: "center",
    borderRadius: 12, borderWidth: 1.5, borderColor: "#CBD5E1",
    backgroundColor: "#F8FAFC",
  },
  cancelTxt: { color: "#94A3B8", fontWeight: "700", fontSize: 14 },
});
