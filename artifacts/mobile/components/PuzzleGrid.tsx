import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  LayoutChangeEvent,
  Platform,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  useGame,
  BlockColor,
  Block,
  NormalBlock,
  Obstacle1Block,
  Element,
  GRID_COLS,
  GRID_ROWS,
  FEVER_MAX,
  GiantBlock,
  ELEMENT_COLOR,
} from "@/context/GameContext";

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get("window");

/** Gap between adjacent cells (px). */
const GRID_GAP = 5;

export type GridMetrics = {
  cellSize: number;
  gap: number;
  borderRadius: number;
};

/** `min` = letterbox both axes (OK on web). `heightFirst` = fill card height on mobile, shrink if wider than card. */
function computeGridMetrics(
  cardW: number,
  cardH: number,
  mode: "min" | "heightFirst" = "min"
): GridMetrics {
  const gap = GRID_GAP;
  const w = Math.max(1, cardW);
  const h = Math.max(1, cardH);
  const byW = (w - gap * (GRID_COLS - 1)) / GRID_COLS;
  const byH = (h - gap * (GRID_ROWS - 1)) / GRID_ROWS;
  let raw: number;
  if (mode === "heightFirst") {
    const tryH = byH;
    const gridWIfTryH = GRID_COLS * tryH + (GRID_COLS - 1) * gap;
    raw = gridWIfTryH <= w + 0.5 ? tryH : byW;
  } else {
    raw = Math.min(byW, byH);
  }
  const cellSize = Math.max(10, raw);
  return {
    cellSize,
    gap,
    borderRadius: Math.round(Math.max(4, cellSize * 0.22)),
  };
}

function gridPixelWidth(m: GridMetrics): number {
  return GRID_COLS * m.cellSize + (GRID_COLS - 1) * m.gap;
}
function gridPixelHeight(m: GridMetrics): number {
  return GRID_ROWS * m.cellSize + (GRID_ROWS - 1) * m.gap;
}

// ─── Palette ───────────────────────────────────────────────────────────────────

const BLOCK_PALETTE: Record<BlockColor, { base: string; shadow: string; textColor: string }> = {
  red:    { base: "#FF4B7E", shadow: "#CC2A5B", textColor: "#fff" },
  blue:   { base: "#2BC5E8", shadow: "#1890AA", textColor: "#fff" },
  green:  { base: "#3DCCA8", shadow: "#1F9980", textColor: "#fff" },
  yellow: { base: "#FFD03A", shadow: "#CCAA00", textColor: "#111" },
  pink:   { base: "#FF8EC7", shadow: "#CC5A99", textColor: "#fff" },
};

// Element emoji
const ELEMENT_EMOJI: Record<BlockColor, string> = {
  red:    "🔥",
  blue:   "💧",
  green:  "🌀",
  yellow: "⚡",
  pink:   "💊",
};

// ─── Sparkle ring ─────────────────────────────────────────────────────────────

function SparkleRing({ borderRadius }: { borderRadius: number }) {
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 0.25, duration: 220, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 1,    duration: 220, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, []);
  return (
    <Animated.View
      style={[styles.sparkleRing, { borderRadius: borderRadius + 4, opacity: pulse }]}
      pointerEvents="none"
    />
  );
}

// ─── Normal block cell ────────────────────────────────────────────────────────

function NormalBlockCell({ block, isSelected, isPath, isLocked, isTurnMatch, metrics }: {
  block: NormalBlock; isSelected: boolean; isPath: boolean; isLocked: boolean; isTurnMatch: boolean;
  metrics: GridMetrics;
}) {
  const { cellSize: CELL_SIZE, borderRadius: BORDER_RADIUS } = metrics;
  const pal       = BLOCK_PALETTE[block.color];
  const dropAnim  = useRef(new Animated.Value(-Math.max(40, CELL_SIZE))).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const blinkAnim = useRef(new Animated.Value(0)).current;
  const blinkLoopRef = useRef<Animated.CompositeAnimation | null>(null);
  const mountedRef = useRef(false);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      Animated.spring(dropAnim, { toValue: 0, speed: 22, bounciness: 4, useNativeDriver: true }).start();
    }
  }, []);

  useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: isSelected ? 1.14 : isPath ? 1.08 : 1,
      speed: 36, bounciness: 2, useNativeDriver: true,
    }).start();
  }, [isSelected, isPath]);

  useEffect(() => {
    if (isTurnMatch && !isLocked) {
      blinkLoopRef.current?.stop();
      blinkAnim.setValue(0);
      blinkLoopRef.current = Animated.loop(
        Animated.sequence([
          Animated.timing(blinkAnim, { toValue: 1, duration: 420, useNativeDriver: true }),
          Animated.timing(blinkAnim, { toValue: 0, duration: 420, useNativeDriver: true }),
        ])
      );
      blinkLoopRef.current.start();
      return () => {
        blinkLoopRef.current?.stop();
        blinkAnim.setValue(0);
      };
    }
    blinkLoopRef.current?.stop();
    blinkAnim.setValue(0);
  }, [isTurnMatch, isLocked, blinkAnim]);

  return (
    <Animated.View
      style={[styles.cellOuter, {
        width: CELL_SIZE, height: CELL_SIZE,
        transform: [{ translateY: dropAnim }, { scale: scaleAnim }],
        opacity: isLocked ? 0.45 : 1,
      }]}
      pointerEvents="none"
    >
      <View style={[styles.cellShadow, { backgroundColor: pal.shadow, borderRadius: BORDER_RADIUS }]} />
      <View style={[styles.cellFace, {
        width: CELL_SIZE, height: CELL_SIZE,
        backgroundColor: pal.base, borderRadius: BORDER_RADIUS,
      }]}>
        <Text style={[styles.levelNum, {
          color: pal.textColor,
          fontSize: Math.round(CELL_SIZE * 0.36),
          lineHeight: Math.round(CELL_SIZE * 0.38),
        }]}>{block.level}</Text>
        <Text style={{
          fontSize: Math.round(CELL_SIZE * 0.28),
          lineHeight: Math.round(CELL_SIZE * 0.32),
        }}>{ELEMENT_EMOJI[block.color]}</Text>
      </View>
      {(isSelected || isPath) && <SparkleRing borderRadius={BORDER_RADIUS} />}
      {isTurnMatch && !isLocked && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.turnMatchBlink,
            {
              borderRadius: BORDER_RADIUS,
              backgroundColor: pal.base,
              opacity: blinkAnim.interpolate({ inputRange: [0, 1], outputRange: [0.08, 0.78] }),
            },
          ]}
        />
      )}
      {isLocked && (
        <View style={[styles.lockOverlay, { borderRadius: BORDER_RADIUS }]}>
          <Text style={{ fontSize: Math.round(CELL_SIZE * 0.35) }}>⛓️</Text>
        </View>
      )}
    </Animated.View>
  );
}

