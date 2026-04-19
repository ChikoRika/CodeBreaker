import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Svg, { Circle, Line, Rect } from "react-native-svg";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { playDiceRoll, playTileStep } from "@/utils/SoundManager";

const { width: W } = Dimensions.get("window");

// ─── Tile types ───────────────────────────────────────────────────────────────

type TileType = "start" | "normal" | "battle" | "boss";

interface TileInfo {
  id: number;
  type: TileType;
  col: number;
  row: number;
  nextIds: number[];
}

const TILE_W   = 42;
const TILE_H   = 42;
const TILE_GAP = 6;
const UNIT     = TILE_W + TILE_GAP;
const COLS     = 6;
const ROWS     = 8;
const MAIN     = COLS * ROWS; // 48

const TILE_COLORS: Record<TileType, { bg: string; border: string; glow: string; label: string }> = {
  start:  { bg: "#0F3820", border: "#00FF88", glow: "#00FF88", label: "START" },
  normal: { bg: "#0D1B3E", border: "#4488FF", glow: "#2266FF", label: "" },
  battle: { bg: "#3A0D0D", border: "#FF4422", glow: "#FF4422", label: "⚔" },
  boss:   { bg: "#2D0A3E", border: "#FF00FF", glow: "#FF00FF", label: "👹" },
};

// ─── Map generation ───────────────────────────────────────────────────────────

function seededRand(seed: number) {
  let s = seed;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return (s >>> 0) / 0xFFFFFFFF; };
}

function generateDungeonMap(seed: number): TileInfo[] {
  const rand = seededRand(seed);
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

  // Branch 1: tile 5 (col=5, row=0) → tiles 48-51 (col=6, rows 0-3) → tile 18 (col=5, row=3)
  for (let b = 0; b < 4; b++) {
    tiles.push({
      id: MAIN + b,
      type: rand() < 0.4 ? "battle" : "normal",
      col: 6, row: b,
      nextIds: b < 3 ? [MAIN + b + 1] : [18],
    });
  }
  tiles[5].nextIds.push(MAIN); // fork

  // Branch 2: tile 29 (col=5, row=4) → tiles 52-55 (col=6, rows 4-7) → tile 42 (col=5, row=7)
  for (let b = 0; b < 4; b++) {
    tiles.push({
      id: MAIN + 4 + b,
      type: rand() < 0.4 ? "battle" : "normal",
      col: 6, row: b + 4,
      nextIds: b < 3 ? [MAIN + 4 + b + 1] : [42],
    });
  }
  tiles[29].nextIds.push(MAIN + 4); // fork

  return tiles;
}

function tilePos(tile: TileInfo) {
  return { x: tile.col * UNIT, y: tile.row * UNIT };
}

const MAP_W = 7 * UNIT; // cols 0-6
const MAP_H = 8 * UNIT; // rows 0-7

// ─── Neon tile renderer (SVG) ─────────────────────────────────────────────────

