import React, { useCallback, useEffect, useRef } from "react";
import {
  Animated,
  Dimensions,
  Platform,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useColors } from "@/hooks/useColors";
import { useGame, BlockColor, Block } from "@/context/GameContext";

const { width: SCREEN_W } = Dimensions.get("window");
const GRID_COLS = 6;
const GRID_ROWS = 6;
const PADDING = 10;
const GAP = 4;
const CELL_SIZE = Math.floor(
  (SCREEN_W - PADDING * 2 - GAP * (GRID_COLS - 1)) / GRID_COLS
);

const BLOCK_COLORS: Record<BlockColor, { base: string; dark: string }> = {
  red: { base: "#FF4466", dark: "#AA2244" },
  blue: { base: "#4488FF", dark: "#226699" },
  green: { base: "#44CC66", dark: "#227744" },
  yellow: { base: "#FFCC22", dark: "#AA8800" },
  purple: { base: "#BB44FF", dark: "#771EAA" },
};

const LEVEL_SIZES: Record<number, number> = {
  1: CELL_SIZE * 0.55,
  2: CELL_SIZE * 0.65,
  3: CELL_SIZE * 0.78,
  4: CELL_SIZE * 0.9,
};

function BlockCell({
  block,
  isSelected,
  isPath,
}: {
  block: Block;
  isSelected: boolean;
  isPath: boolean;
}) {
  const blockColors = BLOCK_COLORS[block.color];
  const size = LEVEL_SIZES[block.level];
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const dropAnim = useRef(new Animated.Value(-CELL_SIZE * 0.5)).current;
  const mountRef = useRef(false);

  useEffect(() => {
    if (!mountRef.current) {
      mountRef.current = true;
      Animated.spring(dropAnim, {
        toValue: 0,
        speed: 20,
        bounciness: 5,
        useNativeDriver: true,
      }).start();
    }
  }, []);

  useEffect(() => {
    if (block.isBomb) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.15, duration: 400, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 0.9, duration: 400, useNativeDriver: true }),
        ])
      );
      loop.start();
      return () => loop.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [block.isBomb]);

  const scale = block.isBomb ? pulseAnim : isSelected ? 1.12 : isPath ? 1.06 : 1;

  return (
    <Animated.View
      style={[
        styles.cellOuter,
        { width: CELL_SIZE, height: CELL_SIZE, transform: [{ translateY: dropAnim }, { scale }] },
      ]}
    >
      <View
        style={[
          styles.cellInner,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: blockColors.base,
            borderColor: isSelected ? "#FFFFFF" : block.isBomb ? "#FFD700" : blockColors.dark,
            borderWidth: isSelected ? 3 : block.isBomb ? 3 : 2,
          },
        ]}
      >
        {block.isBomb ? (
          <Text style={styles.bombIcon}>💣</Text>
        ) : (
          <Text style={styles.levelText}>{block.level}</Text>
        )}
      </View>
      {(isSelected || isPath) && <View style={styles.selectionGlow} />}
    </Animated.View>
  );
}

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
          <View
            key={i}
            style={{
              position: "absolute",
              left: x1,
              top: y1 - 3,
              width: length,
              height: 6,
              backgroundColor: "rgba(255,255,255,0.65)",
              borderRadius: 3,
              transform: [{ rotate: `${angle}deg` }],
              transformOrigin: "0 50%",
            }}
          />
        );
      })}
    </View>
  );
}

// Convert locationX/Y (relative to the gridWrapper view) into row/col.
// The grid is horizontally centered inside gridWrapper; total grid width ≈ SCREEN_W
// so horizontal offset is 0. We only need to account for paddingHorizontal (PADDING).
function pointToCell(lx: number, ly: number): [number, number] | null {
  const adjX = lx - PADDING;
  const adjY = ly;
  if (adjX < 0 || adjY < 0) return null;
  const col = Math.floor(adjX / (CELL_SIZE + GAP));
  const row = Math.floor(adjY / (CELL_SIZE + GAP));
  if (row < 0 || row >= GRID_ROWS || col < 0 || col >= GRID_COLS) return null;
  return [row, col];
}

