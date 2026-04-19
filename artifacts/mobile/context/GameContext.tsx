import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

export type BlockColor = "red" | "blue" | "green" | "yellow" | "purple";

export type Block = {
  level: 1 | 2 | 3 | 4;
  color: BlockColor;
  isBomb: boolean;
  isSkill: boolean; // wild card: links with anything
};

export type Cell = Block | null;

export const GRID_COLS = 6;
export const GRID_ROWS = 6;
export const FEVER_MAX = 100;
export const FEVER_DURATION = 8;

const COLORS: BlockColor[] = ["red", "blue", "green", "yellow", "purple"];
// Fever fill: col 0-1=red, 2-3=blue, 4-5=green (easy groups to link)
const FEVER_COL_COLORS: BlockColor[] = ["red", "red", "blue", "blue", "green", "green"];

function randomColor(): BlockColor {
  return COLORS[Math.floor(Math.random() * COLORS.length)];
}

function makeBlock(feverFill?: boolean, col?: number): Block {
  const color = feverFill && col !== undefined ? FEVER_COL_COLORS[col] : randomColor();
  const isSkill = !feverFill && Math.random() < 0.20;
  return { level: feverFill ? 2 : 1, color, isBomb: false, isSkill };
}

function makeGrid(): Cell[][] {
  return Array.from({ length: GRID_ROWS }, () =>
    Array.from({ length: GRID_COLS }, () => makeBlock())
  );
}

function makeFeverGrid(): Cell[][] {
  // 6 rows × 2 color halves → easy horizontal groups of 3
  const pairs: [BlockColor, BlockColor][] = [
    ["red", "blue"],
    ["green", "yellow"],
    ["purple", "red"],
    ["blue", "green"],
    ["yellow", "purple"],
    ["red", "blue"],
  ];
  return pairs.map(([c1, c2]) => [
    { level: 2, color: c1, isBomb: false, isSkill: false },
    { level: 2, color: c1, isBomb: false, isSkill: false },
    { level: 2, color: c1, isBomb: false, isSkill: false },
    { level: 2, color: c2, isBomb: false, isSkill: false },
    { level: 2, color: c2, isBomb: false, isSkill: false },
    { level: 2, color: c2, isBomb: false, isSkill: false },
  ]);
}

function applyGravityAndFill(grid: Cell[][], feverActive: boolean): Cell[][] {
  const newGrid = grid.map((row) => [...row]);
  for (let col = 0; col < GRID_COLS; col++) {
    let writeRow = GRID_ROWS - 1;
    for (let row = GRID_ROWS - 1; row >= 0; row--) {
      if (newGrid[row][col] !== null) {
        newGrid[writeRow][col] = newGrid[row][col];
        if (writeRow !== row) newGrid[row][col] = null;
        writeRow--;
      }
    }
    for (let row = writeRow; row >= 0; row--) {
      newGrid[row][col] = makeBlock(feverActive, col);
    }
  }
  return newGrid;
}

function isAdjacent(a: [number, number], b: [number, number]): boolean {
  return Math.abs(a[0] - b[0]) <= 1 && Math.abs(a[1] - b[1]) <= 1 && (a[0] !== b[0] || a[1] !== b[1]);
}

// Find the "type" of the chain (first non-skill block's color+level)
function chainType(path: [number, number][], grid: Cell[][]): { color: BlockColor; level: number } | null {
  for (const [r, c] of path) {
    const cell = grid[r][c];
    if (cell && !cell.isSkill) return { color: cell.color, level: cell.level };
  }
  return null;
}

export type Enemy = {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
  sprite: string;
};

export type Hero = {
  hp: number;
  maxHp: number;
  attack: number;
  mana: number;
  maxMana: number;
};

export type DamageFloat = {
  id: string;
  value: number;
  type: "damage" | "heal" | "blast" | "skill";
  row: number;
  col: number;
};

export type GameContextType = {
  grid: Cell[][];
  hero: Hero;
  enemies: Enemy[];
  score: number;
  turn: number;
  linkPath: [number, number][];
  isLinking: boolean;
  damageFloats: DamageFloat[];
  comboCount: number;
  feverGauge: number;
  isFever: boolean;
  feverTurnsLeft: number;
  startLink: (row: number, col: number) => void;
  extendLink: (row: number, col: number) => void;
  endLink: () => void;
  handleBombTap: (row: number, col: number) => void;
  enemyAttack: () => void;
  resetGame: () => void;
};

const GameContext = createContext<GameContextType | null>(null);

function makeEnemies(): Enemy[] {
  return [
    { id: "goblin", name: "Goblin King", hp: 80, maxHp: 80, attack: 8, defense: 2, sprite: "👺" },
    { id: "dragon", name: "Shadow Drake", hp: 150, maxHp: 150, attack: 15, defense: 5, sprite: "🐉" },
  ];
}