// ─── Obstacle1 block (boss thumbnail + hp count) ──────────────────────────────

function Obstacle1Cell({ block, isSelected, isPath, metrics }: {
  block: Obstacle1Block; isSelected: boolean; isPath: boolean; metrics: GridMetrics;
}) {
  const { cellSize: CELL_SIZE, borderRadius: BORDER_RADIUS } = metrics;
  const pal      = BLOCK_PALETTE[block.color];
  const dropAnim = useRef(new Animated.Value(-Math.max(40, CELL_SIZE))).current;
  const mountedRef = useRef(false);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      Animated.spring(dropAnim, { toValue: 0, speed: 22, bounciness: 4, useNativeDriver: true }).start();
    }
  }, []);

  return (
    <Animated.View
      style={[styles.cellOuter, {
        width: CELL_SIZE, height: CELL_SIZE,
        transform: [{ translateY: dropAnim }],
      }]}
      pointerEvents="none"
    >
      <View style={[styles.cellShadow, { backgroundColor: "#555", borderRadius: BORDER_RADIUS }]} />
      <View style={[styles.cellFace, {
        width: CELL_SIZE, height: CELL_SIZE,
        backgroundColor: pal.base,
        borderRadius: BORDER_RADIUS,
        borderWidth: 2.5,
        borderColor: "#444",
      }]}>
        {/* Mini boss thumbnail */}
        <View style={styles.obs1BossThumb}>
          <Text style={{ fontSize: Math.round(CELL_SIZE * 0.38) }}>👾</Text>
        </View>
        {/* HP count at bottom */}
        <View style={styles.obs1HpBadge}>
          <Text style={{ fontSize: Math.round(CELL_SIZE * 0.28), fontWeight: "900", color: "#FFF" }}>{block.hp}</Text>
        </View>
      </View>
      {(isSelected || isPath) && <SparkleRing borderRadius={BORDER_RADIUS} />}
    </Animated.View>
  );
}

// ─── Obstacle2 block (dark gray, immovable) ───────────────────────────────────

function Obstacle2Cell({ metrics }: { metrics: GridMetrics }) {
  const { cellSize: CELL_SIZE, borderRadius: BORDER_RADIUS } = metrics;
  return (
    <View style={[styles.cellOuter, { width: CELL_SIZE, height: CELL_SIZE }]} pointerEvents="none">
      <View style={[styles.cellShadow, { backgroundColor: "#222", borderRadius: BORDER_RADIUS }]} />
      <View style={[styles.cellFace, {
        width: CELL_SIZE, height: CELL_SIZE,
        backgroundColor: "#444",
        borderRadius: BORDER_RADIUS,
        borderWidth: 2,
        borderColor: "#333",
      }]}>
        <Text style={{ fontSize: Math.round(CELL_SIZE * 0.45) }}>🪨</Text>
      </View>
    </View>
  );
}

function hasPlayableChain(grid: Block[][], lockedColors: BlockColor[] = []): boolean {
  const seen = Array.from({ length: GRID_ROWS }, () => Array.from({ length: GRID_COLS }, () => false));
  const locked = new Set(lockedColors);
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      if (seen[r][c]) continue;
      const cell = grid[r]?.[c];
      if (!cell || (cell.kind !== "normal" && cell.kind !== "obstacle1")) continue;
      const color = cell.kind === "normal" ? cell.color : cell.color;
      if (locked.has(color)) continue;
      let count = 0;
      const q: Array<[number, number]> = [[r, c]];
      seen[r][c] = true;
      while (q.length) {
        const [cr, cc] = q.pop()!;
        count++;
        const dirs: Array<[number, number]> = [[1,0],[-1,0],[0,1],[0,-1]];
        for (const [dr, dc] of dirs) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (nr < 0 || nr >= GRID_ROWS || nc < 0 || nc >= GRID_COLS) continue;
          if (seen[nr][nc]) continue;
          const ncCell = grid[nr]?.[nc];
          if (!ncCell || (ncCell.kind !== "normal" && ncCell.kind !== "obstacle1")) continue;
          const nColor = ncCell.kind === "normal" ? ncCell.color : ncCell.color;
          if (nColor !== color || locked.has(nColor)) continue;
          seen[nr][nc] = true;
          q.push([nr, nc]);
        }
      }
      if (count >= 3) return true;
    }
  }
  return false;
}

// ─── Element → Giant block color mapping ──────────────────────────────────────

const GIANT_EL_COLORS: Record<string, { bg: string; border: string; glow: string }> = {
  fire:  { bg: "#FF4B7E", border: "#FF99BB", glow: "#FF4B7E" },
  water: { bg: "#2BC5E8", border: "#80E4FF", glow: "#2BC5E8" },
  wind:  { bg: "#3DCCA8", border: "#80FFD0", glow: "#3DCCA8" },
  light: { bg: "#FFD03A", border: "#FFE88A", glow: "#FFD03A" },
};

