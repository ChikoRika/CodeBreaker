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
import {
  useGame,
  BlockColor,
  Block,
  GRID_COLS,
  GRID_ROWS,
  FEVER_MAX,
  Element,
} from "@/context/GameContext";

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get("window");

const CONTAINER_PADDING = 8;
const CELL_GAP = 5;

// Fit cells within available width AND height
const CELL_W = Math.floor(
  (SCREEN_W - CONTAINER_PADDING * 2 - CELL_GAP * (GRID_COLS - 1)) / GRID_COLS
);
const CELL_H = Math.floor(
  (SCREEN_H * 0.44 - CONTAINER_PADDING * 2 - CELL_GAP * (GRID_ROWS - 1)) / GRID_ROWS
);
const CELL_SIZE = Math.min(CELL_W, CELL_H);
const BORDER_RADIUS = Math.round(CELL_SIZE * 0.22);

// Block palette — exactly matching reference image
const BLOCK_PALETTE: Record<BlockColor, { base: string; shadow: string; textColor: string }> = {
  red:    { base: "#FF4B7E", shadow: "#C81F5C", textColor: "#fff" },  // hot pink
  blue:   { base: "#2BC5E8", shadow: "#0090B8", textColor: "#fff" },  // vivid cyan
  green:  { base: "#3DCCA8", shadow: "#1A9E7C", textColor: "#fff" },  // mint teal (heal)
  yellow: { base: "#FFD03A", shadow: "#D4A400", textColor: "#fff" },  // golden yellow
  purple: { base: "#8B69E6", shadow: "#5C38B8", textColor: "#fff" },  // soft purple
};

// ─── Single block view ────────────────────────────────────────────────────────

function BlockCell({
  block, isSelected, isPath,
}: {
  block: Block; isSelected: boolean; isPath: boolean;
}) {
  const pal = BLOCK_PALETTE[block.color];
  const dropAnim   = useRef(new Animated.Value(-CELL_SIZE)).current;
  const scaleAnim  = useRef(new Animated.Value(1)).current;
  const pulseAnim  = useRef(new Animated.Value(1)).current;
  const mountedRef = useRef(false);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      Animated.spring(dropAnim, { toValue: 0, speed: 22, bounciness: 4, useNativeDriver: true }).start();
    }
  }, []);

  useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: isSelected ? 1.08 : isPath ? 1.04 : 1,
      speed: 32, bounciness: 3, useNativeDriver: true,
    }).start();
  }, [isSelected, isPath]);

  useEffect(() => {
    if (block.isBomb) {
      const loop = Animated.loop(Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.1,  duration: 380, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0.92, duration: 380, useNativeDriver: true }),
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
      {/* Shadow */}
      <View style={[styles.cellShadow, {
        backgroundColor: pal.shadow,
        borderRadius: BORDER_RADIUS,
      }]} />

      {/* Face */}
      <View style={[styles.cellFace, {
        backgroundColor: pal.base,
        borderRadius: BORDER_RADIUS,
        borderColor: isSelected
          ? "rgba(255,255,255,0.9)"
          : block.isBomb ? "#FFD700"
          : block.isSkill ? "#FFB300"
          : "transparent",
        borderWidth: (isSelected || block.isBomb || block.isSkill) ? 2.5 : 0,
      }]}>
        {/* Highlight */}
        <View style={[styles.cellHighlight, {
          borderTopLeftRadius: BORDER_RADIUS,
          borderTopRightRadius: BORDER_RADIUS,
        }]} />

        {block.isBomb ? (
          <Text style={styles.bombEmoji}>💣</Text>
        ) : block.isSkill ? (
          <View style={styles.skillContent}>
            <Text style={styles.skillEmoji}>🧙</Text>
            <Text style={styles.skillStar}>★</Text>
          </View>
        ) : (
          <Text style={[styles.levelNum, { color: pal.textColor }]}>
            {block.level}
          </Text>
        )}
      </View>

      {/* Selection ring */}
      {(isSelected || isPath) && (
        <View style={[styles.selRing, { borderRadius: BORDER_RADIUS + 3 }]} />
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
        const x1 = pos[1]  * (CELL_SIZE + CELL_GAP) + CELL_SIZE / 2;
        const y1 = pos[0]  * (CELL_SIZE + CELL_GAP) + CELL_SIZE / 2;
        const x2 = next[1] * (CELL_SIZE + CELL_GAP) + CELL_SIZE / 2;
        const y2 = next[0] * (CELL_SIZE + CELL_GAP) + CELL_SIZE / 2;
        const dx = x2 - x1; const dy = y2 - y1;
        const len = Math.sqrt(dx * dx + dy * dy);
        const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
        return (
          <View key={i} style={{
            position: "absolute",
            left: x1, top: y1 - 3.5,
            width: len, height: 7,
            backgroundColor: "rgba(255,255,255,0.9)",
            borderRadius: 3.5,
            transform: [{ rotate: `${angle}deg` }],
            transformOrigin: "0 50%",
          }} />
        );
      })}
    </View>
  );
}

