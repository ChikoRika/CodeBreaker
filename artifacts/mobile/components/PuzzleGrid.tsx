import React, { useCallback, useEffect, useRef } from "react";
import {
  Animated,
  Dimensions,
  Platform,
  PanResponder,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useColors } from "@/hooks/useColors";
import { useGame, BlockColor, Block, GRID_COLS, GRID_ROWS, FEVER_MAX } from "@/context/GameContext";

const { width: SCREEN_W } = Dimensions.get("window");
const PADDING = 8;
const GAP = 4;
const CELL_SIZE = Math.floor((SCREEN_W - PADDING * 2 - GAP * (GRID_COLS - 1)) / GRID_COLS);

const BLOCK_COLORS: Record<BlockColor, { base: string; dark: string }> = {
  red:    { base: "#FF4466", dark: "#AA2244" },
  blue:   { base: "#4488FF", dark: "#226699" },
  green:  { base: "#44CC66", dark: "#227744" },
  yellow: { base: "#FFCC22", dark: "#AA8800" },
  purple: { base: "#BB44FF", dark: "#771EAA" },
};

const LEVEL_SIZES: Record<number, number> = {
  1: CELL_SIZE * 0.54,
  2: CELL_SIZE * 0.65,
  3: CELL_SIZE * 0.78,
  4: CELL_SIZE * 0.90,
};

// ─── Single cell visual ───────────────────────────────────────────────────────

function BlockCellView({ block, isSelected, isPath }: {
  block: Block;
  isSelected: boolean;
  isPath: boolean;
}) {
  const bColors = BLOCK_COLORS[block.color];
  const size = LEVEL_SIZES[block.level];
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const dropAnim = useRef(new Animated.Value(-CELL_SIZE * 0.4)).current;
  const mountRef = useRef(false);

  useEffect(() => {
    if (!mountRef.current) {
      mountRef.current = true;
      Animated.spring(dropAnim, { toValue: 0, speed: 22, bounciness: 5, useNativeDriver: true }).start();
    }
  }, []);

  useEffect(() => {
    if (block.isBomb) {
      const loop = Animated.loop(Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.15, duration: 400, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0.9,  duration: 400, useNativeDriver: true }),
      ]));
      loop.start();
      return () => loop.stop();
    }
    pulseAnim.setValue(1);
  }, [block.isBomb]);

  const scale = block.isBomb ? pulseAnim : isSelected ? 1.12 : isPath ? 1.06 : 1;

  return (
    <Animated.View
      style={[styles.cellOuter, {
        width: CELL_SIZE, height: CELL_SIZE,
        transform: [{ translateY: dropAnim }, { scale }],
      }]}
      pointerEvents="none"
    >
      <View style={[styles.cellInner, {
        width: size, height: size,
        borderRadius: size / 2,
        backgroundColor: bColors.base,
        borderColor: isSelected ? "#FFFFFF" : block.isBomb ? "#FFD700" : block.isSkill ? "#FFAA00" : bColors.dark,
        borderWidth: (isSelected || block.isBomb || block.isSkill) ? 3 : 2,
        opacity: block.isBomb ? 1 : 1,
      }]}>
        {block.isBomb ? (
          <Text style={styles.bombIcon}>💣</Text>
        ) : block.isSkill ? (
          <View style={styles.skillCell}>
            <Text style={styles.skillHero}>🧙</Text>
            <Text style={styles.skillStar}>✦</Text>
          </View>
        ) : (
          <Text style={styles.levelText}>{block.level}</Text>
        )}
      </View>
      {(isSelected || isPath) && <View style={styles.selectionRing} />}
    </Animated.View>
  );
}

// ─── Link line overlay ────────────────────────────────────────────────────────

function LinkLine({ path }: { path: [number, number][] }) {
  if (path.length < 2) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {path.slice(0, -1).map((pos, i) => {
        const next = path[i + 1];
        const x1 = pos[1] * (CELL_SIZE + GAP) + CELL_SIZE / 2;
        const y1 = pos[0] * (CELL_SIZE + GAP) + CELL_SIZE / 2;
        const x2 = next[1] * (CELL_SIZE + GAP) + CELL_SIZE / 2;
        const y2 = next[0] * (CELL_SIZE + GAP) + CELL_SIZE / 2;
        const dx = x2 - x1;
        const dy = y2 - y1;
        const length = Math.sqrt(dx * dx + dy * dy);
        const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
        return (
          <View key={i} style={{
            position: "absolute",
            left: x1, top: y1 - 3,
            width: length, height: 6,
            backgroundColor: "rgba(255,255,255,0.7)",
            borderRadius: 3,
            transform: [{ rotate: `${angle}deg` }],
            transformOrigin: "0 50%",
          }} />
        );
      })}
    </View>
  );
}

// ─── Fever gauge ──────────────────────────────────────────────────────────────