// ─── Giant block overlay — element-colored, shows owning ally thumbnail ───────

function GiantBlockOverlay({
  giant,
  onTap,
  ownerName,
  ownerColor,
  metrics,
}: {
  giant: GiantBlock;
  onTap: () => void;
  ownerName: string;
  ownerColor: string;
  metrics: GridMetrics;
}) {
  const { cellSize: CELL_SIZE, gap: CELL_GAP, borderRadius: BR } = metrics;
  const sizeW = giant.size * CELL_SIZE + (giant.size - 1) * CELL_GAP;
  const left  = giant.col * (CELL_SIZE + CELL_GAP);
  const top   = giant.row * (CELL_SIZE + CELL_GAP);
  const pulseAnim = useRef(new Animated.Value(0.85)).current;
  const scaleAnim = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    Animated.spring(scaleAnim, { toValue: 1, speed: 14, bounciness: 8, useNativeDriver: true }).start();
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1,    duration: 500, useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 0.75, duration: 500, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, []);

  const borderR = BR * 1.4;
  const thumbSize = Math.round(sizeW * 0.4);
  const elColors = GIANT_EL_COLORS[giant.element] ?? GIANT_EL_COLORS.fire;

  return (
    <Animated.View
      style={{
        position: "absolute",
        left, top,
        width: sizeW,
        height: sizeW,
        transform: [{ scale: scaleAnim }],
        zIndex: 200,
        elevation: 20,
      }}
    >
      <TouchableOpacity onPress={onTap} activeOpacity={0.8} style={{ flex: 1 }}>
        <Animated.View style={[styles.giantBlock, {
          backgroundColor: elColors.bg,
          borderRadius: borderR,
          borderColor: elColors.border,
          opacity: pulseAnim,
          width: sizeW, height: sizeW,
          shadowColor: elColors.glow,
          shadowRadius: 10, shadowOpacity: 0.6, elevation: 8,
        }]}>
          <View style={styles.giantInner}>
            {/* Ally thumbnail */}
            <View
              style={{
                width: thumbSize,
                height: thumbSize,
                borderRadius: thumbSize / 2,
                borderWidth: 2,
                borderColor: "rgba(255,255,255,0.7)",
                marginBottom: 3,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: ownerColor,
              }}
            >
              <Text style={{ color: "#fff", fontSize: Math.max(10, Math.floor(thumbSize * 0.26)), fontWeight: "900" }}>
                {ownerName.slice(0, 2).toUpperCase()}
              </Text>
            </View>
            <Text style={styles.giantLabel}>{giant.size}×{giant.size} GIANT</Text>
            <Text style={styles.giantTapHint}>탭으로 발동!</Text>
          </View>
          <View style={[styles.giantCornerGlow, { backgroundColor: elColors.border }]} />
        </Animated.View>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ─── Block break effect ───────────────────────────────────────────────────────

const PARTICLE_COUNT = 12;

function BlockBreakEffect({ row, col, color, metrics }: { row: number; col: number; color: string; metrics: GridMetrics }) {
  const { cellSize: CELL_SIZE, gap: CELL_GAP } = metrics;
  const anims = useRef(
    Array.from({ length: PARTICLE_COUNT }, () => ({
      xy: new Animated.ValueXY({ x: 0, y: 0 }),
      op: new Animated.Value(1),
      sc: new Animated.Value(1.2),
    }))
  ).current;
  const shockwave   = useRef(new Animated.Value(0)).current;
  const shockOp     = useRef(new Animated.Value(0.8)).current;
  const centerFlash = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const animations = anims.map((a, i) => {
      const angle = (Math.PI * 2 * i) / PARTICLE_COUNT;
      const dist  = CELL_SIZE * (0.7 + (i % 3) * 0.22);
      return Animated.parallel([
        Animated.timing(a.xy, { toValue: { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist }, duration: 480, useNativeDriver: true }),
        Animated.timing(a.op, { toValue: 0,   duration: 480, useNativeDriver: true }),
        Animated.timing(a.sc, { toValue: 0.1, duration: 480, useNativeDriver: true }),
      ]);
    });
    Animated.parallel([
      ...animations,
      Animated.parallel([
        Animated.timing(shockwave, { toValue: CELL_SIZE * 1.6, duration: 400, useNativeDriver: false }),
        Animated.timing(shockOp,   { toValue: 0,               duration: 400, useNativeDriver: false }),
      ]),
      Animated.timing(centerFlash, { toValue: 0, duration: 120, useNativeDriver: false }),
    ]).start();
  }, [CELL_SIZE]);

  const bx = col * (CELL_SIZE + CELL_GAP) + CELL_SIZE / 2;
  const by = row * (CELL_SIZE + CELL_GAP) + CELL_SIZE / 2;

  return (
    <>
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute", left: bx, top: by,
          width: shockwave, height: shockwave,
          marginLeft: shockwave.interpolate({ inputRange: [0, CELL_SIZE * 1.6], outputRange: [0, -(CELL_SIZE * 0.8)] }),
          marginTop:  shockwave.interpolate({ inputRange: [0, CELL_SIZE * 1.6], outputRange: [0, -(CELL_SIZE * 0.8)] }),
          borderRadius: shockwave, borderWidth: 3, borderColor: color, opacity: shockOp,
        }}
      />
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: bx - CELL_SIZE * 0.4, top: by - CELL_SIZE * 0.4,
          width: CELL_SIZE * 0.8, height: CELL_SIZE * 0.8,
          borderRadius: CELL_SIZE * 0.4, backgroundColor: "#FFFFFF", opacity: centerFlash,
        }}
      />
      {anims.map((a, i) => (
        <Animated.View
          key={i}
          pointerEvents="none"
          style={{
            position: "absolute", left: bx - 7, top: by - 7,
            width: 14, height: 14,
            backgroundColor: i % 2 === 0 ? color : "#FFFFFF",
            borderRadius: i % 3 === 0 ? 7 : 2,
            borderWidth: 1.5, borderColor: "rgba(255,255,255,0.5)",
            transform: [{ translateX: a.xy.x }, { translateY: a.xy.y }, { scale: a.sc }],
            opacity: a.op,
          }}
        />
      ))}
    </>
  );
}

