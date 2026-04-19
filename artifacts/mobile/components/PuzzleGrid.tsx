import React, { useCallback, useEffect, useRef, useState } from "react";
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
const CELL_SIZE = Math.floor((SCREEN_W - PADDING * 2 - GAP * (GRID_COLS - 1)) / GRID_COLS);

const BLOCK_COLORS: Record<BlockColor, { base: string; dark: string; glow: string }> = {
  red: { base: "#FF4466", dark: "#AA2244", glow: "#FF446655" },
  blue: { base: "#4488FF", dark: "#226699", glow: "#4488FF55" },
  green: { base: "#44CC66", dark: "#227744", glow: "#44CC6655" },
  yellow: { base: "#FFCC22", dark: "#AA8800", glow: "#FFCC2255" },
  purple: { base: "#BB44FF", dark: "#771EAA", glow: "#BB44FF55" },
};

const LEVEL_SIZES: Record<number, number> = {
  1: CELL_SIZE * 0.55,
  2: CELL_SIZE * 0.65,
  3: CELL_SIZE * 0.78,
  4: CELL_SIZE * 0.9,
};

function BlockCell({
  block,
  row,
  col,
  isSelected,
  isPath,
  onBombPress,
}: {
  block: Block;
  row: number;
  col: number;
  isSelected: boolean;
  isPath: boolean;
  onBombPress: (r: number, c: number) => void;
}) {
  const colors = BLOCK_COLORS[block.color];
  const size = LEVEL_SIZES[block.level];
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const dropAnim = useRef(new Animated.Value(-CELL_SIZE)).current;
  const mountRef = useRef(false);

  useEffect(() => {
    if (!mountRef.current) {
      mountRef.current = true;
      Animated.spring(dropAnim, {
        toValue: 0,
        speed: 18,
        bounciness: 6,
        useNativeDriver: true,
      }).start();
    }
  }, []);

  useEffect(() => {
    if (block.isBomb) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.15, duration: 400, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 0.9, duration: 400, useNativeDriver: true }),
        ])
      ).start();
    } else {
      pulseAnim.stopAnimation();
      pulseAnim.setValue(1);
    }
  }, [block.isBomb]);

  const selectScale = isSelected ? 1.1 : isPath ? 1.05 : 1;

  const content = (
    <Animated.View
      style={[
        styles.cellOuter,
        {
          width: CELL_SIZE,
          height: CELL_SIZE,
          transform: [
            { translateY: dropAnim },
            { scale: block.isBomb ? pulseAnim : selectScale },
          ],
        },
      ]}
    >
      <View
        style={[
          styles.cellInner,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: colors.base,
            borderColor: isSelected
              ? "#FFFFFF"
              : block.isBomb
              ? "#FFD700"
              : colors.dark,
            borderWidth: isSelected ? 3 : block.isBomb ? 3 : 2,
            elevation: block.isBomb ? 10 : 4,
          },
        ]}
      >
        {block.isBomb ? (
          <Text style={styles.bombIcon}>💣</Text>
        ) : (
          <Text style={styles.levelText}>{block.level}</Text>
        )}
      </View>
      {(isSelected || isPath) && (
        <View
          style={[
            styles.selectionGlow,
            { borderColor: "#FFFFFF", shadowColor: "#FFFFFF" },
          ]}
        />
      )}
    </Animated.View>
  );

  if (block.isBomb) {
    return (
      <TouchableOpacity
        testID={`cell-${row}-${col}`}
        onPress={() => onBombPress(row, col)}
        activeOpacity={0.7}
      >
        {content}
      </TouchableOpacity>
    );
  }

  return <View testID={`cell-${row}-${col}`}>{content}</View>;
}

