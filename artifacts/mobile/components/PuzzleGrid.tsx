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
import { useGame, BlockColor, Block, GRID_COLS, GRID_ROWS, FEVER_MAX } from "@/context/GameContext";

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get("window");

const CONTAINER_PADDING = 10;
const CELL_GAP = 5;

// Fit cells into both available width and ~48% of screen height (puzzle section share)
const CELL_W = Math.floor((SCREEN_W - CONTAINER_PADDING * 2 - CELL_GAP * (GRID_COLS - 1)) / GRID_COLS);
const CELL_H = Math.floor((SCREEN_H * 0.46 - CONTAINER_PADDING * 2 - CELL_GAP * (GRID_ROWS - 1)) / GRID_ROWS);
const CELL_SIZE = Math.min(CELL_W, CELL_H);
const BORDER_RADIUS = Math.round(CELL_SIZE * 0.22);

// Block colors matching the reference image
const BLOCK_PALETTE: Record<BlockColor, { base: string; shadow: string }> = {
  red:    { base: "#EC407A", shadow: "#C2185B" },
  blue:   { base: "#29B6F6", shadow: "#0288D1" },
  green:  { base: "#26A69A", shadow: "#00796B" },
  yellow: { base: "#FFCA28", shadow: "#F9A825" },
  purple: { base: "#9575CD", shadow: "#673AB7" },
};

// ─── Single block ─────────────────────────────────────────────────────────────