// ─── Lightning line ───────────────────────────────────────────────────────────

function seededJitter(s: number): number {
  const x = Math.sin(s * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function LightningLine({ path, color, metrics }: { path: [number, number][]; color: string; metrics: GridMetrics }) {
  const { cellSize: CELL_SIZE, gap: CELL_GAP } = metrics;
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (path.length < 2) return;
    const id = setInterval(() => setTick((t) => t + 1), 75);
    return () => clearInterval(id);
  }, [path.length]);
  if (path.length < 2) return null;

  const segs: React.ReactElement[] = [];
  path.slice(0, -1).forEach((pos, si) => {
    const next = path[si + 1];
    const x1 = pos[1]  * (CELL_SIZE + CELL_GAP) + CELL_SIZE / 2;
    const y1 = pos[0]  * (CELL_SIZE + CELL_GAP) + CELL_SIZE / 2;
    const x2 = next[1] * (CELL_SIZE + CELL_GAP) + CELL_SIZE / 2;
    const y2 = next[0] * (CELL_SIZE + CELL_GAP) + CELL_SIZE / 2;
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.sqrt(dx * dx + dy * dy);
    const nx = -dy / len, ny = dx / len;
    const PTS = 5, JITTER = CELL_SIZE * 0.30;
    let px = x1, py = y1;
    for (let j = 1; j <= PTS; j++) {
      const t   = j / PTS;
      const mx  = x1 + dx * t, my = y1 + dy * t;
      const rnd = seededJitter(tick * 37 + si * 97 + j * 13) * 2 - 1;
      const off = j < PTS ? rnd * JITTER * (1 - t * 0.3) : 0;
      const cx = mx + nx * off, cy = my + ny * off;
      const sdx = cx - px, sdy = cy - py;
      const slen = Math.sqrt(sdx * sdx + sdy * sdy);
      const angle = (Math.atan2(sdy, sdx) * 180) / Math.PI;
      const rotate = `${angle}deg`;
      segs.push(<View key={`g${si}-${j}`} style={[{ position: "absolute", left: px, top: py - 5, width: slen, height: 10, backgroundColor: `${color}33`, borderRadius: 5 }, { transform: [{ rotate }, { translateX: 0 }], transformOrigin: "0 50%" } as any]} />);
      segs.push(<View key={`c${si}-${j}`} style={[{ position: "absolute", left: px, top: py - 2, width: slen, height: 4, backgroundColor: color, borderRadius: 2 }, { transform: [{ rotate }], transformOrigin: "0 50%" } as any]} />);
      segs.push(<View key={`w${si}-${j}`} style={[{ position: "absolute", left: px, top: py - 0.5, width: slen, height: 1.5, backgroundColor: "#FFFFFF" }, { transform: [{ rotate }], transformOrigin: "0 50%" } as any]} />);
      px = cx; py = cy;
    }
    segs.push(<View key={`nd${si}`} style={{ position: "absolute", left: x1 - 4, top: y1 - 4, width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />);
  });
  return <View style={StyleSheet.absoluteFill} pointerEvents="none">{segs}</View>;
}

// ─── Rock drop cell (낙석 주의 퍼즐 내 낙석 애니메이션) ──────────────────────────
function RockDropCell({ row, col, metrics }: { row: number; col: number; metrics: GridMetrics }) {
  const { cellSize: CELL_SIZE, gap: CELL_GAP, borderRadius: BORDER_RADIUS } = metrics;
  const fallAnim  = useRef(new Animated.Value(-CELL_SIZE * 2)).current;
  const fadeAnim  = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fallAnim, { toValue: 0, duration: 480, useNativeDriver: true }),
      Animated.sequence([
        Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
        Animated.timing(fadeAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]),
    ]).start();
  }, []);

  const left = col * (CELL_SIZE + CELL_GAP);
  const top  = row * (CELL_SIZE + CELL_GAP);

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        left,
        top,
        width: CELL_SIZE,
        height: CELL_SIZE,
        zIndex: 80,
        opacity: fadeAnim,
        transform: [{ translateY: fallAnim }],
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(100,80,60,0.85)",
        borderRadius: BORDER_RADIUS,
        borderWidth: 2,
        borderColor: "#7A5C3A",
      }}
    >
      <Text style={{ fontSize: CELL_SIZE * 0.55 }}>🪨</Text>
    </Animated.View>
  );
}

// ─── Fever gauge ──────────────────────────────────────────────────────────────