function FeverGauge({ gauge, isFever, turnsLeft }: {
  gauge: number; isFever: boolean; turnsLeft: number;
}) {
  const pct = gauge / FEVER_MAX;
  const animPct = useRef(new Animated.Value(pct)).current;
  const pulseOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(animPct, { toValue: pct, duration: 300, useNativeDriver: false }).start();
  }, [pct]);

  useEffect(() => {
    if (isFever) {
      const loop = Animated.loop(Animated.sequence([
        Animated.timing(pulseOpacity, { toValue: 0.4, duration: 400, useNativeDriver: true }),
        Animated.timing(pulseOpacity, { toValue: 1,   duration: 400, useNativeDriver: true }),
      ]));
      loop.start();
      return () => loop.stop();
    }
    pulseOpacity.setValue(1);
  }, [isFever]);

  const feverColor = isFever ? "#FF8800" : "#9B6DFF";
  const bgColor = "#1A1A2E";

  return (
    <View style={styles.gaugeRow}>
      <Text style={styles.gaugeLabel}>{isFever ? `🔥 FEVER x${turnsLeft}` : "FEVER"}</Text>
      <View style={styles.gaugeBg}>
        <Animated.View style={[styles.gaugeFill, {
          backgroundColor: feverColor,
          width: animPct.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
          opacity: isFever ? pulseOpacity : 1,
        }]} />
        {!isFever && [20, 40, 60, 80].map((pct) => (
          <View key={pct} style={[styles.gaugeTick, { left: `${pct}%` as any }]} />
        ))}
      </View>
      {isFever && (
        <Animated.Text style={[styles.feverReadyText, { opacity: pulseOpacity }]}>FEVER!</Animated.Text>
      )}
    </View>
  );
}

// ─── Main grid ────────────────────────────────────────────────────────────────

