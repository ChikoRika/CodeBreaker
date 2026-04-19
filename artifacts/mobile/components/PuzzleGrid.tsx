import React, { useCallback, useEffect, useRef, useState } from "react";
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
  Element,
  GRID_COLS,
  GRID_ROWS,
  FEVER_MAX,
} from "@/context/GameContext";
import { playLink } from "@/utils/SoundManager";

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get("window");

const CONTAINER_PADDING = 8;
const CELL_GAP          = 5;

const CELL_W = Math.floor(
  (SCREEN_W - CONTAINER_PADDING * 2 - CELL_GAP * (GRID_COLS - 1)) / GRID_COLS
);
const CELL_H = Math.floor(
  (SCREEN_H * 0.44 - CONTAINER_PADDING * 2 - CELL_GAP * (GRID_ROWS - 1)) / GRID_ROWS
);
const CELL_SIZE     = Math.min(CELL_W, CELL_H);
const BORDER_RADIUS = Math.round(CELL_SIZE * 0.22);

const BLOCK_PALETTE: Record<BlockColor, { base: string; shadow: string; textColor: string }> = {
  red:    { base: "#FF0033", shadow: "#AA0020", textColor: "#fff" },
  blue:   { base: "#0055FF", shadow: "#003DBB", textColor: "#fff" },
  green:  { base: "#00BB44", shadow: "#007A2C", textColor: "#fff" },
  yellow: { base: "#FFBB00", shadow: "#CC8800", textColor: "#111" },
  purple: { base: "#9900EE", shadow: "#6500A0", textColor: "#fff" },
};

// ─── Sparkle ring on selected blocks ─────────────────────────────────────────

function SparkleRing() {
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
      style={[styles.sparkleRing, {
        borderRadius: BORDER_RADIUS + 4,
        opacity: pulse,
      }]}
      pointerEvents="none"
    />
  );
}

// ─── Single block view ────────────────────────────────────────────────────────

function BlockCell({ block, isSelected, isPath }: {
  block: Block; isSelected: boolean; isPath: boolean;
}) {
  const pal       = BLOCK_PALETTE[block.color];
  const dropAnim  = useRef(new Animated.Value(-CELL_SIZE)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const bombPulse = useRef(new Animated.Value(1)).current;
  const mountedRef = useRef(false);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      Animated.spring(dropAnim, { toValue: 0, speed: 22, bounciness: 4, useNativeDriver: true }).start();
    }
  }, []);

  // Selected = scale up + sparkle
  useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: isSelected ? 1.14 : isPath ? 1.08 : 1,
      speed: 36, bounciness: 2,
      useNativeDriver: true,
    }).start();
  }, [isSelected, isPath]);

  // Bomb pulse
  useEffect(() => {
    if (block.isBomb) {
      const loop = Animated.loop(Animated.sequence([
        Animated.timing(bombPulse, { toValue: 1.1,  duration: 360, useNativeDriver: true }),
        Animated.timing(bombPulse, { toValue: 0.92, duration: 360, useNativeDriver: true }),
      ]));
      loop.start();
      return () => loop.stop();
    }
    bombPulse.setValue(1);
  }, [block.isBomb]);

  const finalScale = block.isBomb ? bombPulse : scaleAnim;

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
        borderColor: block.isBomb ? "#FFD700" : "rgba(255,255,255,0.38)",
        borderWidth: block.isBomb ? 2.5 : 1.5,
      }]}>
        {/* Glass bottom darkening */}
        <View style={[styles.glassBottom, {
          borderBottomLeftRadius: BORDER_RADIUS,
          borderBottomRightRadius: BORDER_RADIUS,
        }]} />
        {/* Glass top highlight */}
        <View style={[styles.glassTop, {
          borderTopLeftRadius: BORDER_RADIUS,
          borderTopRightRadius: BORDER_RADIUS,
        }]} />
        {/* Glass diagonal inner shine */}
        <View style={styles.glassShine} />

        {block.isBomb ? (
          <Text style={styles.bombEmoji}>💣</Text>
        ) : (
          <Text style={[styles.levelNum, { color: pal.textColor }]}>
            {block.level}
          </Text>
        )}
      </View>

      {/* Sparkle ring on selected/path blocks */}
      {(isSelected || isPath) && <SparkleRing />}
    </Animated.View>
  );
}