function TileMap({ tiles, playerTileId }: { tiles: TileInfo[]; playerTileId: number }) {
  const tileById: Record<number, TileInfo> = {};
  tiles.forEach((t) => (tileById[t.id] = t));

  return (
    <Svg width={MAP_W} height={MAP_H} style={StyleSheet.absoluteFill}>
      {/* Dark background */}
      <Rect x={0} y={0} width={MAP_W} height={MAP_H} fill="#07071A" />

      {/* Connection lines */}
      {tiles.map((tile) =>
        tile.nextIds.map((nid) => {
          const a = tilePos(tile);
          const b = tilePos(tileById[nid]);
          const ax = a.x + TILE_W / 2, ay = a.y + TILE_H / 2;
          const bx = b.x + TILE_W / 2, by = b.y + TILE_H / 2;
          const isBranch = tile.id >= MAIN || nid >= MAIN;
          return (
            <React.Fragment key={`l${tile.id}-${nid}`}>
              <Line x1={ax} y1={ay} x2={bx} y2={by} stroke={isBranch ? "#FF44CC44" : "#4488FF33"} strokeWidth={4} />
              <Line x1={ax} y1={ay} x2={bx} y2={by} stroke={isBranch ? "#FF44CC" : "#4488FF"} strokeWidth={1.5} strokeDasharray="4,4" />
            </React.Fragment>
          );
        })
      )}

      {/* Tile boxes */}
      {tiles.map((tile) => {
        const { x, y } = tilePos(tile);
        const c = TILE_COLORS[tile.type];
        const isPlayer = tile.id === playerTileId;
        const isFork   = tile.nextIds.length > 1;

        return (
          <React.Fragment key={`t${tile.id}`}>
            {/* Glow halo */}
            <Rect x={x - 4} y={y - 4} width={TILE_W + 8} height={TILE_H + 8} rx={10}
              fill={c.glow} opacity={isPlayer ? 0.4 : 0.1} />
            {/* Tile bg */}
            <Rect x={x} y={y} width={TILE_W} height={TILE_H} rx={7}
              fill={c.bg} stroke={isPlayer ? "#FFFF00" : c.border}
              strokeWidth={isPlayer ? 2.5 : isFork ? 2 : 1.5} opacity={1} />
            {/* Fork marker */}
            {isFork && (
              <Rect x={x + 2} y={y + 2} width={TILE_W - 4} height={TILE_H - 4} rx={5}
                fill="none" stroke={c.border} strokeWidth={1} strokeDasharray="3,3" opacity={0.6} />
            )}
          </React.Fragment>
        );
      })}

      {/* Player dot */}
      {(() => {
        const pt = tileById[playerTileId];
        if (!pt) return null;
        const { x, y } = tilePos(pt);
        const cx = x + TILE_W / 2, cy = y + TILE_H / 2;
        return (
          <>
            <Circle cx={cx} cy={cy} r={14} fill="#FFFF00" opacity={0.25} />
            <Circle cx={cx} cy={cy} r={9}  fill="#FFFF00" opacity={0.9} />
            <Circle cx={cx} cy={cy} r={4}  fill="#1A1A3E" opacity={1} />
          </>
        );
      })()}
    </Svg>
  );
}