function LinkLine({ path }: { path: [number, number][] }) {
  if (path.length < 2) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {path.slice(0, -1).map((pos, i) => {
        const next = path[i + 1];
        const x1 = pos[1] * (CELL_SIZE + GAP) + CELL_SIZE / 2 + PADDING;
        const y1 = pos[0] * (CELL_SIZE + GAP) + CELL_SIZE / 2;
        const x2 = next[1] * (CELL_SIZE + GAP) + CELL_SIZE / 2 + PADDING;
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
              backgroundColor: "rgba(255,255,255,0.6)",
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

export default function PuzzleGrid() {
  const colors = useColors();
  const { grid, linkPath, startLink, extendLink, endLink, handleBombClick, isLinking } =
    useGame();
  const gridRef = useRef<View>(null);
  const [gridLayout, setGridLayout] = useState({ x: 0, y: 0 });

  const getCell = useCallback(
    (px: number, py: number): [number, number] | null => {
      const relX = px - gridLayout.x;
      const relY = py - gridLayout.y;
      const col = Math.floor(relX / (CELL_SIZE + GAP));
      const row = Math.floor(relY / (CELL_SIZE + GAP));
      if (row < 0 || row >= GRID_ROWS || col < 0 || col >= GRID_COLS) return null;
      return [row, col];
    },
    [gridLayout]
  );

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => {
        const { pageX, pageY } = e.nativeEvent;
        const cell = getCell(pageX, pageY);
        if (cell) startLink(cell[0], cell[1]);
      },
      onPanResponderMove: (e) => {
        const { pageX, pageY } = e.nativeEvent;
        const cell = getCell(pageX, pageY);
        if (cell) extendLink(cell[0], cell[1]);
      },
      onPanResponderRelease: () => {
        endLink();
      },
      onPanResponderTerminate: () => {
        endLink();
      },
    })
  ).current;

  useEffect(() => {
    const responder = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => {
        const { pageX, pageY } = e.nativeEvent;
        const cell = getCell(pageX, pageY);
        if (cell) startLink(cell[0], cell[1]);
      },
      onPanResponderMove: (e) => {
        const { pageX, pageY } = e.nativeEvent;
        const cell = getCell(pageX, pageY);
        if (cell) extendLink(cell[0], cell[1]);
      },
      onPanResponderRelease: () => {
        endLink();
      },
      onPanResponderTerminate: () => {
        endLink();
      },
    });
  }, [getCell, startLink, extendLink, endLink]);

  const isInPath = (row: number, col: number) =>
    linkPath.some(([r, c]) => r === row && c === col);
  const isSelected = (row: number, col: number) => {
    if (linkPath.length === 0) return false;
    const last = linkPath[linkPath.length - 1];
    return last[0] === row && last[1] === col;
  };

  const selectedCell =
    linkPath.length > 0
      ? grid[linkPath[0][0]][linkPath[0][1]]
      : null;

  return (
    <View style={[styles.container, { backgroundColor: colors.puzzleBg }]}>
      <View style={styles.statusBar}>
        <Text style={styles.statusLabel}>
          {isLinking
            ? `Linking ${linkPath.length} blocks${selectedCell ? ` (Lv.${selectedCell.level} ${selectedCell.color})` : ""}`
            : "Drag to link blocks · Tap 💣 to blast"}
        </Text>
        {linkPath.length >= 3 && (
          <View style={styles.readyBadge}>
            <Text style={styles.readyText}>READY!</Text>
          </View>
        )}
      </View>

      <View
        ref={gridRef}
        style={[styles.grid, { paddingHorizontal: PADDING }]}
        onLayout={(e) => {
          if (gridRef.current) {
            gridRef.current.measure((fx, fy, w, h, px, py) => {
              setGridLayout({ x: px + PADDING, y: py });
            });
          }
        }}
        {...panResponder.panHandlers}
      >
        {grid.map((row, ri) => (
          <View key={ri} style={styles.row}>
            {row.map((cell, ci) => {
              if (!cell) {
                return (
                  <View
                    key={ci}
                    style={{ width: CELL_SIZE, height: CELL_SIZE }}
                  />
                );
              }
              return (
                <BlockCell
                  key={`${ri}-${ci}`}
                  block={cell}
                  row={ri}
                  col={ci}
                  isSelected={isSelected(ri, ci)}
                  isPath={isInPath(ri, ci)}
                  onBombPress={handleBombClick}
                />
              );
            })}
          </View>
        ))}
        <LinkLine path={linkPath} />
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
  grid: {
    flex: 1,
    justifyContent: "center",
  },
  row: {
    flexDirection: "row",
    gap: GAP,
    marginBottom: GAP,
    alignItems: "center",
    justifyContent: "center",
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
    color: "rgba(255,255,255,0.9)",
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
  },
});
