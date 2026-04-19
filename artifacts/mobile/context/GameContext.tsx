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
};

export type Cell = Block | null;

const GRID_COLS = 6;
const GRID_ROWS = 6;
const COLORS: BlockColor[] = ["red", "blue", "green", "yellow", "purple"];

function randomColor(): BlockColor {
  return COLORS[Math.floor(Math.random() * COLORS.length)];
}

function makeBlock(): Block {
  return { level: 1, color: randomColor(), isBomb: false };
}

function makeGrid(): Cell[][] {
  return Array.from({ length: GRID_ROWS }, () =>
    Array.from({ length: GRID_COLS }, () => makeBlock())
  );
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
  type: "damage" | "heal" | "blast";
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
  setGrid: React.Dispatch<React.SetStateAction<Cell[][]>>;
  startLink: (row: number, col: number) => void;
  extendLink: (row: number, col: number) => void;
  endLink: () => void;
  handleBombClick: (row: number, col: number) => void;
  enemyAttack: () => void;
  resetGame: () => void;
};

const GameContext = createContext<GameContextType | null>(null);

function makeEnemies(): Enemy[] {
  return [
    {
      id: "goblin",
      name: "Goblin King",
      hp: 80,
      maxHp: 80,
      attack: 8,
      defense: 2,
      sprite: "👺",
    },
    {
      id: "dragon",
      name: "Shadow Drake",
      hp: 150,
      maxHp: 150,
      attack: 15,
      defense: 5,
      sprite: "🐉",
    },
  ];
}

function makeHero(): Hero {
  return { hp: 100, maxHp: 100, attack: 10, mana: 30, maxMana: 100 };
}

function isAdjacent(a: [number, number], b: [number, number]): boolean {
  const dr = Math.abs(a[0] - b[0]);
  const dc = Math.abs(a[1] - b[1]);
  return dr <= 1 && dc <= 1 && (dr + dc > 0);
}

function applyGravityAndFill(grid: Cell[][]): Cell[][] {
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
      newGrid[row][col] = makeBlock();
    }
  }
  return newGrid;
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
  const floatCounter = useRef(0);
  // Always-fresh ref so closures can read current grid
  const gridRef = useRef(grid);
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

  const isLinkingRef = useRef(isLinking);
  useEffect(() => { isLinkingRef.current = isLinking; }, [isLinking]);

  const startLink = useCallback(
    (row: number, col: number) => {
      const cell = gridRef.current[row]?.[col];
      if (!cell || cell.isBomb) return;
      setIsLinking(true);
      setLinkPath([[row, col]]);
    },
    []
  );

  const extendLink = useCallback(
    (row: number, col: number) => {
      if (!isLinkingRef.current) return;
      const cell = gridRef.current[row]?.[col];
      if (!cell || cell.isBomb) return;

      setLinkPath((prev) => {
        if (prev.length === 0) return prev;
        const last = prev[prev.length - 1];
        if (last[0] === row && last[1] === col) return prev;

        const alreadyIdx = prev.findIndex(([r, c]) => r === row && c === col);
        if (alreadyIdx >= 0) {
          return prev.slice(0, alreadyIdx + 1);
        }

        const firstCell = gridRef.current[prev[0][0]][prev[0][1]];
        if (!firstCell) return prev;
        if (cell.color !== firstCell.color || cell.level !== firstCell.level)
          return prev;
        if (!isAdjacent(last, [row, col])) return prev;
        return [...prev, [row, col]];
      });
    },
    []
  );

  const endLink = useCallback(() => {
    if (!isLinkingRef.current) return;
    setIsLinking(false);

    setLinkPath((path) => {
      if (path.length < 3) return [];

      const lastPos = path[path.length - 1];
      const currentGrid = gridRef.current;
      const lastCell = currentGrid[lastPos[0]][lastPos[1]];
      if (!lastCell) return [];

      const newLevel = Math.min(lastCell.level + 1, 4) as 1 | 2 | 3 | 4;
      const isBomb = newLevel === 4;
      const mergedBlock: Block = { ...lastCell, level: newLevel, isBomb };

      const newGrid = currentGrid.map((r) => r.map((c) => c));
      for (let i = 0; i < path.length - 1; i++) {
        newGrid[path[i][0]][path[i][1]] = null;
      }
      newGrid[lastPos[0]][lastPos[1]] = mergedBlock;

      const afterGravity = applyGravityAndFill(newGrid);
      setGrid(afterGravity);

      const dmg = path.length * lastCell.level * 5;
      setEnemies((prev) =>
        prev.map((e, i) => {
          if (i === 0) {
            const taken = Math.max(0, dmg - e.defense);
            addDamageFloat(taken, "damage", 1, 3);
            return { ...e, hp: Math.max(0, e.hp - taken) };
          }
          return e;
        })
      );
      setScore((s) => s + path.length * 10);
      setComboCount((c) => c + 1);
      setTurn((t) => t + 1);

      return [];
    });
  }, [addDamageFloat]);

  const handleBombClick = useCallback(
    (row: number, col: number) => {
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

      const afterGravity = applyGravityAndFill(newGrid);
      setGrid(afterGravity);

      const blastDmg = count * 12;
      setEnemies((prev) =>
        prev.map((e, i) => {
          if (i === 0) {
            const taken = Math.max(0, blastDmg - e.defense);
            addDamageFloat(taken, "blast", 1, 3);
            return { ...e, hp: Math.max(0, e.hp - taken) };
          }
          return e;
        })
      );
      setScore((s) => s + count * 20);
      setTurn((t) => t + 1);
    },
    [addDamageFloat]
  );

  const enemyAttack = useCallback(() => {
    const alive = enemies.filter((e) => e.hp > 0);
    if (alive.length === 0) return;
    const totalDmg = alive.reduce((sum, e) => sum + e.attack, 0);
    setHero((prev) => {
      const newHp = Math.max(0, prev.hp - totalDmg);
      return { ...prev, hp: newHp };
    });
    addDamageFloat(totalDmg, "damage", 3, 2);
  }, [enemies, addDamageFloat]);

  useEffect(() => {
    const alive = enemies.filter((e) => e.hp > 0);
    if (alive.length === 0 && enemies.length > 0) {
      setComboCount(0);
    }
  }, [enemies]);

  const resetGame = useCallback(() => {
    setGrid(makeGrid());
    setHero(makeHero());
    setEnemies(makeEnemies());
    setScore(0);
    setTurn(1);
    setLinkPath([]);
    setIsLinking(false);
    setDamageFloats([]);
    setComboCount(0);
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
        setGrid,
        startLink,
        extendLink,
        endLink,
        handleBombClick,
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
