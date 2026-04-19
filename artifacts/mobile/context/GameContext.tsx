import React, {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from "react";

// ─── Types ────────────────────────────────────────────────────────────────────

export type BlockColor = "red" | "blue" | "green" | "yellow" | "purple";
export type Element = "fire" | "water" | "heal" | "light" | "wind";

export const COLOR_ELEMENT: Record<BlockColor, Element> = {
  red:    "fire",
  blue:   "water",
  green:  "heal",
  yellow: "light",
  purple: "wind",
};

export type Block = {
  level: 1 | 2 | 3 | 4;
  color: BlockColor;
  isBomb: boolean;
  isSkill: boolean;
};
export type Cell = Block | null;

export const GRID_COLS = 6;
export const GRID_ROWS = 5;
export const FEVER_MAX = 100;
export const FEVER_DURATION = 8;

export type Boss = {
  hp: number;
  maxHp: number;
  rage: number;     // fills as boss is hit; when maxRage → boss attacks
  maxRage: number;
  attack: number;
};

export type Hero = {
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
};

export type AttackEvent = {
  id: string;
  element: Element;
  damage: number;
};

export type DamageFloat = {
  id: string;
  value: number;
  type: "damage" | "heal" | "blast" | "skill";
  row: number;
  col: number;
};

export type BossAnimState = "idle" | "hit" | "attack";

export type GameContextType = {
  grid: Cell[][];
  hero: Hero;
  boss: Boss;
  bossAnim: BossAnimState;
  score: number;
  turn: number;
  linkPath: [number, number][];
  isLinking: boolean;
  damageFloats: DamageFloat[];
  comboCount: number;
  feverGauge: number;
  isFever: boolean;
  feverTurnsLeft: number;
  attackEvents: AttackEvent[];
  startLink: (row: number, col: number) => void;
  extendLink: (row: number, col: number) => void;
  endLink: () => void;
  handleBombTap: (row: number, col: number) => void;
  resetGame: () => void;
};

// ─── Grid helpers ─────────────────────────────────────────────────────────────

const COLORS: BlockColor[] = ["red", "blue", "green", "yellow", "purple"];
const FEVER_COL_COLORS: BlockColor[] = ["red", "red", "blue", "blue", "yellow", "yellow"];

function randomColor(): BlockColor {
  return COLORS[Math.floor(Math.random() * COLORS.length)];
}

function makeBlock(feverFill?: boolean, col?: number): Block {
  const color = feverFill && col !== undefined ? FEVER_COL_COLORS[col] : randomColor();
  const isSkill = !feverFill && Math.random() < 0.18;
  return { level: feverFill ? 2 : 1, color, isBomb: false, isSkill };
}

function makeGrid(): Cell[][] {
  return Array.from({ length: GRID_ROWS }, () =>
    Array.from({ length: GRID_COLS }, () => makeBlock())
  );
}

function makeFeverGrid(): Cell[][] {
  const pairs: [BlockColor, BlockColor][] = [
    ["red",    "blue"],
    ["yellow", "red"],
    ["blue",   "yellow"],
    ["red",    "blue"],
    ["yellow", "red"],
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
  const g = grid.map((row) => [...row]);
  for (let col = 0; col < GRID_COLS; col++) {
    let writeRow = GRID_ROWS - 1;
    for (let row = GRID_ROWS - 1; row >= 0; row--) {
      if (g[row][col] !== null) {
        g[writeRow][col] = g[row][col];
        if (writeRow !== row) g[row][col] = null;
        writeRow--;
      }
    }
    for (let row = writeRow; row >= 0; row--) {
      g[row][col] = makeBlock(feverActive, col);
    }
  }
  return g;
}

function isAdjacent(a: [number, number], b: [number, number]): boolean {
  return (
    Math.abs(a[0] - b[0]) <= 1 &&
    Math.abs(a[1] - b[1]) <= 1 &&
    (a[0] !== b[0] || a[1] !== b[1])
  );
}

function chainType(
  path: [number, number][],
  grid: Cell[][]
): { color: BlockColor; level: number } | null {
  for (const [r, c] of path) {
    const cell = grid[r][c];
    if (cell && !cell.isSkill) return { color: cell.color, level: cell.level };
  }
  return null;
}

// ─── Initial state helpers ────────────────────────────────────────────────────

function makeBoss(): Boss {
  return { hp: 500, maxHp: 500, rage: 0, maxRage: 100, attack: 22 };
}
function makeHero(): Hero {
  return { hp: 100, maxHp: 100, mana: 0, maxMana: 100 };
}

// ─── Context ──────────────────────────────────────────────────────────────────

const GameContext = createContext<GameContextType | null>(null);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [grid, setGrid]                 = useState<Cell[][]>(makeGrid());
  const [hero, setHero]                 = useState<Hero>(makeHero());
  const [boss, setBoss]                 = useState<Boss>(makeBoss());
  const [bossAnim, setBossAnim]         = useState<BossAnimState>("idle");
  const [score, setScore]               = useState(0);
  const [turn, setTurn]                 = useState(1);
  const [linkPath, setLinkPath]         = useState<[number, number][]>([]);
  const [isLinking, setIsLinking]       = useState(false);
  const [damageFloats, setDamageFloats] = useState<DamageFloat[]>([]);
  const [comboCount, setComboCount]     = useState(0);
  const [feverGauge, setFeverGauge]     = useState(0);
  const [isFever, setIsFever]           = useState(false);
  const [feverTurnsLeft, setFeverTurnsLeft] = useState(0);
  const [attackEvents, setAttackEvents] = useState<AttackEvent[]>([]);

  const gridRef         = useRef(grid);
  const linkPathRef     = useRef<[number, number][]>([]);
  const isLinkingRef    = useRef(false);
  const isFeverRef      = useRef(false);
  const feverGaugeRef   = useRef(0);
  const feverTurnsRef   = useRef(0);
  const floatCounter    = useRef(0);
  const eventCounter    = useRef(0);
  const bossRef         = useRef(boss);

  const syncGrid = (g: Cell[][]) => { gridRef.current = g; setGrid(g); };
  const syncBoss = (b: Boss)     => { bossRef.current  = b; setBoss(b); };

  // ─── Float/event helpers ──────────────────────────────────────────────────

  const addFloat = useCallback(
    (value: number, type: DamageFloat["type"]) => {
      const id = `f${floatCounter.current++}`;
      setDamageFloats((p) => [...p, { id, value, type, row: 0, col: 0 }]);
      setTimeout(() => setDamageFloats((p) => p.filter((x) => x.id !== id)), 1300);
    }, []
  );

  const addAttackEvent = useCallback(
    (element: Element, damage: number) => {
      const id = `atk${eventCounter.current++}`;
      const evt: AttackEvent = { id, element, damage };
      setAttackEvents((p) => [...p, evt]);
      setTimeout(() => setAttackEvents((p) => p.filter((x) => x.id !== id)), 1500);
    }, []
  );

  // ─── Fever ────────────────────────────────────────────────────────────────

  const activateFever = useCallback(() => {
    isFeverRef.current    = true;
    feverGaugeRef.current = 0;
    feverTurnsRef.current = FEVER_DURATION;
    setIsFever(true);
    setFeverGauge(0);
    setFeverTurnsLeft(FEVER_DURATION);
    const fg = makeFeverGrid();
    syncGrid(fg);
  }, []);

  // ─── Boss damage + rage ───────────────────────────────────────────────────

  const damageBoss = useCallback(
    (dmg: number, element: Element) => {
      if (dmg <= 0) return;
      addAttackEvent(element, dmg);
      setBossAnim("hit");
      setTimeout(() => setBossAnim("idle"), 500);

      setBoss((prev) => {
        const newHp   = Math.max(0, prev.hp - dmg);
        const newRage = prev.rage + dmg;
        if (newRage >= prev.maxRage) {
          // Boss attacks!
          setBossAnim("attack");
          setTimeout(() => setBossAnim("idle"), 600);
          const atkDmg = prev.attack;
          setHero((h) => ({ ...h, hp: Math.max(0, h.hp - atkDmg) }));
          addFloat(atkDmg, "damage");
          const b = { ...prev, hp: newHp, rage: newRage - prev.maxRage };
          bossRef.current = b;
          return b;
        }
        const b = { ...prev, hp: newHp, rage: newRage };
        bossRef.current = b;
        return b;
      });
    },
    [addAttackEvent, addFloat]
  );

  // ─── Heal hero ────────────────────────────────────────────────────────────

  const healHero = useCallback(
    (amount: number) => {
      setHero((h) => ({
        ...h,
        hp: Math.min(h.maxHp, h.hp + amount),
      }));
      addFloat(amount, "heal");
    }, [addFloat]
  );

  // ─── Link mechanics ───────────────────────────────────────────────────────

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
    const cur = linkPathRef.current;
    if (!cur.length) return;
    const last = cur[cur.length - 1];
    if (last[0] === row && last[1] === col) return;

    const idx = cur.findIndex(([r, c]) => r === row && c === col);
    if (idx >= 0) {
      const trimmed = cur.slice(0, idx + 1);
      linkPathRef.current = trimmed;
      setLinkPath(trimmed);
      return;
    }

    const newCell = gridRef.current[row]?.[col];
    if (!newCell || newCell.isBomb) return;
    if (!isAdjacent(last, [row, col])) return;

    const ct = chainType(cur, gridRef.current);
    if (ct !== null && !newCell.isSkill) {
      if (newCell.color !== ct.color || newCell.level !== ct.level) return;
    }

    const newPath: [number, number][] = [...cur, [row, col]];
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

    const currentGrid = gridRef.current;
    const lastPos  = path[path.length - 1];
    const lastCell = currentGrid[lastPos[0]]?.[lastPos[1]];
    if (!lastCell) return;

    const ct         = chainType(path, currentGrid);
    const mergeColor = ct ? ct.color : lastCell.color;
    const mergeLevel = ct ? ct.level : lastCell.level;
    const newLevel   = Math.min(mergeLevel + 1, 4) as 1 | 2 | 3 | 4;
    const isBomb     = newLevel === 4;

    const mergedBlock: Block = { color: mergeColor, level: newLevel, isBomb, isSkill: false };

    const newGrid = currentGrid.map((r) => r.map((c) => c));
    for (let i = 0; i < path.length - 1; i++) newGrid[path[i][0]][path[i][1]] = null;
    newGrid[lastPos[0]][lastPos[1]] = mergedBlock;

    const afterGravity = applyGravityAndFill(newGrid, isFeverRef.current);
    syncGrid(afterGravity);

    const removedCount = path.length - 1;
    const hasSkill     = path.some(([r, c]) => currentGrid[r]?.[c]?.isSkill);
    const skillBonus   = hasSkill ? 1.5 : 1;
    const element      = COLOR_ELEMENT[mergeColor];

    if (element === "heal") {
      const healAmt = Math.floor(removedCount * mergeLevel * 4 * skillBonus);
      healHero(healAmt);
    } else {
      const dmg = Math.floor(removedCount * mergeLevel * 5 * skillBonus);
      damageBoss(dmg, element);
    }

    setScore((s) => s + removedCount * 10 * (hasSkill ? 2 : 1));
    setComboCount((c) => c + 1);
    setTurn((t) => t + 1);

    // Fever gauge
    const fi = removedCount * mergeLevel * 4;
    const ng = Math.min(FEVER_MAX, feverGaugeRef.current + fi);
    feverGaugeRef.current = ng;
    setFeverGauge(ng);
    if (ng >= FEVER_MAX && !isFeverRef.current) activateFever();

    if (isFeverRef.current) {
      const nt = feverTurnsRef.current - 1;
      feverTurnsRef.current = nt;
      setFeverTurnsLeft(nt);
      if (nt <= 0) { isFeverRef.current = false; setIsFever(false); }
    }
  }, [damageBoss, healHero, activateFever]);

  // ─── Bomb ─────────────────────────────────────────────────────────────────

  const handleBombTap = useCallback((row: number, col: number) => {
    const currentGrid = gridRef.current;
    const cell = currentGrid[row]?.[col];
    if (!cell?.isBomb) return;

    const newGrid = currentGrid.map((r) => r.map((c) => c));
    let count = 0;
    let healCount = 0;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nr = row + dr; const nc = col + dc;
        if (nr >= 0 && nr < GRID_ROWS && nc >= 0 && nc < GRID_COLS) {
          if (newGrid[nr][nc]?.color === "green") healCount++;
          newGrid[nr][nc] = null;
          count++;
        }
      }
    }

    const afterGravity = applyGravityAndFill(newGrid, isFeverRef.current);
    syncGrid(afterGravity);

    const blastDmg = (count - healCount) * 12;
    damageBoss(blastDmg, COLOR_ELEMENT[cell.color] === "heal" ? "fire" : COLOR_ELEMENT[cell.color]);
    if (healCount > 0) healHero(healCount * 20);

    addFloat(blastDmg, "blast");
    setScore((s) => s + count * 20);
    setTurn((t) => t + 1);

    const fg = Math.min(FEVER_MAX, feverGaugeRef.current + count * 5);
    feverGaugeRef.current = fg;
    setFeverGauge(fg);
    if (fg >= FEVER_MAX && !isFeverRef.current) activateFever();
  }, [damageBoss, healHero, addFloat, activateFever]);

  // ─── Reset ────────────────────────────────────────────────────────────────

  const resetGame = useCallback(() => {
    const g = makeGrid();
    syncGrid(g);
    const h = makeHero(); setHero(h);
    const b = makeBoss(); syncBoss(b);
    setBossAnim("idle");
    setScore(0); setTurn(1);
    setLinkPath([]); linkPathRef.current = [];
    setIsLinking(false); isLinkingRef.current = false;
    setDamageFloats([]);
    setComboCount(0);
    setFeverGauge(0); feverGaugeRef.current = 0;
    setIsFever(false); isFeverRef.current = false;
    setFeverTurnsLeft(0); feverTurnsRef.current = 0;
    setAttackEvents([]);
  }, []);

  return (
    <GameContext.Provider value={{
      grid, hero, boss, bossAnim, score, turn, linkPath, isLinking,
      damageFloats, comboCount, feverGauge, isFever, feverTurnsLeft,
      attackEvents,
      startLink, extendLink, endLink, handleBombTap, resetGame,
    }}>
      {children}
    </GameContext.Provider>
  );
}

export function useGame(): GameContextType {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame must be used within GameProvider");
  return ctx;
}