export default function PuzzleGrid() {
  const colors = useColors();
  const {
    grid, linkPath, isLinking, feverGauge, isFever, feverTurnsLeft,
    startLink, extendLink, endLink, handleBombTap,
  } = useGame();

  // Keep latest callbacks in refs — PanResponder must never stale-close over them
  const startLinkRef  = useRef(startLink);
  const extendLinkRef = useRef(extendLink);
  const endLinkRef    = useRef(endLink);
  const handleBombRef = useRef(handleBombTap);
  const gridRef       = useRef(grid);

  useEffect(() => { startLinkRef.current  = startLink;    }, [startLink]);
  useEffect(() => { extendLinkRef.current = extendLink;   }, [extendLink]);
  useEffect(() => { endLinkRef.current    = endLink;      }, [endLink]);
  useEffect(() => { handleBombRef.current = handleBombTap;}, [handleBombTap]);
  useEffect(() => { gridRef.current       = grid;         }, [grid]);

  // Track the grid view's absolute page position so we can convert pageX/Y to row/col
  const gridViewRef  = useRef<View>(null);
  const gridPosRef   = useRef({ x: 0, y: 0 });

  const measureGrid = useCallback(() => {
    gridViewRef.current?.measure((_fx, _fy, _w, _h, px, py) => {
      gridPosRef.current = { x: px, y: py };
    });
  }, []);

  // Touch state refs for tap-vs-drag detection (bomb clicks)
  const touchStartRef   = useRef({ pageX: 0, pageY: 0, row: -1, col: -1 });
  const draggedRef      = useRef(false);

  const pageToCell = useCallback((pageX: number, pageY: number): [number, number] | null => {
    const lx = pageX - gridPosRef.current.x;
    const ly = pageY - gridPosRef.current.y;
    if (lx < 0 || ly < 0) return null;
    const col = Math.floor(lx / (CELL_SIZE + GAP));
    const row = Math.floor(ly / (CELL_SIZE + GAP));
    if (row < 0 || row >= GRID_ROWS || col < 0 || col >= GRID_COLS) return null;
    return [row, col];
  }, []);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: () => true,

      onPanResponderGrant: (evt) => {
        const { pageX, pageY } = evt.nativeEvent;
        draggedRef.current = false;
        const cell = pageToCell(pageX, pageY);
        touchStartRef.current = { pageX, pageY, row: cell?.[0] ?? -1, col: cell?.[1] ?? -1 };
        if (cell) {
          const block = gridRef.current[cell[0]]?.[cell[1]];
          if (block && !block.isBomb) {
            startLinkRef.current(cell[0], cell[1]);
          }
        }
      },

      onPanResponderMove: (evt, gs) => {
        if (Math.abs(gs.dx) > 8 || Math.abs(gs.dy) > 8) {
          draggedRef.current = true;
        }
        const { pageX, pageY } = evt.nativeEvent;
        const cell = pageToCell(pageX, pageY);
        if (cell) extendLinkRef.current(cell[0], cell[1]);
      },

      onPanResponderRelease: (_evt, gs) => {
        const { row, col } = touchStartRef.current;
        const isTap = !draggedRef.current || (Math.abs(gs.dx) < 10 && Math.abs(gs.dy) < 10);
        if (isTap && row >= 0 && col >= 0) {
          const block = gridRef.current[row]?.[col];
          if (block?.isBomb) {
            endLinkRef.current(); // clear any accidental link start
            handleBombRef.current(row, col);
            return;
          }
        }
        endLinkRef.current();
      },

      onPanResponderTerminate: () => {
        endLinkRef.current();
      },
    })
  ).current;

  const isInPath = (row: number, col: number) =>
    linkPath.some(([r, c]) => r === row && c === col);
  const isLast = (row: number, col: number) => {
    if (!linkPath.length) return false;
    const [lr, lc] = linkPath[linkPath.length - 1];
    return lr === row && lc === col;
  };

  const selectedCell = linkPath.length > 0 ? grid[linkPath[0][0]]?.[linkPath[0][1]] : null;
  const chainInfo = selectedCell
    ? selectedCell.isSkill
      ? "🧙 스킬 (만능 블록)"
      : `Lv.${selectedCell.level} ${selectedCell.color}`
    : null;

  return (
    <View style={[styles.container, { backgroundColor: colors.puzzleBg }]}>
      {/* Status bar */}
      <View style={styles.statusBar}>
        <Text style={styles.statusLabel} numberOfLines={1}>
          {isLinking
            ? `연결 중: ${linkPath.length}개 ${chainInfo ?? ""}`
            : "드래그 연결 · 💣 탭 폭발"}
        </Text>
        {linkPath.length >= 3 && (
          <View style={styles.readyBadge}>
            <Text style={styles.readyText}>MERGE!</Text>
          </View>
        )}
      </View>

      {/* Grid — PanResponder lives here */}
      <View
        style={styles.gridWrapper}
        {...panResponder.panHandlers}
      >
        <View
          ref={gridViewRef}
          style={styles.grid}
          onLayout={measureGrid}
        >
          {grid.map((row, ri) => (
            <View key={ri} style={styles.row}>
              {row.map((cell, ci) => {
                if (!cell) return <View key={ci} style={{ width: CELL_SIZE, height: CELL_SIZE }} />;
                return (
                  <BlockCellView
                    key={`${ri}-${ci}`}
                    block={cell}
                    isSelected={isLast(ri, ci)}
                    isPath={isInPath(ri, ci)}
                  />
                );
              })}
            </View>
          ))}
          <LinkLine path={linkPath} />
        </View>
      </View>

      {/* Fever gauge */}
      <FeverGauge gauge={feverGauge} isFever={isFever} turnsLeft={feverTurnsLeft} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingBottom: Platform.OS === "web" ? 34 : 0,
  },
  statusBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderTopWidth: 1,
    borderTopColor: "#2A2A4A",
  },
  statusLabel: {
    color: "#7070A0",
    fontSize: 11,
    fontWeight: "600",
    flex: 1,
  },
  readyBadge: {
    backgroundColor: "#44CC66",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginLeft: 6,
  },
  readyText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },
  gridWrapper: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  grid: {
    paddingHorizontal: PADDING,
  },
  row: {
    flexDirection: "row",
    gap: GAP,
    marginBottom: GAP,
  },
  cellOuter: {
    alignItems: "center",
    justifyContent: "center",
  },
  cellInner: {
    alignItems: "center",
    justifyContent: "center",
  },
  levelText: {
    color: "rgba(255,255,255,0.95)",
    fontWeight: "900",
    fontSize: 14,
  },
  bombIcon: {
    fontSize: 18,
  },
  skillCell: {
    alignItems: "center",
    justifyContent: "center",
  },
  skillHero: {
    fontSize: 14,
  },
  skillStar: {
    fontSize: 8,
    color: "#FFD700",
    marginTop: -2,
  },
  selectionRing: {
    position: "absolute",
    width: CELL_SIZE - 2,
    height: CELL_SIZE - 2,
    borderRadius: (CELL_SIZE - 2) / 2,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.55)",
  },
  gaugeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderTopWidth: 1,
    borderTopColor: "#2A2A4A",
  },
  gaugeLabel: {
    color: "#9B6DFF",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.2,
    width: 70,
  },
  gaugeBg: {
    flex: 1,
    height: 10,
    backgroundColor: "#1A1A2E",
    borderRadius: 5,
    overflow: "hidden",
    position: "relative",
  },
  gaugeFill: {
    height: "100%",
    borderRadius: 5,
  },
  gaugeTick: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: "#2A2A4A",
  },
  feverReadyText: {
    color: "#FF8800",
    fontWeight: "900",
    fontSize: 11,
    letterSpacing: 1,
    width: 48,
    textAlign: "right",
  },
});