function makeHero(): Hero {
  return { hp: 100, maxHp: 100, attack: 10, mana: 30, maxMana: 100 };
}

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [grid, setGrid] = useState<Cell[][]>(makeGrid());
  const [hero, setHero] = useState<Hero>(makeHero());
  const [enemies, setEnemies] = useState<Enemy[]>(makeEnemies());
  const [score, setScore] = useState(0);
  const [turn, setTurn] = useState(1);
  const [linkPath, setLinkPath] = useState<[number, number][]>([]);
  const [isLinking, setIsLinking] = useState(false);
  const [damageFloats, setDamageFloats] = useState<DamageFloat[]>([]);
  const [comboCount, setComboCount] = useState(0);
  const [feverGauge, setFeverGauge] = useState(0);
  const [isFever, setIsFever] = useState(false);
  const [feverTurnsLeft, setFeverTurnsLeft] = useState(0);

  // Refs for use inside closures (avoids stale state)
  const gridRef = useRef(grid);
  const linkPathRef = useRef<[number, number][]>([]);
  const isLinkingRef = useRef(false);
  const isFeverRef = useRef(false);
  const feverGaugeRef = useRef(0);
  const feverTurnsRef = useRef(0);
  const floatCounter = useRef(0);

  useEffect(() => { gridRef.current = grid; }, [grid]);

  const addDamageFloat = useCallback(
    (value: number, type: DamageFloat["type"], row: number, col: number) => {
      const id = `float_${floatCounter.current++}`;
      setDamageFloats((prev) => [...prev, { id, value, type, row, col }]);
      setTimeout(() => {
        setDamageFloats((prev) => prev.filter((f) => f.id !== id));
      }, 1200);
    },
    []
  );

  const activateFever = useCallback(() => {
    isFeverRef.current = true;
    feverGaugeRef.current = 0;
    feverTurnsRef.current = FEVER_DURATION;
    setIsFever(true);
    setFeverGauge(0);
    setFeverTurnsLeft(FEVER_DURATION);
    const feverGrid = makeFeverGrid();
    gridRef.current = feverGrid;
    setGrid(feverGrid);
  }, []);

  const startLink = useCallback((row: number, col: number) => {
    const cell = gridRef.current[row]?.[col];
    if (!cell || cell.isBomb) return;
    isLinkingRef.current = true;
    setIsLinking(true);
    const path: [number, number][] = [[row, col]];
    linkPathRef.current = path;
    setLinkPath(path);
  }, []);

  const extendLink = useCallback((row: number, col: number) => {
    if (!isLinkingRef.current) return;
    const current = linkPathRef.current;
    if (current.length === 0) return;

    const last = current[current.length - 1];
    if (last[0] === row && last[1] === col) return;

    // Backtrack: if cell is already in path, trim back to it
    const alreadyIdx = current.findIndex(([r, c]) => r === row && c === col);
    if (alreadyIdx >= 0) {
      const trimmed = current.slice(0, alreadyIdx + 1);
      linkPathRef.current = trimmed;
      setLinkPath(trimmed);
      return;
    }

    const newCell = gridRef.current[row]?.[col];
    if (!newCell || newCell.isBomb) return;
    if (!isAdjacent(last, [row, col])) return;

    // Check color/level match (skill = wild)
    const ct = chainType(current, gridRef.current);
    if (ct !== null && !newCell.isSkill) {
      if (newCell.color !== ct.color || newCell.level !== ct.level) return;
    }

    const newPath: [number, number][] = [...current, [row, col]];
    linkPathRef.current = newPath;
    setLinkPath(newPath);
  }, []);

  const endLink = useCallback(() => {
    if (!isLinkingRef.current) return;
    isLinkingRef.current = false;
    setIsLinking(false);

    const path = linkPathRef.current;
    linkPathRef.current = [];
    setLinkPath([]);

    if (path.length < 3) return;

    const lastPos = path[path.length - 1];
    const currentGrid = gridRef.current;
    const lastCell = currentGrid[lastPos[0]]?.[lastPos[1]];
    if (!lastCell) return;

    // Determine merge type: use chain's non-skill type, or lastCell if all skill
    const ct = chainType(path, currentGrid);
    const mergeColor = ct ? ct.color : lastCell.color;
    const mergeLevel = ct ? ct.level : lastCell.level;
    const newLevel = Math.min(mergeLevel + 1, 4) as 1 | 2 | 3 | 4;
    const isBomb = newLevel === 4;

    const mergedBlock: Block = {
      color: mergeColor,
      level: newLevel,
      isBomb,
      isSkill: false,
    };

    const newGrid = currentGrid.map((r) => r.map((c) => c));
    for (let i = 0; i < path.length - 1; i++) {
      newGrid[path[i][0]][path[i][1]] = null;
    }
    newGrid[lastPos[0]][lastPos[1]] = mergedBlock;

    const afterGravity = applyGravityAndFill(newGrid, isFeverRef.current);
    gridRef.current = afterGravity;
    setGrid(afterGravity);

    // Damage calc
    const removedCount = path.length - 1;
    const hasSkill = path.some(([r, c]) => currentGrid[r]?.[c]?.isSkill);
    const skillBonus = hasSkill ? 1.5 : 1;
    const dmg = Math.floor(removedCount * mergeLevel * 5 * skillBonus);

    setEnemies((prev) =>
      prev.map((e, i) => {
        if (i === 0 && e.hp > 0) {
          const taken = Math.max(0, dmg - e.defense);
          addDamageFloat(taken, hasSkill ? "skill" : "damage", 1, 3);
          return { ...e, hp: Math.max(0, e.hp - taken) };
        }
        return e;
      })
    );

    setScore((s) => s + removedCount * 10 * (hasSkill ? 2 : 1));
    setComboCount((c) => c + 1);
    setTurn((t) => t + 1);

    // Fever gauge
    const feverIncrease = removedCount * mergeLevel * 4;
    const newGauge = Math.min(FEVER_MAX, feverGaugeRef.current + feverIncrease);
    feverGaugeRef.current = newGauge;
    setFeverGauge(newGauge);

    if (newGauge >= FEVER_MAX && !isFeverRef.current) {
      activateFever();
    }

    // Fever countdown
    if (isFeverRef.current) {
      const newTurns = feverTurnsRef.current - 1;
      feverTurnsRef.current = newTurns;
      setFeverTurnsLeft(newTurns);
      if (newTurns <= 0) {
        isFeverRef.current = false;
        setIsFever(false);
      }
    }
  }, [addDamageFloat, activateFever]);

  const handleBombTap = useCallback((row: number, col: number) => {
    const currentGrid = gridRef.current;
    const cell = currentGrid[row]?.[col];
    if (!cell || !cell.isBomb) return;

    const newGrid = currentGrid.map((r) => r.map((c) => c));
    let count = 0;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nr = row + dr;
        const nc = col + dc;
        if (nr >= 0 && nr < GRID_ROWS && nc >= 0 && nc < GRID_COLS) {
          newGrid[nr][nc] = null;
          count++;
        }
      }
    }

    const afterGravity = applyGravityAndFill(newGrid, isFeverRef.current);
    gridRef.current = afterGravity;
    setGrid(afterGravity);

    const blastDmg = count * 12;
    setEnemies((prev) =>
      prev.map((e, i) => {
        if (i === 0 && e.hp > 0) {
          const taken = Math.max(0, blastDmg - e.defense);
          addDamageFloat(taken, "blast", 1, 3);
          return { ...e, hp: Math.max(0, e.hp - taken) };
        }
        return e;
      })
    );
    setScore((s) => s + count * 20);
    setTurn((t) => t + 1);

    const feverIncrease = count * 5;
    const newGauge = Math.min(FEVER_MAX, feverGaugeRef.current + feverIncrease);
    feverGaugeRef.current = newGauge;
    setFeverGauge(newGauge);
    if (newGauge >= FEVER_MAX && !isFeverRef.current) activateFever();
  }, [addDamageFloat, activateFever]);

  const enemyAttack = useCallback(() => {
    setEnemies((curr) => {
      const alive = curr.filter((e) => e.hp > 0);
      if (alive.length === 0) return curr;
      const totalDmg = alive.reduce((sum, e) => sum + e.attack, 0);
      setHero((prev) => ({ ...prev, hp: Math.max(0, prev.hp - totalDmg) }));
      addDamageFloat(totalDmg, "damage", 3, 2);
      return curr;
    });
  }, [addDamageFloat]);

  const resetGame = useCallback(() => {
    const g = makeGrid();
    gridRef.current = g;
    setGrid(g);
    setHero(makeHero());
    setEnemies(makeEnemies());
    setScore(0);
    setTurn(1);
    setLinkPath([]);
    linkPathRef.current = [];
    setIsLinking(false);
    isLinkingRef.current = false;
    setDamageFloats([]);
    setComboCount(0);
    setFeverGauge(0);
    feverGaugeRef.current = 0;
    setIsFever(false);
    isFeverRef.current = false;
    setFeverTurnsLeft(0);
    feverTurnsRef.current = 0;
  }, []);

  return (
    <GameContext.Provider
      value={{
        grid,
        hero,
        enemies,
        score,
        turn,
        linkPath,
        isLinking,
        damageFloats,
        comboCount,
        feverGauge,
        isFever,
        feverTurnsLeft,
        startLink,
        extendLink,
        endLink,
        handleBombTap,
        enemyAttack,
        resetGame,
      }}
    >
      {children}
    </GameContext.Provider>
  );
}

export function useGame(): GameContextType {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame must be used within GameProvider");
  return ctx;
}