// ─── Block break particle effect ─────────────────────────────────────────────

const PARTICLE_COUNT = 7;

function BlockBreakEffect({ row, col, color }: { row: number; col: number; color: string }) {
  const anims = useRef(
    Array.from({ length: PARTICLE_COUNT }, () => ({
      xy: new Animated.ValueXY({ x: 0, y: 0 }),
      op: new Animated.Value(1),
      sc: new Animated.Value(1),
    }))
  ).current;

  useEffect(() => {
    const animations = anims.map((a, i) => {
      const angle = (Math.PI * 2 * i) / PARTICLE_COUNT - Math.PI / 2;
      const dist  = CELL_SIZE * (0.55 + (i % 3) * 0.2);
      return Animated.parallel([
        Animated.timing(a.xy, {
          toValue: { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist },
          duration: 380, useNativeDriver: true,
        }),
        Animated.timing(a.op, { toValue: 0,   duration: 380, useNativeDriver: true }),
        Animated.timing(a.sc, { toValue: 0.1, duration: 380, useNativeDriver: true }),
      ]);
    });
    Animated.parallel(animations).start();
  }, []);

  const bx = col * (CELL_SIZE + CELL_GAP) + CELL_SIZE / 2 - 7;
  const by = row * (CELL_SIZE + CELL_GAP) + CELL_SIZE / 2 - 7;

  return (
    <>
      {anims.map((a, i) => (
        <Animated.View
          key={i}
          pointerEvents="none"
          style={{
            position: "absolute",
            left: bx, top: by,
            width: 14, height: 14,
            backgroundColor: color,
            borderRadius: 4,
            borderWidth: 1.5,
            borderColor: "rgba(255,255,255,0.6)",
            transform: [
              { translateX: a.xy.x },
              { translateY: a.xy.y },
              { scale: a.sc },
            ],
            opacity: a.op,
          }}
        />
      ))}
    </>
  );
}

// ─── Lightning line overlay ───────────────────────────────────────────────────

function seededJitter(s: number): number {
  const x = Math.sin(s * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x); // 0..1
}

function LightningLine({ path }: { path: [number, number][] }) {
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

    const dx  = x2 - x1;
    const dy  = y2 - y1;
    const len = Math.sqrt(dx * dx + dy * dy);
    const nx  = -dy / len;
    const ny  =  dx / len;

    const PTS    = 5;
    const JITTER = CELL_SIZE * 0.30;
    let px = x1, py = y1;

    for (let j = 1; j <= PTS; j++) {
      const t   = j / PTS;
      const mx  = x1 + dx * t;
      const my  = y1 + dy * t;
      const rnd = seededJitter(tick * 37 + si * 97 + j * 13) * 2 - 1;
      const off = j < PTS ? rnd * JITTER * (1 - t * 0.3) : 0;
      const cx  = mx + nx * off;
      const cy  = my + ny * off;

      const sdx   = cx - px;
      const sdy   = cy - py;
      const slen  = Math.sqrt(sdx * sdx + sdy * sdy);
      const angle = (Math.atan2(sdy, sdx) * 180) / Math.PI;
      const style = {
        transform: [{ rotate: `${angle}deg` }] as any,
        transformOrigin: "0 50%",
      };

      // Outer glow
      segs.push(<View key={`g${si}-${j}`} style={[{
        position: "absolute", left: px, top: py - 5,
        width: slen, height: 10,
        backgroundColor: "rgba(0,210,255,0.18)",
        borderRadius: 5,
      }, style]} />);

      // Electric core
      segs.push(<View key={`c${si}-${j}`} style={[{
        position: "absolute", left: px, top: py - 2,
        width: slen, height: 4,
        backgroundColor: "rgba(100,240,255,0.92)",
        borderRadius: 2,
      }, style]} />);

      // White hot center
      segs.push(<View key={`w${si}-${j}`} style={[{
        position: "absolute", left: px, top: py - 0.5,
        width: slen, height: 1.5,
        backgroundColor: "rgba(255,255,255,1)",
      }, style]} />);

      px = cx; py = cy;
    }

    // Node dot at each block center
    segs.push(<View key={`nd${si}`} style={{
      position: "absolute",
      left: x1 - 4, top: y1 - 4,
      width: 8, height: 8, borderRadius: 4,
      backgroundColor: "rgba(160,245,255,0.9)",
    }} />);
  });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {segs}
    </View>
  );
}