export default function PuzzleGrid() {
  const colors = useColors();
  const {
    grid,
    linkPath,
    startLink,
    extendLink,
    endLink,
    handleBombClick,
    isLinking,
  } = useGame();

  // Keep latest callbacks in refs to avoid stale closures in PanResponder
  const startLinkRef = useRef(startLink);
  const extendLinkRef = useRef(extendLink);
  const endLinkRef = useRef(endLink);
  const handleBombRef = useRef(handleBombClick);

  useEffect(() => { startLinkRef.current = startLink; }, [startLink]);
  useEffect(() => { extendLinkRef.current = extendLink; }, [extendLink]);
  useEffect(() => { endLinkRef.current = endLink; }, [endLink]);
  useEffect(() => { handleBombRef.current = handleBombClick; }, [handleBombClick]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderGrant: (evt) => {
        // locationX/Y are relative to the responder View — no coordinate mapping needed
        const { locationX, locationY } = evt.nativeEvent;
        const cell = pointToCell(locationX, locationY);
        if (cell) startLinkRef.current(cell[0], cell[1]);
      },
      onPanResponderMove: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        const cell = pointToCell(locationX, locationY);
        if (cell) extendLinkRef.current(cell[0], cell[1]);
      },
      onPanResponderRelease: () => {
        endLinkRef.current();
      },
      onPanResponderTerminate: () => {
        endLinkRef.current();
      },
    })
  ).current;

  const isInPath = useCallback(
    (row: number, col: number) => linkPath.some(([r, c]) => r === row && c === col),
    [linkPath]
  );
  const isLastInPath = useCallback(
    (row: number, col: number) => {
      if (linkPath.length === 0) return false;
      const last = linkPath[linkPath.length - 1];
      return last[0] === row && last[1] === col;
    },
    [linkPath]
  );

  const selectedCell =
    linkPath.length > 0 ? grid[linkPath[0][0]]?.[linkPath[0][1]] : null;

  return (
    <View style={[styles.container, { backgroundColor: colors.puzzleBg }]}>
      <View style={styles.statusBar}>
        <Text style={styles.statusLabel}>
          {isLinking
            ? `연결 중: ${linkPath.length}개${selectedCell ? ` (Lv.${selectedCell.level} ${selectedCell.color})` : ""}`
            : "드래그로 블록 연결 · 💣 탭으로 폭발"}
        </Text>
        {linkPath.length >= 3 && (
          <View style={styles.readyBadge}>
            <Text style={styles.readyText}>MERGE!</Text>
          </View>
        )}
      </View>

      {/* The grid takes up the full remaining area and handles PanResponder */}
      <View style={styles.gridWrapper} {...panResponder.panHandlers}>
        <View style={styles.grid}>
          {grid.map((row, ri) => (
            <View key={ri} style={styles.row}>
              {row.map((cell, ci) => {
                if (!cell) {
                  return <View key={ci} style={{ width: CELL_SIZE, height: CELL_SIZE }} />;
                }
                if (cell.isBomb) {
                  return (
                    <TouchableOpacity
                      key={`${ri}-${ci}`}
                      onPress={() => handleBombRef.current(ri, ci)}
                      activeOpacity={0.7}
                      testID={`cell-${ri}-${ci}`}
                    >
                      <BlockCell
                        block={cell}
                        isSelected={isLastInPath(ri, ci)}
                        isPath={isInPath(ri, ci)}
                      />
                    </TouchableOpacity>
                  );
                }
                return (
                  <BlockCell
                    key={`${ri}-${ci}`}
                    block={cell}
                    isSelected={isLastInPath(ri, ci)}
                    isPath={isInPath(ri, ci)}
                  />
                );
              })}
            </View>
          ))}
          <LinkLine path={linkPath} />
        </View>
      </View>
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
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: "#2A2A4A",
  },
  statusLabel: {
    color: "#7070A0",
    fontSize: 11,
    fontWeight: "600",
  },
  readyBadge: {
    backgroundColor: "#44CC66",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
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
  selectionGlow: {
    position: "absolute",
    width: CELL_SIZE - 2,
    height: CELL_SIZE - 2,
    borderRadius: (CELL_SIZE - 2) / 2,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.6)",
  },
});