function BlockCell({ block, isSelected, isPath }: {
  block: Block;
  isSelected: boolean;
  isPath: boolean;
}) {
  const pal = BLOCK_PALETTE[block.color];
  const dropAnim  = useRef(new Animated.Value(-CELL_SIZE)).current;
  const scaleAnim = useRef(new Animated.Value(isSelected ? 1.08 : 1)).current;
  const mountRef  = useRef(false);

  useEffect(() => {
    if (!mountRef.current) {
      mountRef.current = true;
      Animated.spring(dropAnim, {
        toValue: 0, speed: 20, bounciness: 4, useNativeDriver: true,
      }).start();
    }
  }, []);

  useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: isSelected ? 1.08 : isPath ? 1.04 : 1,
      speed: 30, bounciness: 3, useNativeDriver: true,
    }).start();
  }, [isSelected, isPath]);

  // Bomb pulse
  const pulseAnim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (block.isBomb) {
      const loop = Animated.loop(Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.1, duration: 400, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0.92, duration: 400, useNativeDriver: true }),
      ]));
      loop.start();
      return () => loop.stop();
    }
    pulseAnim.setValue(1);
  }, [block.isBomb]);

  const finalScale = block.isBomb ? pulseAnim : scaleAnim;

  return (
    <Animated.View
      style={[styles.cellOuter, {
        width: CELL_SIZE, height: CELL_SIZE,
        transform: [{ translateY: dropAnim }, { scale: finalScale }],
      }]}
      pointerEvents="none"
    >
      {/* Main block face */}
      <View style={[styles.cellFace, {
        backgroundColor: pal.base,
        borderRadius: BORDER_RADIUS,
        borderBottomWidth: 3,
        borderRightWidth: 2,
        borderTopWidth: 0,
        borderLeftWidth: 0,
        borderBottomColor: pal.shadow,
        borderRightColor: pal.shadow,
        outlineWidth: isSelected || block.isBomb || block.isSkill ? 2.5 : 0,
        outlineColor: isSelected
          ? "rgba(255,255,255,0.9)"
          : block.isBomb
          ? "#FFD700"
          : "#FFB300",
      } as any]}>
        {/* Top highlight strip */}
        <View style={[styles.highlight, { borderTopLeftRadius: BORDER_RADIUS, borderTopRightRadius: BORDER_RADIUS }]} />

        {block.isBomb ? (
          <Text style={styles.bombIcon}>💣</Text>
        ) : block.isSkill ? (
          <View style={styles.skillContent}>
            <Text style={styles.skillEmoji}>🧙</Text>
            <Text style={styles.skillStar}>★</Text>
          </View>
        ) : (
          <Text style={styles.levelNum}>{block.level}</Text>
        )}
      </View>

      {/* Selection glow ring */}
      {(isSelected || isPath) && (
        <View style={[styles.glowRing, { borderRadius: BORDER_RADIUS + 2 }]} />
      )}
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
        const x1 = pos[1] * (CELL_SIZE + CELL_GAP) + CELL_SIZE / 2;
        const y1 = pos[0] * (CELL_SIZE + CELL_GAP) + CELL_SIZE / 2;
        const x2 = next[1] * (CELL_SIZE + CELL_GAP) + CELL_SIZE / 2;
        const y2 = next[0] * (CELL_SIZE + CELL_GAP) + CELL_SIZE / 2;
        const dx = x2 - x1;
        const dy = y2 - y1;
        const length = Math.sqrt(dx * dx + dy * dy);
        const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
        return (
          <View key={i} style={{
            position: "absolute",
            left: x1, top: y1 - 4,
            width: length, height: 8,
            backgroundColor: "rgba(255,255,255,0.85)",
            borderRadius: 4,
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
  const glowOpacity = useRef(new Animated.Value(isFever ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(animPct, { toValue: pct, duration: 300, useNativeDriver: false }).start();
  }, [pct]);

  useEffect(() => {
    if (isFever) {
      const loop = Animated.loop(Animated.sequence([
        Animated.timing(glowOpacity, { toValue: 0.4, duration: 400, useNativeDriver: true }),
        Animated.timing(glowOpacity, { toValue: 1,   duration: 400, useNativeDriver: true }),
      ]));
      loop.start();
      return () => loop.stop();
    }
    Animated.timing(glowOpacity, { toValue: 0, duration: 300, useNativeDriver: true }).start();
  }, [isFever]);

  const fillColor = isFever ? "#FF8800" : "#9575CD";

  return (
    <View style={styles.gaugeRow}>
      <Text style={[styles.gaugeLabel, { color: isFever ? "#FF8800" : "#9575CD" }]}>
        {isFever ? `🔥 ${turnsLeft}턴` : "FEVER"}
      </Text>
      <View style={styles.gaugeBg}>
        <Animated.View style={[styles.gaugeFill, {
          backgroundColor: fillColor,
          width: animPct.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
        }]} />
        {[20, 40, 60, 80].map((pct) => (
          <View key={pct} style={[styles.gaugeTick, { left: `${pct}%` as any }]} />
        ))}
      </View>
      {isFever && (
        <Animated.Text style={[styles.feverLabel, { opacity: glowOpacity }]}>FEVER!</Animated.Text>
      )}
    </View>
  );
}

// ─── Main PuzzleGrid ─────────────────────────────────────────────────────────

export default function PuzzleGrid() {
  const {
    grid, linkPath, isLinking, feverGauge, isFever, feverTurnsLeft,
    startLink, extendLink, endLink, handleBombTap,
  } = useGame();

  // Ref-forwarded callbacks to prevent stale closures in PanResponder
  const startLinkRef   = useRef(startLink);
  const extendLinkRef  = useRef(extendLink);
  const endLinkRef     = useRef(endLink);
  const handleBombRef  = useRef(handleBombTap);
  const gridRef        = useRef(grid);
  useEffect(() => { startLinkRef.current  = startLink;    }, [startLink]);
  useEffect(() => { extendLinkRef.current = extendLink;   }, [extendLink]);
  useEffect(() => { endLinkRef.current    = endLink;      }, [endLink]);
  useEffect(() => { handleBombRef.current = handleBombTap;}, [handleBombTap]);
  useEffect(() => { gridRef.current       = grid;         }, [grid]);

  // Track grid absolute position for pageX/Y → row/col conversion
  const gridViewRef = useRef<View>(null);
  const gridPosRef  = useRef({ x: 0, y: 0 });
  const measureGrid = useCallback(() => {
    gridViewRef.current?.measure((_fx, _fy, _w, _h, px, py) => {
      gridPosRef.current = { x: px, y: py };
    });
  }, []);

  const touchStartRef = useRef({ pageX: 0, pageY: 0, row: -1, col: -1 });
  const draggedRef    = useRef(false);

  const pageToCell = useCallback((pageX: number, pageY: number): [number, number] | null => {
    const lx = pageX - gridPosRef.current.x;
    const ly = pageY - gridPosRef.current.y;
    if (lx < 0 || ly < 0) return null;
    const col = Math.floor(lx / (CELL_SIZE + CELL_GAP));
    const row = Math.floor(ly / (CELL_SIZE + CELL_GAP));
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
        touchStartRef.current = {
          pageX, pageY,
          row: cell?.[0] ?? -1,
          col: cell?.[1] ?? -1,
        };
        if (cell) {
          const b = gridRef.current[cell[0]]?.[cell[1]];
          if (b && !b.isBomb) startLinkRef.current(cell[0], cell[1]);
        }
      },

      onPanResponderMove: (evt, gs) => {
        if (Math.abs(gs.dx) > 8 || Math.abs(gs.dy) > 8) draggedRef.current = true;
        const cell = pageToCell(evt.nativeEvent.pageX, evt.nativeEvent.pageY);
        if (cell) extendLinkRef.current(cell[0], cell[1]);
      },

      onPanResponderRelease: (_evt, gs) => {
        const { row, col } = touchStartRef.current;
        const isTap = !draggedRef.current || (Math.abs(gs.dx) < 10 && Math.abs(gs.dy) < 10);
        if (isTap && row >= 0 && col >= 0) {
          const b = gridRef.current[row]?.[col];
          if (b?.isBomb) {
            endLinkRef.current();
            handleBombRef.current(row, col);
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
  const firstBlock = linkPath.length > 0 ? grid[linkPath[0][0]]?.[linkPath[0][1]] : null;
  const statusText = isLinking
    ? firstBlock?.isSkill
      ? `🧙 스킬 연결 중 (${chainCount}개)`
      : `연결 중: ${chainCount}개 — ${chainCount >= 3 ? "손 떼면 MERGE!" : "계속 연결하세요"}`
    : "드래그로 연결 · 💣 탭하면 폭발";

  return (
    <View style={styles.wrapper}>
      {/* Status */}
      <View style={styles.statusRow}>
        <Text style={styles.statusText} numberOfLines={1}>{statusText}</Text>
        {chainCount >= 3 && (
          <View style={styles.mergeBadge}>
            <Text style={styles.mergeText}>MERGE!</Text>
          </View>
        )}
      </View>

      {/* White rounded grid container (matches reference image) */}
      <View style={styles.gridCard} {...panResponder.panHandlers}>
        <View
          ref={gridViewRef}
          style={styles.gridInner}
          onLayout={measureGrid}
        >
          {grid.map((row, ri) => (
            <View key={ri} style={styles.gridRow}>
              {row.map((cell, ci) => {
                if (!cell) return (
                  <View key={ci} style={{ width: CELL_SIZE, height: CELL_SIZE }} />
                );
                return (
                  <BlockCell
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
  wrapper: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    paddingBottom: Platform.OS === "web" ? 34 : 0,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderTopWidth: 1,
    borderTopColor: "#E8ECF5",
  },
  statusText: {
    color: "#888899",
    fontSize: 11,
    fontWeight: "600",
    flex: 1,
  },
  mergeBadge: {
    backgroundColor: "#26A69A",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginLeft: 6,
  },
  mergeText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },
  gridCard: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  gridInner: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    paddingHorizontal: CONTAINER_PADDING,
    paddingVertical: CONTAINER_PADDING,
    borderWidth: 1.5,
    borderColor: "#DDE3F0",
  },
  gridRow: {
    flexDirection: "row",
    gap: CELL_GAP,
    marginBottom: CELL_GAP,
  },
  cellOuter: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  cellFace: {
    width: CELL_SIZE,
    height: CELL_SIZE,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  highlight: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "35%",
    backgroundColor: "rgba(255,255,255,0.22)",
  },
  levelNum: {
    color: "#FFFFFF",
    fontSize: Math.round(CELL_SIZE * 0.35),
    fontWeight: "900",
    textShadowColor: "rgba(0,0,0,0.25)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
    letterSpacing: -0.5,
  },
  bombIcon: {
    fontSize: Math.round(CELL_SIZE * 0.38),
  },
  skillContent: {
    alignItems: "center",
    justifyContent: "center",
  },
  skillEmoji: {
    fontSize: Math.round(CELL_SIZE * 0.34),
  },
  skillStar: {
    fontSize: 9,
    color: "#FFD700",
    fontWeight: "900",
    marginTop: -1,
  },
  glowRing: {
    position: "absolute",
    top: -2, bottom: -2, left: -2, right: -2,
    borderWidth: 2.5,
    borderColor: "rgba(255,255,255,0.7)",
  },
  gaugeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: "#E8ECF5",
  },
  gaugeLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.2,
    width: 64,
  },
  gaugeBg: {
    flex: 1,
    height: 10,
    backgroundColor: "#EEF0F8",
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
    backgroundColor: "#FFFFFF",
  },
  feverLabel: {
    color: "#FF8800",
    fontWeight: "900",
    fontSize: 11,
    letterSpacing: 1,
    width: 48,
    textAlign: "right",
  },
});