function FeverGauge({ gauge, isFever, secsLeft, feverTimerPct }: {
  gauge: number; isFever: boolean; secsLeft: number; feverTimerPct: number;
}) {
  const displayPct = isFever ? feverTimerPct : gauge / FEVER_MAX;
  const anim       = useRef(new Animated.Value(displayPct)).current;
  const pulseOp    = useRef(new Animated.Value(1)).current;
  const neonOp     = useRef(new Animated.Value(0)).current;
  const fusePulse  = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, { toValue: displayPct, duration: 280, useNativeDriver: false }).start();
  }, [displayPct]);

  useEffect(() => {
    if (isFever) {
      const pulseLoop = Animated.loop(Animated.sequence([
        Animated.timing(pulseOp, { toValue: 0.55, duration: 200, useNativeDriver: false }),
        Animated.timing(pulseOp, { toValue: 1,    duration: 200, useNativeDriver: false }),
      ]));
      pulseLoop.start();
      const neonLoop = Animated.loop(Animated.sequence([
        Animated.timing(neonOp, { toValue: 1,    duration: 90, useNativeDriver: true }),
        Animated.timing(neonOp, { toValue: 0.15, duration: 90, useNativeDriver: true }),
      ]));
      neonLoop.start();
      const fuseLoop = Animated.loop(Animated.sequence([
        Animated.timing(fusePulse, { toValue: 1,   duration: 130, useNativeDriver: false }),
        Animated.timing(fusePulse, { toValue: 0.2, duration: 130, useNativeDriver: false }),
      ]));
      fuseLoop.start();
      return () => { pulseLoop.stop(); neonLoop.stop(); fuseLoop.stop(); };
    }
    pulseOp.setValue(1); neonOp.setValue(0); fusePulse.setValue(0);
  }, [isFever]);

  // Always orange fill + white remaining area for clear left-to-right progression.
  const borderColor = "#F97316";
  const fillColor   = "#F97316";
  const fuseColor   = displayPct < 0.18 ? "#FF2200" : "#FF9900";

  return (
    <View style={[styles.gaugeRow, Platform.OS !== "web" && styles.gaugeRowCompact]}>
      <Text style={[styles.gaugeLabel, { color: isFever ? "#FF8800" : "#8B69E6" }]}>
        {isFever ? `🔥 ${secsLeft}초` : "FEVER"}
      </Text>
      {/* HP-bar style container with colored border */}
      <View style={[styles.gaugeWrap, { borderWidth: 2, borderColor, borderRadius: 6, padding: 1 }]}>
        {isFever && <Animated.View style={[styles.neonGaugeBorder, { opacity: neonOp }]} />}
        <View style={[styles.gaugeBg, { borderRadius: 4, backgroundColor: "#FFFFFF" }, Platform.OS !== "web" && styles.gaugeBgCompact]}>
          <Animated.View style={[styles.gaugeFill, {
            backgroundColor: fillColor,
            borderRadius: 4,
            width: anim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
            opacity: isFever ? pulseOp : (displayPct <= 0 ? 0 : 1),
          }]} />
          {[20, 40, 60, 80].map((p) => (
            <View key={p} style={[styles.gaugeTick, { left: `${p}%` as any }]} />
          ))}
        </View>
        {isFever && (
          <Animated.View style={[styles.fuseSpark, {
            left: `${Math.max(0, Math.min(1, displayPct)) * 100}%` as any,
            backgroundColor: fuseColor,
            opacity: fusePulse,
          }]} />
        )}
      </View>
      {isFever && <Text style={styles.feverTag}>FEVER!</Text>}
    </View>
  );
}

// ─── Main PuzzleGrid ──────────────────────────────────────────────────────────