// ─── Fever gauge ──────────────────────────────────────────────────────────────

function FeverGauge({ gauge, isFever, secsLeft, feverTimerPct }: {
  gauge: number; isFever: boolean; secsLeft: number; feverTimerPct: number;
}) {
  const displayPct = isFever ? feverTimerPct : gauge / FEVER_MAX;
  const anim       = useRef(new Animated.Value(displayPct)).current;
  const prevPct    = useRef(displayPct);
  const gainFlash  = useRef(new Animated.Value(0)).current;
  const pulseOp    = useRef(new Animated.Value(1)).current;
  const neonOp     = useRef(new Animated.Value(0)).current;
  const fusePulse  = useRef(new Animated.Value(0)).current;
  const neonLoop   = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    Animated.timing(anim, { toValue: displayPct, duration: 280, useNativeDriver: false }).start();
  }, [displayPct]);

  // Detect fever timer extension (blocks cleared → timer jumps up)
  useEffect(() => {
    if (isFever && feverTimerPct > prevPct.current + 0.01) {
      gainFlash.setValue(1);
      Animated.timing(gainFlash, { toValue: 0, duration: 700, useNativeDriver: false }).start();
    }
    prevPct.current = feverTimerPct;
  }, [feverTimerPct, isFever]);

  useEffect(() => {
    if (isFever) {
      const pulseLoop = Animated.loop(Animated.sequence([
        Animated.timing(pulseOp, { toValue: 0.45, duration: 200, useNativeDriver: false }),
        Animated.timing(pulseOp, { toValue: 1,    duration: 200, useNativeDriver: false }),
      ]));
      pulseLoop.start();

      neonLoop.current = Animated.loop(Animated.sequence([
        Animated.timing(neonOp, { toValue: 1,    duration: 90, useNativeDriver: true }),
        Animated.timing(neonOp, { toValue: 0.15, duration: 90, useNativeDriver: true }),
      ]));
      neonLoop.current.start();

      const fuseLoop = Animated.loop(Animated.sequence([
        Animated.timing(fusePulse, { toValue: 1,   duration: 130, useNativeDriver: true }),
        Animated.timing(fusePulse, { toValue: 0.2, duration: 130, useNativeDriver: true }),
      ]));
      fuseLoop.start();

      return () => {
        pulseLoop.stop();
        neonLoop.current?.stop();
        fuseLoop.stop();
      };
    }
    pulseOp.setValue(1);
    neonOp.setValue(0);
    fusePulse.setValue(0);
    gainFlash.setValue(0);
  }, [isFever]);

  const fillColor = gainFlash.interpolate({
    inputRange:  [0, 1],
    outputRange: [isFever ? "#FF8800" : "#8B69E6", "#22C55E"],
  });

  const fuseColor  = displayPct < 0.18 ? "#FF2200" : "#FF9900";
  const fuseScale  = displayPct < 0.18 ? 1.5 : 1.0;

  return (
    <View style={styles.gaugeRow}>
      <Text style={[styles.gaugeLabel, { color: isFever ? "#FF8800" : "#8B69E6" }]}>
        {isFever ? `🔥 ${secsLeft}초` : "FEVER"}
      </Text>

      <View style={styles.gaugeWrap}>
        {isFever && (
          <Animated.View style={[styles.neonGaugeBorder, { opacity: neonOp }]} />
        )}
        <View style={styles.gaugeBg}>
          <Animated.View style={[styles.gaugeFill, {
            backgroundColor: fillColor,
            width: anim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
            opacity: isFever ? pulseOp : 1,
          }]} />
          {[20, 40, 60, 80].map((p) => (
            <View key={p} style={[styles.gaugeTick, { left: `${p}%` as any }]} />
          ))}
        </View>

        {/* Fuse spark at the burn tip */}
        {isFever && (
          <Animated.View style={[styles.fuseSpark, {
            left: `${Math.max(0, Math.min(1, displayPct)) * 100}%` as any,
            backgroundColor: fuseColor,
            opacity: fusePulse,
            transform: [{ scale: fuseScale }],
          }]} />
        )}
      </View>

      {isFever && (
        <Animated.Text style={[styles.feverTag, { opacity: pulseOp }]}>FEVER!</Animated.Text>
      )}
    </View>
  );
}