// Overlay text labels on top of tiles (separate View layer)
function TileLabels({ tiles }: { tiles: TileInfo[] }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {tiles.map((tile) => {
        const { x, y } = tilePos(tile);
        const c = TILE_COLORS[tile.type];
        const label = tile.type === "start" ? "ST" : tile.type === "boss" ? "👹" : tile.type === "battle" ? "⚔" : `${tile.id}`;
        return (
          <View key={`lbl${tile.id}`} style={[labelStyles.wrap, { left: x, top: y, width: TILE_W, height: TILE_H }]}>
            <Text style={[labelStyles.txt, { color: c.border, fontSize: tile.type === "normal" ? 8 : 12 }]} numberOfLines={1}>
              {label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const labelStyles = StyleSheet.create({
  wrap: { position: "absolute", alignItems: "center", justifyContent: "center" },
  txt: { fontWeight: "900" },
});

// ─── Dice face ────────────────────────────────────────────────────────────────

function DiceFace({ value, rolling }: { value: number; rolling: boolean }) {
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (rolling) {
      Animated.loop(Animated.sequence([
        Animated.timing(scale, { toValue: 1.3, duration: 80, useNativeDriver: true }),
        Animated.timing(scale, { toValue: 0.9, duration: 80, useNativeDriver: true }),
      ])).start();
    } else {
      scale.stopAnimation();
      Animated.spring(scale, { toValue: 1, speed: 30, bounciness: 5, useNativeDriver: true }).start();
    }
  }, [rolling]);

  const FACES = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
  return (
    <Animated.Text style={[diceStyles.face, { transform: [{ scale }] }]}>
      {rolling ? "🎲" : value > 0 ? FACES[value] : "🎲"}
    </Animated.Text>
  );
}

const diceStyles = StyleSheet.create({
  face: { fontSize: 52 },
});

// ─── Dungeon Move Screen ──────────────────────────────────────────────────────

export default function DungeonMoveScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ dungeonId?: string }>();
  const dungeonId = Number(params.dungeonId ?? 1);
  const topPad = Platform.OS === "web" ? 44 : insets.top;
  const botPad = Platform.OS === "web" ? 24 : insets.bottom;

  const tiles = useMemo(() => generateDungeonMap(dungeonId * 42 + 7), [dungeonId]);
  const tileById = useMemo(() => {
    const m: Record<number, TileInfo> = {};
    tiles.forEach((t) => (m[t.id] = t));
    return m;
  }, [tiles]);

  const [playerTileId, setPlayerTileId] = useState(0);
  const [diceVal, setDiceVal]           = useState(0);
  const [rolling, setRolling]           = useState(false);
  const [isMoving, setIsMoving]         = useState(false);
  const [status, setStatus]             = useState("주사위를 굴려 모험을 시작하세요!");
  const [showFork, setShowFork]         = useState(false);
  const [forkChoices, setForkChoices]   = useState<number[]>([]);
  const [showTileEffect, setShowTileEffect] = useState<{ type: TileType; tileId: number } | null>(null);

  const forkResolveRef = useRef<((choice: number) => void) | null>(null);
  const movingRef      = useRef(false);

  const currentTile = tileById[playerTileId];

  const moveTo = useCallback((targetId: number) => {
    return new Promise<void>((resolve) => {
      setPlayerTileId(targetId);
      playTileStep();
      setTimeout(resolve, 380);
    });
  }, []);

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

  const rollDice = useCallback(async () => {
    if (rolling || isMoving) return;
    setRolling(true);
    setStatus("주사위 굴리는 중...");
    playDiceRoll();

    // Animate dice for 1s
    let tempVal = 1;
    const interval = setInterval(() => {
      tempVal = Math.ceil(Math.random() * 6);
      setDiceVal(tempVal);
    }, 90);

    await new Promise((r) => setTimeout(r, 1000));
    clearInterval(interval);
    const result = Math.ceil(Math.random() * 6);
    setDiceVal(result);
    setRolling(false);
    setIsMoving(true);
    movingRef.current = true;
    setStatus(`${result}칸 이동합니다!`);

    const finalId = await moveSteps(result, playerTileId);
    setIsMoving(false);
    movingRef.current = false;

    const landed = tileById[finalId];
    if (landed) {
      if (landed.type === "battle") {
        setStatus("⚔️ 전투 타일! 적이 나타났습니다!");
        setShowTileEffect({ type: "battle", tileId: finalId });
      } else if (landed.type === "boss") {
        setStatus("👹 보스 타일! 강력한 적이 기다리고 있습니다!");
        setShowTileEffect({ type: "boss", tileId: finalId });
      } else if (landed.type === "start") {
        setStatus("🌿 시작 지점으로 돌아왔습니다.");
      } else {
        setStatus("일반 타일. 계속 모험하세요!");
      }
    }
  }, [rolling, isMoving, playerTileId, moveSteps, tileById]);

  const TILE_NAMES: Record<TileType, string> = {
    start: "시작", normal: "일반", battle: "일반 전투", boss: "보스 전투",
  };
  const currentTypeName = TILE_NAMES[currentTile?.type ?? "normal"];

  const enterBattle = () => {
    setShowTileEffect(null);
    router.push({ pathname: "/battle", params: { dungeonId: String(dungeonId), tileType: showTileEffect?.type } });
  };

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      {/* Dark neon background */}
      <View style={styles.bg} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} activeOpacity={0.8}>
          <Text style={styles.backBtnTxt}>← 던전 목록</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>던전 {dungeonId}</Text>
        <View style={styles.stepBadge}>
          <Text style={styles.stepTxt}>타일 {playerTileId + 1}/{tiles.length}</Text>
        </View>
      </View>

      {/* Tile type legend */}
      <View style={styles.legendRow}>
        {(["start", "normal", "battle", "boss"] as TileType[]).map((t) => (
          <View key={t} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: TILE_COLORS[t].border }]} />
            <Text style={styles.legendTxt}>{TILE_NAMES[t]}</Text>
          </View>
        ))}
      </View>

      {/* Tile map */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.mapScrollH}
        bounces={false}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.mapScrollV}
          bounces={false}
        >
          <View style={{ width: MAP_W, height: MAP_H }}>
            <TileMap tiles={tiles} playerTileId={playerTileId} />
            <TileLabels tiles={tiles} />
          </View>
        </ScrollView>
      </ScrollView>

      {/* Bottom panel */}
      <View style={[styles.bottomPanel, { paddingBottom: botPad + 10 }]}>
        {/* Current tile info */}
        <View style={styles.currentTileRow}>
          <View style={[styles.currentTileDot, { backgroundColor: TILE_COLORS[currentTile?.type ?? "normal"].border }]} />
          <Text style={styles.currentTileLabel}>현재: <Text style={{ color: TILE_COLORS[currentTile?.type ?? "normal"].border, fontWeight: "800" }}>{currentTypeName}</Text></Text>
        </View>
        <Text style={styles.statusText} numberOfLines={2}>{status}</Text>

        {/* Dice area */}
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

      {/* Fork choice modal */}
      <Modal visible={showFork} transparent animationType="fade">
        <View style={modalStyles.overlay}>
          <View style={modalStyles.card}>
            <Text style={modalStyles.title}>🔀 갈림길</Text>
            <Text style={modalStyles.sub}>어느 경로로 이동하시겠습니까?</Text>
            <View style={modalStyles.choices}>
              {forkChoices.map((cid, i) => {
                const ct = tileById[cid];
                return (
                  <TouchableOpacity key={cid} style={[modalStyles.choiceBtn, { borderColor: TILE_COLORS[ct?.type ?? "normal"].border }]} onPress={() => chooseFork(cid)} activeOpacity={0.8}>
                    <Text style={modalStyles.choiceIcon}>{i === 0 ? "→" : "↓"}</Text>
                    <Text style={[modalStyles.choiceTxt, { color: TILE_COLORS[ct?.type ?? "normal"].border }]}>
                      {TILE_NAMES[ct?.type ?? "normal"]} 경로
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>

      {/* Tile effect modal (battle / boss) */}
      <Modal visible={!!showTileEffect} transparent animationType="slide">
        <View style={modalStyles.overlay}>
          <View style={modalStyles.card}>
            <Text style={{ fontSize: 52, textAlign: "center" }}>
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
              <TouchableOpacity style={[modalStyles.choiceBtn, { backgroundColor: "#6C3AED", borderColor: "#6C3AED" }]} onPress={enterBattle} activeOpacity={0.8}>
                <Text style={[modalStyles.choiceTxt, { color: "#FFFFFF", fontWeight: "900" }]}>⚔️ 전투 시작!</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[modalStyles.choiceBtn, { borderColor: "#556677" }]} onPress={() => setShowTileEffect(null)} activeOpacity={0.8}>
                <Text style={[modalStyles.choiceTxt, { color: "#778899" }]}>취소</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#07071A" },
  bg: { ...StyleSheet.absoluteFillObject, backgroundColor: "#07071A" },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 14, paddingVertical: 10,
  },
  backBtn: { paddingHorizontal: 10, paddingVertical: 6, backgroundColor: "#1A1A3E", borderRadius: 8, borderWidth: 1, borderColor: "#4488FF55" },
  backBtnTxt: { color: "#7799FF", fontWeight: "700", fontSize: 12 },
  headerTitle: { color: "#FFFFFF", fontWeight: "900", fontSize: 16, letterSpacing: 1 },
  stepBadge: { backgroundColor: "#1A1A3E", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: "#4488FF55" },
  stepTxt: { color: "#7799FF", fontWeight: "700", fontSize: 11 },
  legendRow: { flexDirection: "row", justifyContent: "center", gap: 12, paddingBottom: 8, paddingHorizontal: 10 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendTxt: { fontSize: 9, color: "#AABBCC", fontWeight: "600" },
  mapScrollH: { padding: 8 },
  mapScrollV: { flexGrow: 0 },
  bottomPanel: {
    backgroundColor: "#0D1030",
    borderTopWidth: 1, borderTopColor: "#2244FF44",
    paddingHorizontal: 16, paddingTop: 12, gap: 8,
  },
  currentTileRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  currentTileDot: { width: 10, height: 10, borderRadius: 5 },
  currentTileLabel: { color: "#AABBCC", fontSize: 12, fontWeight: "600" },
  statusText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700", minHeight: 34, lineHeight: 17 },
  diceRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  rollBtn: {
    flex: 1, backgroundColor: "#6C3AED", borderRadius: 14,
    paddingVertical: 14, alignItems: "center",
    borderWidth: 1.5, borderColor: "#9966FF",
  },
  rollBtnDisabled: { backgroundColor: "#2A2A4E", borderColor: "#3344AA" },
  rollBtnTxt: { color: "#FFFFFF", fontWeight: "900", fontSize: 15, letterSpacing: 0.5 },
});

const modalStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.65)", justifyContent: "center", alignItems: "center", padding: 24 },
  card: { width: "100%", maxWidth: 340, backgroundColor: "#0D1030", borderRadius: 20, padding: 22, gap: 10, borderWidth: 1, borderColor: "#4488FF55", alignItems: "center" },
  title: { fontSize: 20, fontWeight: "900", color: "#FFFFFF" },
  sub: { fontSize: 13, color: "#AABBCC", textAlign: "center" },
  choices: { width: "100%", gap: 8, marginTop: 6 },
  choiceBtn: { paddingVertical: 14, borderRadius: 12, borderWidth: 1.5, backgroundColor: "#1A1A3E", alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 8 },
  choiceIcon: { fontSize: 18, color: "#FFFFFF" },
  choiceTxt: { fontSize: 14, fontWeight: "700" },
});