export default function PuzzleGrid({ onAttack }: {
  onAttack?: (element: Element) => void;
}) {
  const {
    grid, giants, linkPath, feverGauge, isFever, feverSecsLeft, feverTimerPct,
    startLink, extendLink, endLink, handleGiantTap, attackEvents,
    blockBreakEvent, combatHits, isPuzzleLocked, lockedColors, battlePhase,
    rockDropCells,
    allies,
    currentAllyIdx,
    rerollBoard,
  } = useGame();

  const isPuzzleLockedRef = useRef(isPuzzleLocked);
  useEffect(() => { isPuzzleLockedRef.current = isPuzzleLocked; }, [isPuzzleLocked]);

  // Puzzle dim during ACTION_PHASE and BOSS_PHASE (item 7)
  const dimAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const shouldDim = battlePhase === "BOSS_PHASE" || battlePhase === "ACTION_PHASE";
    Animated.timing(dimAnim, {
      toValue: shouldDim ? 0.38 : 0,
      duration: 180, useNativeDriver: true,
    }).start();
  }, [battlePhase]);

  // Ally hit red flash
  const allyFlashOp  = useRef(new Animated.Value(0)).current;
  const lastHitIdRef = useRef<string | null>(null);
  const flashAnimRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (!combatHits.length) return;
    const latest = combatHits[combatHits.length - 1];
    if (latest.id === lastHitIdRef.current || latest.targetType !== "ally" || latest.heal) return;
    lastHitIdRef.current = latest.id;
    const strength = latest.strong ? 0.4 : 0.25;
    flashAnimRef.current?.stop();
    flashAnimRef.current = Animated.sequence([
      Animated.timing(allyFlashOp, { toValue: strength, duration: 70,  useNativeDriver: true }),
      Animated.timing(allyFlashOp, { toValue: 0,        duration: 450, useNativeDriver: true }),
    ]);
    flashAnimRef.current.start();
  }, [combatHits]);

  const [breakEffects, setBreakEffects] = useState<
    Array<{ id: string; row: number; col: number; color: string }>
  >([]);

  useEffect(() => {
    if (!blockBreakEvent) return;
    const newEffects = blockBreakEvent.items.map((item) => ({
      id: `${blockBreakEvent.id}-${item.row}-${item.col}`,
      row: item.row, col: item.col,
      color: BLOCK_PALETTE[item.color]?.base ?? "#FF4B7E",
    }));
    setBreakEffects((prev) => [...prev, ...newEffects]);
    const ids = new Set(newEffects.map((e) => e.id));
    const timer = setTimeout(() => {
      setBreakEffects((prev) => prev.filter((e) => !ids.has(e.id)));
    }, 550);
    return () => clearTimeout(timer);
  }, [blockBreakEvent]);

  const [puzzleCardWH, setPuzzleCardWH] = useState(() => ({
    w: SCREEN_W,
    h: Math.round(Math.min(SCREEN_H * 0.32, 380)),
  }));
  const gridFitMode = Platform.OS === "web" ? "min" : "heightFirst";
  const m = useMemo(
    () => computeGridMetrics(puzzleCardWH.w, puzzleCardWH.h, gridFitMode),
    [puzzleCardWH.w, puzzleCardWH.h, gridFitMode]
  );
  const touchMetricsRef = useRef(m);
  useEffect(() => { touchMetricsRef.current = m; }, [m]);

  const onPuzzleCardLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width < 2 || height < 2) return;
    setPuzzleCardWH((prev) => (prev.w === width && prev.h === height ? prev : { w: width, h: height }));
  }, []);

  const startLinkRef    = useRef(startLink);
  const extendLinkRef   = useRef(extendLink);
  const endLinkRef      = useRef(endLink);
  const handleGiantRef  = useRef(handleGiantTap);
  const gridRef         = useRef(grid);
  const giantsRef       = useRef(giants);
  const onAttackRef     = useRef(onAttack);

  useEffect(() => { startLinkRef.current    = startLink;    }, [startLink]);
  useEffect(() => { extendLinkRef.current   = extendLink;   }, [extendLink]);
  useEffect(() => { endLinkRef.current      = endLink;      }, [endLink]);
  useEffect(() => { handleGiantRef.current  = handleGiantTap; }, [handleGiantTap]);
  useEffect(() => { gridRef.current         = grid;         }, [grid]);
  useEffect(() => { giantsRef.current       = giants;       }, [giants]);
  useEffect(() => { onAttackRef.current     = onAttack;     }, [onAttack]);

  const lastEventIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (attackEvents.length > 0) {
      const latest = attackEvents[attackEvents.length - 1];
      if (latest.id !== lastEventIdRef.current) {
        lastEventIdRef.current = latest.id;
        onAttackRef.current?.(latest.element);
      }
    }
  }, [attackEvents]);

  const gridViewRef = useRef<View>(null);
  const gridPosRef  = useRef({ x: 0, y: 0 });
  const measureGrid = useCallback(() => {
    gridViewRef.current?.measure((_fx, _fy, _w, _h, px, py) => {
      gridPosRef.current = { x: px, y: py };
    });
  }, []);

  const touchStartRef = useRef({ pageX: 0, pageY: 0, row: -1, col: -1 });
  const lastMovePos   = useRef({ x: 0, y: 0 });
  const draggedRef    = useRef(false);

  const pageToCell = useCallback((pageX: number, pageY: number): [number, number] | null => {
    const { cellSize, gap } = touchMetricsRef.current;
    const lx = pageX - gridPosRef.current.x;
    const ly = pageY - gridPosRef.current.y;
    if (lx < 0 || ly < 0) return null;
    const col = Math.floor(lx / (cellSize + gap));
    const row = Math.floor(ly / (cellSize + gap));
    if (row < 0 || row >= GRID_ROWS || col < 0 || col >= GRID_COLS) return null;
    return [row, col];
  }, []);

  const localToCell = useCallback((localX: number, localY: number): [number, number] | null => {
    const { cellSize, gap } = touchMetricsRef.current;
    const col = Math.floor(localX / (cellSize + gap));
    const row = Math.floor(localY / (cellSize + gap));
    if (row < 0 || row >= GRID_ROWS || col < 0 || col >= GRID_COLS) return null;
    return [row, col];
  }, []);

  // Check if a cell position is inside any giant block
  const hitGiant = useCallback((row: number, col: number): GiantBlock | null => {
    const gs = giantsRef.current;
    for (const g of gs) {
      if (row >= g.row && row < g.row + g.size && col >= g.col && col < g.col + g.size) {
        return g;
      }
    }
    return null;
  }, []);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder:        () => !isPuzzleLockedRef.current,
      onStartShouldSetPanResponderCapture: () => !isPuzzleLockedRef.current,
      onMoveShouldSetPanResponder:         () => !isPuzzleLockedRef.current,
      onMoveShouldSetPanResponderCapture:  () => !isPuzzleLockedRef.current,

      onPanResponderGrant: (evt) => {
        if (isPuzzleLockedRef.current) return;
        const { pageX, pageY } = evt.nativeEvent;
        draggedRef.current = false;
        lastMovePos.current = { x: pageX, y: pageY };
        const cell =
          pageToCell(pageX, pageY) ??
          localToCell(evt.nativeEvent.locationX ?? -1, evt.nativeEvent.locationY ?? -1);
        touchStartRef.current = {
          pageX, pageY,
          row: cell?.[0] ?? -1,
          col: cell?.[1] ?? -1,
        };
        if (cell) {
          const [r, c]  = cell;
          const b = gridRef.current[r]?.[c];
          // Allow start on any cell except obstacle2 (giant_part allowed for chain)
          if (b && b.kind !== "obstacle2") {
            startLinkRef.current(r, c);
          }
        }
      },

      onPanResponderMove: (evt) => {
        const { pageX, pageY } = evt.nativeEvent;
        const dx = pageX - lastMovePos.current.x;
        const dy = pageY - lastMovePos.current.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > touchMetricsRef.current.cellSize * 0.55) {
          const cell =
            pageToCell(pageX, pageY) ??
            localToCell(evt.nativeEvent.locationX ?? -1, evt.nativeEvent.locationY ?? -1);
          if (cell) { extendLinkRef.current(cell[0], cell[1]); }
          lastMovePos.current = { x: pageX, y: pageY };
          draggedRef.current = true;
        }
        if (Math.abs(evt.nativeEvent.pageX - touchStartRef.current.pageX) > 7 ||
            Math.abs(evt.nativeEvent.pageY - touchStartRef.current.pageY) > 7) {
          draggedRef.current = true;
        }
      },

      onPanResponderRelease: (_evt, gs) => {
        const { row, col } = touchStartRef.current;
        const isTap = !draggedRef.current || (Math.abs(gs.dx) < 10 && Math.abs(gs.dy) < 10);
        if (isTap && row >= 0 && col >= 0) {
          // Check if tapping a giant block
          const giant = hitGiant(row, col);
          if (giant) {
            endLinkRef.current();
            handleGiantRef.current(giant.id);
            return;
          }
        }
        endLinkRef.current();
      },
      onPanResponderTerminate: () => endLinkRef.current(),
    })
  ).current;

  const isInPath = (r: number, c: number) => linkPath.some(([pr, pc]) => pr === r && pc === c);
  const isLast   = (r: number, c: number) => {
    if (!linkPath.length) return false;
    const [lr, lc] = linkPath[linkPath.length - 1];
    return lr === r && lc === c;
  };

  const chainCount = linkPath.length;
  const noPlayablePath = useMemo(
    () => !hasPlayableChain(grid as Block[][], lockedColors),
    [grid, lockedColors]
  );

  // Get chain color for lightning display
  const chainColor: string = (() => {
    for (let i = linkPath.length - 1; i >= 0; i--) {
      const [r, c] = linkPath[i];
      const cell = grid[r]?.[c];
      if (cell?.kind === "normal") {
        return BLOCK_PALETTE[cell.color as BlockColor]?.base ?? "#4DF";
      }
    }
    return "#4DFFFF";
  })();

  return (
    <View style={styles.wrapper}>
      {/* flex:1 영역만 측정 → 그리드가 아군줄~FEVER 사이를 꽉 채움 (FEVER와 겹침 방지) */}
      <View style={styles.puzzleBody} onLayout={onPuzzleCardLayout}>
        <View style={[styles.gridCard, { position: "relative" }]}>
          <View style={styles.gridCardCenter}>
            <View
              ref={gridViewRef}
              {...panResponder.panHandlers}
              style={[
                styles.gridInner,
                { width: gridPixelWidth(m), height: gridPixelHeight(m) },
              ]}
              onLayout={measureGrid}
            >
            {grid.map((row, ri) => (
              <View
                key={ri}
                style={[styles.gridRow, { gap: m.gap, marginBottom: ri < GRID_ROWS - 1 ? m.gap : 0 }]}
              >
                {row.map((cell, ci) => {
                  // Empty
                  if (!cell) return (
                    <View key={ci} style={{
                      width: m.cellSize, height: m.cellSize,
                      borderRadius: m.borderRadius,
                      backgroundColor: "rgba(0,0,0,0.06)",
                    }} />
                  );
                  // Giant part — fully transparent (giant overlay covers this area)
                  if (cell.kind === "giant_part") return (
                    <View key={ci} style={{ width: m.cellSize, height: m.cellSize }} />
                  );
                  // Obstacle 2 — dark gray stone
                  if (cell.kind === "obstacle2") return (
                    <View key={`${ri}-${ci}`}><Obstacle2Cell metrics={m} /></View>
                  );
                  // Obstacle 1 — colored + boss thumbnail + hp number
                  if (cell.kind === "obstacle1") return (
                    <Obstacle1Cell
                      key={`${ri}-${ci}`}
                      block={cell as Obstacle1Block}
                      isSelected={isLast(ri, ci)}
                      isPath={isInPath(ri, ci) && !isLast(ri, ci)}
                      metrics={m}
                    />
                  );
                  // Normal block
                  const normal = cell as any;
                  const isLocked = lockedColors.includes(normal.color as BlockColor);
                  const currentAlly = allies[currentAllyIdx];
                  const matchedColor = currentAlly ? ELEMENT_COLOR[currentAlly.element] : null;
                  const isTurnMatch = matchedColor === normal.color;
                  return (
                    <NormalBlockCell
                      key={`${ri}-${ci}`}
                      block={normal}
                      isSelected={isLast(ri, ci)}
                      isPath={isInPath(ri, ci) && !isLast(ri, ci)}
                      isLocked={isLocked}
                      isTurnMatch={isTurnMatch}
                      metrics={m}
                    />
                  );
                })}
              </View>
            ))}

            {/* Puzzle-area rock drop animation (낙석 주의 스킬) */}
            {rockDropCells.map(([r, c]) => (
              <RockDropCell key={`rock-${r}-${c}`} row={r} col={c} metrics={m} />
            ))}

            {/* Giant block overlays */}
            {giants.map((g) => (
              (() => {
                const owner = allies.find((a) => a.id === g.allyId) ?? allies[0];
                return (
              <GiantBlockOverlay
                key={g.id}
                giant={g}
                onTap={() => handleGiantTap(g.id)}
                ownerName={owner?.name ?? "ALLY"}
                ownerColor={owner?.borderColor ?? "#334155"}
                metrics={m}
              />
                );
              })()
            ))}

            <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 300 }} pointerEvents="none">
              <LightningLine path={linkPath} color={chainColor} metrics={m} />
            </View>
            {breakEffects.map((e) => (
              <BlockBreakEffect key={e.id} row={e.row} col={e.col} color={e.color} metrics={m} />
            ))}
            </View>
          </View>

          {chainCount >= 3 && (
            <View style={styles.mergeBadge}>
              <Text style={styles.mergeText}>
                {chainCount >= 9 ? `⭐ ${chainCount}개 → 3×3 GIANT!` :
                 chainCount >= 5 ? `✦ ${chainCount}개 → 2×2 GIANT!` :
                 `${chainCount}개 연결!`}
              </Text>
            </View>
          )}

          {/* Boss phase dim overlay */}
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, {
              backgroundColor: "#000000",
              opacity: dimAnim,
              borderRadius: 18,
              zIndex: 50,
            }]}
          />

          {/* Ally hit red flash */}
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, {
              backgroundColor: "#FF2222",
              opacity: allyFlashOp,
              borderRadius: 18,
              zIndex: 100,
            }]}
          />
          {noPlayablePath && battlePhase === "PLAYER_TURN" && (
            <View style={styles.noPathOverlay}>
              <Text style={styles.noPathText}>연결 가능한 경로가 없습니다</Text>
              <TouchableOpacity style={styles.rerollBtn} onPress={rerollBoard} activeOpacity={0.86}>
                <Text style={styles.rerollBtnText}>리롤</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>

      <View style={styles.feverDock}>
        <FeverGauge gauge={feverGauge} isFever={isFever} secsLeft={feverSecsLeft} feverTimerPct={feverTimerPct} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    minHeight: 0,
    flexDirection: "column",
    backgroundColor: "#FFFFFF",
    paddingBottom: Platform.OS === "web" ? 34 : 0,
  },
  puzzleBody: {
    flex: 1,
    minHeight: 0,
    width: "100%",
    backgroundColor: Platform.OS === "web" ? "transparent" : "#C8D0E8",
  },
  feverDock: {
    flexShrink: 0,
    flexGrow: 0,
    width: "100%",
  },
  gridCard: {
    flex: 1,
    minHeight: 0,
    width: "100%",
    backgroundColor: Platform.OS === "web" ? "transparent" : "transparent",
    ...(Platform.OS === "web" ? { cursor: "crosshair", userSelect: "none", touchAction: "manipulation" } as any : {}),
  },
  gridCardCenter: {
    flex: 1,
    width: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
  gridInner: {
    backgroundColor: "#C8D0E8",
    borderRadius: 18,
    padding: 0,
    borderWidth: 2,
    borderColor: "#B0BADC",
    position: "relative",
    overflow: "hidden",
  },
  gridRow: {
    flexDirection: "row",
  },
  cellOuter: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  cellShadow: {
    position: "absolute",
    bottom: -2, left: 2, right: -2, top: 2,
  },
  cellFace: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.42)",
  },
  levelNum: {
    fontWeight: "900",
  },
  elemEmoji: {},
  sparkleRing: {
    position: "absolute",
    top: -4, bottom: -4, left: -4, right: -4,
    borderWidth: 2.5,
    borderColor: "#FFFFFF",
  },
  lockOverlay: {
    position: "absolute",
    top: 0, left: 0, right: 0, bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  lockIcon: {},
  turnMatchBlink: {
    ...StyleSheet.absoluteFillObject,
  },
  // Obstacle 1
  obs1BossThumb: {
    alignItems: "center",
    marginBottom: 2,
  },
  obs1BossEmoji: {},
  obs1HpBadge: {
    backgroundColor: "rgba(0,0,0,0.5)",
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 0,
  },
  obs1HpNum: {
    fontWeight: "900",
    color: "#FFF",
  },
  // Obstacle 2
  obs2Icon: {},
  // Giant block
  giantBlock: {
    borderWidth: 3,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    overflow: "hidden",
  },
  giantInner: {
    alignItems: "center",
    gap: 2,
  },
  giantLabel: {
    fontSize: 10,
    fontWeight: "900",
    color: "#FFF",
    letterSpacing: 0.8,
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  giantTapHint: {
    fontSize: 9,
    fontWeight: "700",
    color: "rgba(255,255,255,0.85)",
    letterSpacing: 0.5,
  },
  giantCornerGlow: {
    position: "absolute",
    top: -20, left: -20,
    width: 50, height: 50,
    borderRadius: 25,
    opacity: 0.4,
  },
  // Merge badge
  mergeBadge: {
    position: "absolute",
    bottom: 12,
    alignSelf: "center",
    backgroundColor: "#22C55E",
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 12,
  },
  mergeText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 12,
  },
  // Fever gauge
  gaugeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginTop: 10,
    borderTopWidth: 2,
    borderTopColor: "#FF8800",
    backgroundColor: "#1A1208",
  },
  gaugeRowCompact: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    marginTop: 0,
  },
  gaugeLabel: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.2,
    width: 64,
    color: "#FFAA44",
  },
  gaugeWrap: {
    flex: 1,
    position: "relative",
  },
  neonGaugeBorder: {
    position: "absolute",
    top: -4, bottom: -4, left: -4, right: -4,
    borderRadius: 9,
    borderWidth: 3,
    borderColor: "#FF8800",
    zIndex: 2,
  },
  gaugeBg: {
    flex: 1,
    height: 56,
    backgroundColor: "#FFFFFF",
    borderRadius: 7,
    overflow: "hidden",
    position: "relative",
    borderWidth: 2,
    borderColor: "#F97316",
  },
  gaugeBgCompact: {
    height: 40,
  },
  gaugeFill: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    height: "100%",
    borderRadius: 7,
    overflow: "hidden",
  },
  gaugeTick: {
    position: "absolute",
    top: 0, bottom: 0, width: 1.5,
    backgroundColor: "rgba(249,115,22,0.25)",
  },
  feverTag: {
    color: "#FF8800",
    fontWeight: "900",
    fontSize: 10,
    letterSpacing: 1,
    width: 46,
    textAlign: "right",
  },
  fuseSpark: {
    position: "absolute",
    top: -6,
    marginLeft: -9,
    width: 18, height: 34,
    borderRadius: 9,
    zIndex: 6,
  },
  noPathOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 140,
    borderRadius: 18,
    gap: 12,
  },
  noPathText: {
    fontSize: 15,
    fontWeight: "900",
    color: "#FFFFFF",
    letterSpacing: 0.3,
  },
  rerollBtn: {
    backgroundColor: "#F97316",
    borderWidth: 2,
    borderColor: "#FDBA74",
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  rerollBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
});