// ─── Turn indicator (stroke counter) ─────────────────────────────────────────

function TurnIndicator() {
  const { strokesThisTurn, currentAllyIdx } = useGame();
  const dots = Array.from({ length: 3 }, (_, i) => i < strokesThisTurn);
  const def  = [
    { color: "#F97316", label: "아카네" },
    { color: "#3B82F6", label: "미유" },
    { color: "#EAB308", label: "시즈카" },
  ][currentAllyIdx];

  return (
    <View style={styles.turnRow}>
      <Text style={[styles.turnLabel, { color: def.color }]}>{def.label} 턴</Text>
      <View style={styles.dotsRow}>
        {dots.map((filled, i) => (
          <View key={i} style={[styles.dot, { backgroundColor: filled ? def.color : "#DDE0EE" }]} />
        ))}
      </View>
    </View>
  );
}

// ─── Main PuzzleGrid ──────────────────────────────────────────────────────────

export default function PuzzleGrid({ onAttack }: {
  onAttack?: (element: Element) => void;
}) {
  const {
    grid, linkPath, isLinking, feverGauge, isFever, feverSecsLeft, feverTimerPct,
    startLink, extendLink, endLink, handleBombTap, attackEvents, blockBreakEvent,
  } = useGame();

  const [breakEffects, setBreakEffects] = useState<
    Array<{ id: string; row: number; col: number; color: string }>
  >([]);

  useEffect(() => {
    if (!blockBreakEvent) return;
    const newEffects = blockBreakEvent.items.map((item) => ({
      id: `${blockBreakEvent.id}-${item.row}-${item.col}`,
      row: item.row,
      col: item.col,
      color: BLOCK_PALETTE[item.color].base,
    }));
    setBreakEffects((prev) => [...prev, ...newEffects]);
    const ids = new Set(newEffects.map((e) => e.id));
    const timer = setTimeout(() => {
      setBreakEffects((prev) => prev.filter((e) => !ids.has(e.id)));
    }, 450);
    return () => clearTimeout(timer);
  }, [blockBreakEvent]);

  const startLinkRef  = useRef(startLink);
  const extendLinkRef = useRef(extendLink);
  const endLinkRef    = useRef(endLink);
  const handleBombRef = useRef(handleBombTap);
  const gridRef       = useRef(grid);
  const onAttackRef   = useRef(onAttack);

  useEffect(() => { startLinkRef.current  = startLink;    }, [startLink]);
  useEffect(() => { extendLinkRef.current = extendLink;   }, [extendLink]);
  useEffect(() => { endLinkRef.current    = endLink;      }, [endLink]);
  useEffect(() => { handleBombRef.current = handleBombTap;}, [handleBombTap]);
  useEffect(() => { gridRef.current       = grid;         }, [grid]);
  useEffect(() => { onAttackRef.current   = onAttack;     }, [onAttack]);

  // Notify parent of attack events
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
        lastMovePos.current = { x: pageX, y: pageY };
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
        const { pageX, pageY } = evt.nativeEvent;
        const dx = pageX - lastMovePos.current.x;
        const dy = pageY - lastMovePos.current.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist > 4) {
          // Interpolate between last position and new position to catch diagonal hops
          const steps = Math.max(1, Math.ceil(dist / (CELL_SIZE * 0.35)));
          for (let i = 1; i <= steps; i++) {
            const t  = i / steps;
            const ix = lastMovePos.current.x + dx * t;
            const iy = lastMovePos.current.y + dy * t;
            const cell = pageToCell(ix, iy);
            if (cell) { extendLinkRef.current(cell[0], cell[1]); playLink(); }
          }
          lastMovePos.current = { x: pageX, y: pageY };
          draggedRef.current = true;
        }

        if (Math.abs(gs.dx) > 7 || Math.abs(gs.dy) > 7) draggedRef.current = true;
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
      {/* Turn indicator */}
      <TurnIndicator />

      {/* Grid */}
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
                  <View key={ci} style={{
                    width: CELL_SIZE, height: CELL_SIZE,
                    borderRadius: BORDER_RADIUS,
                    backgroundColor: "rgba(0,0,0,0.06)",
                  }} />
                );
                return (
                  <BlockCell
                    key={`${ri}-${ci}`}
                    block={cell}
                    isSelected={isLast(ri, ci)}
                    isPath={isInPath(ri, ci) && !isLast(ri, ci)}
                  />
                );
              })}
            </View>
          ))}
          <LightningLine path={linkPath} />
          {breakEffects.map((e) => (
            <BlockBreakEffect key={e.id} row={e.row} col={e.col} color={e.color} />
          ))}
        </View>

        {chainCount >= 3 && (
          <View style={styles.mergeBadge}>
            <Text style={styles.mergeText}>{chainCount}개 연결!</Text>
          </View>
        )}
      </View>

      {/* Fever gauge */}
      <FeverGauge gauge={feverGauge} isFever={isFever} secsLeft={feverSecsLeft} feverTimerPct={feverTimerPct} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    paddingBottom: Platform.OS === "web" ? 34 : 0,
  },

  // Turn indicator
  turnRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: "#E8ECF5",
    backgroundColor: "#FAFBFF",
  },
  turnLabel: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  dotsRow: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
  },
  dot: {
    width: 10, height: 10,
    borderRadius: 5,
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
    backgroundColor: "#D4D9EC",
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
    bottom: -2, left: 2, right: -2, top: 2,
  },
  cellFace: {
    width: CELL_SIZE,
    height: CELL_SIZE,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  glassTop: {
    position: "absolute",
    top: 0, left: 0, right: 0,
    height: "44%",
    backgroundColor: "rgba(255,255,255,0.36)",
  },
  glassBottom: {
    position: "absolute",
    bottom: 0, left: 0, right: 0,
    height: "22%",
    backgroundColor: "rgba(0,0,0,0.22)",
  },
  glassShine: {
    position: "absolute",
    top: "5%", left: "7%",
    width: "27%", height: "18%",
    backgroundColor: "rgba(255,255,255,0.65)",
    borderRadius: 3,
    transform: [{ rotate: "15deg" }],
  },
  levelNum: {
    fontWeight: "900",
    fontSize: Math.round(CELL_SIZE * 0.38),
  },
  bombEmoji: {
    fontSize: Math.round(CELL_SIZE * 0.4),
  },
  sparkleRing: {
    position: "absolute",
    top: -4, bottom: -4, left: -4, right: -4,
    borderWidth: 2.5,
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
  fuseSpark: {
    position: "absolute",
    top: -3,
    marginLeft: -6,
    width: 12, height: 16,
    borderRadius: 6,
    zIndex: 6,
  },
});