// ─── Hero HP bar (between ally strip and grid) ────────────────────────────────

function HeroHpBar() {
  const { hero } = useGame();
  const pct  = Math.max(0, Math.min(1, hero.hp / hero.maxHp));
  const anim = useRef(new Animated.Value(pct)).current;

  useEffect(() => {
    Animated.timing(anim, { toValue: pct, duration: 400, useNativeDriver: false }).start();
  }, [pct]);

  const hpColor = pct > 0.5 ? "#22C55E" : pct > 0.25 ? "#F59E0B" : "#EF4444";

  return (
    <View style={styles.heroHpRow}>
      <Text style={styles.heroHpLabel}>❤️ HP</Text>
      <View style={styles.heroHpBg}>
        <Animated.View style={[styles.heroHpFill, {
          backgroundColor: hpColor,
          width: anim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
        }]} />
      </View>
      <Text style={styles.heroHpNum}>{hero.hp} / {hero.maxHp}</Text>
    </View>
  );
}

// ─── Fever gauge ──────────────────────────────────────────────────────────────

function FeverGauge({ gauge, isFever, turnsLeft }: {
  gauge: number; isFever: boolean; turnsLeft: number;
}) {
  const pct  = gauge / FEVER_MAX;
  const anim = useRef(new Animated.Value(pct)).current;
  const pulseOp = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(anim, { toValue: pct, duration: 300, useNativeDriver: false }).start();
  }, [pct]);

  useEffect(() => {
    if (isFever) {
      const loop = Animated.loop(Animated.sequence([
        Animated.timing(pulseOp, { toValue: 0.4, duration: 400, useNativeDriver: true }),
        Animated.timing(pulseOp, { toValue: 1,   duration: 400, useNativeDriver: true }),
      ]));
      loop.start();
      return () => loop.stop();
    }
    pulseOp.setValue(1);
  }, [isFever]);

  return (
    <View style={styles.gaugeRow}>
      <Text style={[styles.gaugeLabel, { color: isFever ? "#FF8800" : "#8B69E6" }]}>
        {isFever ? `🔥 ${turnsLeft}턴` : "FEVER"}
      </Text>
      <View style={styles.gaugeBg}>
        <Animated.View style={[styles.gaugeFill, {
          backgroundColor: isFever ? "#FF8800" : "#8B69E6",
          width: anim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
          opacity: isFever ? pulseOp : 1,
        }]} />
        {[20, 40, 60, 80].map((p) => (
          <View key={p} style={[styles.gaugeTick, { left: `${p}%` as any }]} />
        ))}
      </View>
      {isFever && (
        <Animated.Text style={[styles.feverTag, { opacity: pulseOp }]}>FEVER!</Animated.Text>
      )}
    </View>
  );
}

// ─── Main PuzzleGrid ─────────────────────────────────────────────────────────

export default function PuzzleGrid({ onAttack }: {
  onAttack?: (element: Element) => void;
}) {
  const {
    grid, linkPath, isLinking, feverGauge, isFever, feverTurnsLeft,
    startLink, extendLink, endLink, handleBombTap, attackEvents,
  } = useGame();

  // Keep all callbacks in refs
  const startLinkRef   = useRef(startLink);
  const extendLinkRef  = useRef(extendLink);
  const endLinkRef     = useRef(endLink);
  const handleBombRef  = useRef(handleBombTap);
  const gridRef        = useRef(grid);
  const onAttackRef    = useRef(onAttack);

  useEffect(() => { startLinkRef.current  = startLink;    }, [startLink]);
  useEffect(() => { extendLinkRef.current = extendLink;   }, [extendLink]);
  useEffect(() => { endLinkRef.current    = endLink;      }, [endLink]);
  useEffect(() => { handleBombRef.current = handleBombTap;}, [handleBombTap]);
  useEffect(() => { gridRef.current       = grid;         }, [grid]);
  useEffect(() => { onAttackRef.current   = onAttack;     }, [onAttack]);

  // Notify parent of latest attack event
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

  // Grid absolute position for coordinate conversion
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
      onStartShouldSetPanResponder:        () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder:         () => true,
      onMoveShouldSetPanResponderCapture:  () => true,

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
        if (Math.abs(gs.dx) > 7 || Math.abs(gs.dy) > 7) draggedRef.current = true;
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

  return (
    <View style={styles.wrapper}>
      {/* Hero HP bar (replaces status text) */}
      <HeroHpBar />

      {/* Grid with embedded grid-line background */}
      <View style={styles.gridCard} {...panResponder.panHandlers}>
        <View
          ref={gridViewRef}
          style={styles.gridInner}
          onLayout={measureGrid}
        >
          {/* Grid line background (shows through gaps between cells) */}
          {grid.map((row, ri) => (
            <View key={ri} style={styles.gridRow}>
              {row.map((cell, ci) => {
                if (!cell) return (
                  <View key={ci} style={{ width: CELL_SIZE, height: CELL_SIZE, borderRadius: BORDER_RADIUS, backgroundColor: "rgba(0,0,0,0.06)" }} />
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

        {/* Active chain count badge */}
        {chainCount >= 3 && (
          <View style={styles.mergeBadge}>
            <Text style={styles.mergeText}>{chainCount}개 MERGE!</Text>
          </View>
        )}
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

  // Hero HP row
  heroHpRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderTopWidth: 1,
    borderTopColor: "#E8ECF5",
  },
  heroHpLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: "#EF4444",
    width: 42,
  },
  heroHpBg: {
    flex: 1,
    height: 12,
    backgroundColor: "#FEE2E2",
    borderRadius: 6,
    overflow: "hidden",
  },
  heroHpFill: {
    height: "100%",
    borderRadius: 6,
  },
  heroHpNum: {
    fontSize: 10,
    fontWeight: "700",
    color: "#888899",
    width: 56,
    textAlign: "right",
  },

  // Grid
  gridCard: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    ...(Platform.OS === "web" ? {
      cursor: "crosshair",
      userSelect: "none",
      touchAction: "none",
    } as any : {}),
  },
  gridInner: {
    backgroundColor: "#D4D9EC",  // this shows as grid lines between cells
    borderRadius: 18,
    padding: CONTAINER_PADDING,
    borderWidth: 2,
    borderColor: "#C8CEE8",
  },
  gridRow: {
    flexDirection: "row",
    gap: CELL_GAP,
    marginBottom: CELL_GAP,
  },
  cellOuter: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  cellShadow: {
    position: "absolute",
    bottom: -2,
    left: 2,
    right: -2,
    top: 2,
  },
  cellFace: {
    width: CELL_SIZE,
    height: CELL_SIZE,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  cellHighlight: {
    position: "absolute",
    top: 0, left: 0, right: 0,
    height: "32%",
    backgroundColor: "rgba(255,255,255,0.25)",
  },
  levelNum: {
    fontWeight: "900",
    fontSize: Math.round(CELL_SIZE * 0.38),
    textShadowColor: "rgba(0,0,0,0.2)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  bombEmoji: {
    fontSize: Math.round(CELL_SIZE * 0.4),
  },
  skillContent: {
    alignItems: "center",
  },
  skillEmoji: {
    fontSize: Math.round(CELL_SIZE * 0.34),
  },
  skillStar: {
    fontSize: 8,
    color: "#FFD700",
    fontWeight: "900",
    marginTop: -1,
  },
  selRing: {
    position: "absolute",
    top: -3, bottom: -3, left: -3, right: -3,
    borderWidth: 2.5,
    borderColor: "rgba(255,255,255,0.8)",
  },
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
    top: 0, bottom: 0, width: 1.5,
    backgroundColor: "#FFFFFF",
  },
  feverTag: {
    color: "#FF8800",
    fontWeight: "900",
    fontSize: 10,
    letterSpacing: 1,
    width: 46,
    textAlign: "right",
  },
});
