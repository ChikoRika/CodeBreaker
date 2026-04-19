import React, {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from "react";

// ─── Types ────────────────────────────────────────────────────────────────────

export type BlockColor = "red" | "blue" | "green" | "yellow" | "purple";
export type Element    = "fire" | "water" | "heal" | "light" | "wind";

export const COLOR_ELEMENT: Record<BlockColor, Element> = {
  red:    "fire",
  blue:   "water",
  green:  "heal",
  yellow: "light",
  purple: "wind",
};

export type Block = {
  level:  1 | 2 | 3 | 4;
  color:  BlockColor;
  isBomb: boolean;
};
export type Cell = Block | null;

export type Ally = {
  id:          string;
  element:     Element;
  name:        string;
  emoji:       string;
  label:       string;
  borderColor: string;
  bgTop:       string;
  bgBot:       string;
  textColor:   string;
  atk:         number;
  def:         number;
  hp:          number;
  maxHp:       number;
};

export type Boss = {
  hp:      number;
  maxHp:   number;
  def:     number;
  rage:    number;
  maxRage: number;
};

export type AttackEvent = {
  id:      string;
  element: Element;
  damage:  number;
};

export type DamageFloat = {
  id:    string;
  value: number;
  type:  "damage" | "heal" | "blast";
  row:   number;
  col:   number;
};

export type CombatHit = {
  id:         string;
  element:    Element;
  damage:     number;
  targetType: "boss" | "ally";
  allyIdx?:   number;
  strong?:    boolean;
};

export type BlockBreakEvent = {
  id:    string;
  items: Array<{ row: number; col: number; color: BlockColor }>;
};

export type BossAnimState   = "idle" | "hit" | "attack";
export type BossSkillEffect = "none" | "tenjikaibaku";

export const GRID_COLS        = 6;
export const GRID_ROWS        = 5;
export const FEVER_MAX        = 100;
export const FEVER_BASE_MS    = 5000;
export const STROKES_PER_TURN = 3;

// ─── Ally definitions (visual + stats) ───────────────────────────────────────

export const ALLY_DEFS = [
  {
    id: "fire",  element: "fire"  as Element, name: "아카네",
    emoji: "🔥", label: "불",
    borderColor: "#F97316", bgTop: "#FFF7ED", bgBot: "#FED7AA", textColor: "#C2410C",
    atk: 890,  def: 360, maxHp: 18000,
  },
  {
    id: "water", element: "water" as Element, name: "미유",
    emoji: "💧", label: "물",
    borderColor: "#3B82F6", bgTop: "#EFF6FF", bgBot: "#BFDBFE", textColor: "#1D4ED8",
    atk: 400,  def: 600, maxHp: 35000,
  },
  {
    id: "light", element: "light" as Element, name: "시즈카",
    emoji: "⚡", label: "빛",
    borderColor: "#EAB308", bgTop: "#FEFCE8", bgBot: "#FEF08A", textColor: "#A16207",
    atk: 780,  def: 490, maxHp: 28000,
  },
] as const;

function makeAllies(): Ally[] {
  return ALLY_DEFS.map((d) => ({ ...d, hp: d.maxHp }));
}

function makeBoss(): Boss {
  return { hp: 100000, maxHp: 100000, def: 200, rage: 0, maxRage: 1000 };
}

// ─── Context type ─────────────────────────────────────────────────────────────

export type GameContextType = {
  grid:            Cell[][];
  allies:          Ally[];
  boss:            Boss;
  bossAnim:        BossAnimState;
  bossSkillEffect: BossSkillEffect;
  currentAllyIdx:  number;
  strokesThisTurn: number;
  score:           number;
  turn:            number;
  linkPath:        [number, number][];
  isLinking:       boolean;
  damageFloats:    DamageFloat[];
  comboCount:      number;
  feverGauge:      number;
  isFever:         boolean;
  feverSecsLeft:   number;
  feverTimerPct:   number;
  attackEvents:    AttackEvent[];
  combatHits:      CombatHit[];
  blockBreakEvent: BlockBreakEvent | null;
  startLink:       (row: number, col: number) => void;
  extendLink:      (row: number, col: number) => void;
  endLink:         () => void;
  handleBombTap:   (row: number, col: number) => void;
  resetGame:       () => void;
};

// ─── Grid helpers ─────────────────────────────────────────────────────────────

const COLORS: BlockColor[] = ["red", "blue", "green", "yellow", "purple"];
const FEVER_COL_COLORS: BlockColor[] = ["red", "red", "blue", "blue", "yellow", "yellow"];

function randomColor(): BlockColor {
  return COLORS[Math.floor(Math.random() * COLORS.length)];
}

function makeBlock(feverFill?: boolean, col?: number): Block {
  const color = feverFill && col !== undefined ? FEVER_COL_COLORS[col] : randomColor();
  return { level: feverFill ? 2 : 1, color, isBomb: false };
}

function makeGrid(): Cell[][] {
  return Array.from({ length: GRID_ROWS }, () =>
    Array.from({ length: GRID_COLS }, () => makeBlock())
  );
}

function makeFeverGrid(): Cell[][] {
  const pairs: [BlockColor, BlockColor][] = [
    ["red", "blue"], ["yellow", "red"], ["blue", "yellow"],
    ["red", "blue"], ["yellow", "red"],
  ];
  return pairs.map(([c1, c2]) => [
    { level: 2, color: c1, isBomb: false },
    { level: 2, color: c1, isBomb: false },
    { level: 2, color: c1, isBomb: false },
    { level: 2, color: c2, isBomb: false },
    { level: 2, color: c2, isBomb: false },
    { level: 2, color: c2, isBomb: false },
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

export function isAdjacent(a: [number, number], b: [number, number]): boolean {
  return (
    Math.abs(a[0] - b[0]) <= 1 &&
    Math.abs(a[1] - b[1]) <= 1 &&
    (a[0] !== b[0] || a[1] !== b[1])
  );
}

function chainColor(path: [number, number][], grid: Cell[][]): BlockColor | null {
  for (const [r, c] of path) {
    const cell = grid[r][c];
    if (cell) return cell.color;
  }
  return null;
}

// ─── Damage helpers ───────────────────────────────────────────────────────────

function calcCoeff(color: BlockColor, count: number): number {
  switch (color) {
    case "red":    return count * 2;
    case "blue":   return count * 1;
    case "yellow": return count * 1;
    case "purple": {
      let total = 0;
      for (let i = 0; i < count; i++) total += Math.floor(Math.random() * 3) + 1;
      return total;
    }
    default: return count;
  }
}

function calcDamage(atk: number, coeff: number, targetDef: number): number {
  if (coeff <= 0) return 0;
  return Math.floor(atk * coeff * (350 / (350 + targetDef)));
}

// ─── Context ──────────────────────────────────────────────────────────────────

const GameContext = createContext<GameContextType | null>(null);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [grid,            setGrid]            = useState<Cell[][]>(makeGrid());
  const [allies,          setAllies]          = useState<Ally[]>(makeAllies());
  const [boss,            setBoss]            = useState<Boss>(makeBoss());
  const [bossAnim,        setBossAnim]        = useState<BossAnimState>("idle");
  const [bossSkillEffect, setBossSkillEffect] = useState<BossSkillEffect>("none");
  const [currentAllyIdx,  setCurrentAllyIdx]  = useState(0);
  const [strokesThisTurn, setStrokesThisTurn] = useState(0);
  const [score,           setScore]           = useState(0);
  const [turn,            setTurn]            = useState(1);
  const [linkPath,        setLinkPath]        = useState<[number, number][]>([]);
  const [isLinking,       setIsLinking]       = useState(false);
  const [damageFloats,    setDamageFloats]    = useState<DamageFloat[]>([]);
  const [comboCount,      setComboCount]      = useState(0);
  const [feverGauge,    setFeverGauge]    = useState(0);
  const [isFever,       setIsFever]       = useState(false);
  const [feverSecsLeft, setFeverSecsLeft] = useState(0);
  const [feverTimerPct, setFeverTimerPct] = useState(0);
  const [attackEvents,     setAttackEvents]     = useState<AttackEvent[]>([]);
  const [combatHits,       setCombatHits]       = useState<CombatHit[]>([]);
  const [blockBreakEvent,  setBlockBreakEvent]  = useState<BlockBreakEvent | null>(null);
  const combatHitCounter = useRef(0);

  // Synchronous refs
  const gridRef            = useRef(grid);
  const alliesRef          = useRef<Ally[]>(makeAllies());
  const bossRef            = useRef<Boss>(makeBoss());
  const linkPathRef        = useRef<[number, number][]>([]);
  const isLinkingRef       = useRef(false);
  const isFeverRef         = useRef(false);
  const feverGaugeRef      = useRef(0);
  const feverTimerMsRef    = useRef(0);
  const feverIntervalRef   = useRef<ReturnType<typeof setInterval> | null>(null);
  const currentAllyIdxRef  = useRef(0);
  const strokesThisTurnRef = useRef(0);
  const floatCounter       = useRef(0);
  const eventCounter       = useRef(0);

  const syncGrid    = (g: Cell[][]) => { gridRef.current   = g; setGrid(g); };
  const syncBoss    = (b: Boss)     => { bossRef.current   = b; setBoss(b); };
  const syncAllies  = (a: Ally[])   => { alliesRef.current = a; setAllies(a); };

  // ─── Float / event helpers ───────────────────────────────────────────────

  const addFloat = useCallback((value: number, type: DamageFloat["type"]) => {
    const id = `f${floatCounter.current++}`;
    setDamageFloats((p) => [...p, { id, value, type, row: 0, col: 0 }]);
    setTimeout(() => setDamageFloats((p) => p.filter((x) => x.id !== id)), 1400);
  }, []);

  const addAttackEvent = useCallback((element: Element, damage: number) => {
    const id = `atk${eventCounter.current++}`;
    setAttackEvents((p) => [...p, { id, element, damage }]);
    setTimeout(() => setAttackEvents((p) => p.filter((x) => x.id !== id)), 1500);
  }, []);

  // ─── Fever (time-based) ──────────────────────────────────────────────────

  const stopFeverTimer = useCallback(() => {
    if (feverIntervalRef.current) {
      clearInterval(feverIntervalRef.current);
      feverIntervalRef.current = null;
    }
  }, []);

  const startFeverTimer = useCallback(() => {
    stopFeverTimer();
    feverIntervalRef.current = setInterval(() => {
      feverTimerMsRef.current -= 100;
      if (feverTimerMsRef.current <= 0) {
        feverTimerMsRef.current = 0;
        stopFeverTimer();
        isFeverRef.current    = false;
        feverGaugeRef.current = 0;
        setIsFever(false);
        setFeverGauge(0);
        setFeverSecsLeft(0);
        setFeverTimerPct(0);
      } else {
        setFeverSecsLeft(Math.ceil(feverTimerMsRef.current / 1000));
        setFeverTimerPct(Math.min(1, feverTimerMsRef.current / FEVER_BASE_MS));
      }
    }, 100);
  }, [stopFeverTimer]);

  const activateFever = useCallback(() => {
    isFeverRef.current      = true;
    feverGaugeRef.current   = 0;
    feverTimerMsRef.current = FEVER_BASE_MS;
    setIsFever(true);
    setFeverGauge(0);
    setFeverSecsLeft(Math.ceil(FEVER_BASE_MS / 1000));
    setFeverTimerPct(1);
    syncGrid(makeFeverGrid());
    startFeverTimer();
  }, [startFeverTimer]);

  const addCombatHit = useCallback((
    element: Element, damage: number,
    targetType: CombatHit["targetType"], allyIdx?: number, strong?: boolean
  ) => {
    const id = `ch${combatHitCounter.current++}`;
    const hit: CombatHit = { id, element, damage, targetType, allyIdx, strong };
    setCombatHits((p) => [...p.slice(-9), hit]);
  }, []);

  // ─── Rage increase (called once per attack stroke) ───────────────────────

  const increaseRage = useCallback(() => {
    const b        = bossRef.current;
    const a        = alliesRef.current;
    const lostFrac = (b.maxHp - b.hp) / b.maxHp;
    const rnd1 = Math.floor(Math.random() * 91) + 10; // 10~100
    const rnd2 = Math.floor(Math.random() * 91) + 10; // 10~100
    const inc  = rnd1 + Math.floor(lostFrac * rnd2);

    const prevRage = b.rage;
    const rawRage  = prevRage + inc;

    if (rawRage >= b.maxRage) {
      // ── 천지개벽 ───────────────────────────────────────────────────────
      setBossAnim("attack");
      setBossSkillEffect("tenjikaibaku");
      const dmg = 10000;
      const hit = a.map((al) => ({ ...al, hp: Math.max(0, al.hp - dmg) }));
      syncAllies(hit);
      addFloat(dmg, "damage");
      a.forEach((al, i) => {
        setTimeout(() => addCombatHit("fire", dmg, "ally", i, true), i * 120);
      });
      const nb = { ...b, rage: 0 };
      syncBoss(nb);
      setTimeout(() => {
        setBossSkillEffect("none");
        setBossAnim("idle");
      }, 2600);
    } else {
      // ── 10% milestone attacks ──────────────────────────────────────────
      const prevMs = Math.floor(prevRage / 100);
      const newMs  = Math.floor(rawRage  / 100);
      if (newMs > prevMs) {
        const alive = a.filter((al) => al.hp > 0);
        if (alive.length > 0) {
          const target = alive[Math.floor(Math.random() * alive.length)];
          const targetIdx = a.findIndex((al) => al.id === target.id);
          const hit = a.map((al) =>
            al.id === target.id ? { ...al, hp: Math.max(0, al.hp - 1000) } : al
          );
          syncAllies(hit);
          addFloat(1000, "damage");
          addCombatHit("fire", 1000, "ally", targetIdx, false);
          setBossAnim("attack");
          setTimeout(() => setBossAnim("idle"), 450);
        }
      }
      const nb = { ...b, rage: rawRage };
      syncBoss(nb);
    }
  }, [addFloat, addCombatHit]);

  // ─── Boss HP damage (no rage — rage handled separately per stroke) ────────

  const damageBoss = useCallback((dmg: number, element: Element) => {
    if (dmg <= 0) return;
    addAttackEvent(element, dmg);
    addCombatHit(element, dmg, "boss", undefined, dmg > 8000);
    setBossAnim("hit");
    setTimeout(() => setBossAnim("idle"), 450);
    const nb = { ...bossRef.current, hp: Math.max(0, bossRef.current.hp - dmg) };
    syncBoss(nb);
  }, [addAttackEvent, addCombatHit]);

  // ─── Heal all allies ─────────────────────────────────────────────────────

  const healAllAllies = useCallback((perAlly: number) => {
    const hit = alliesRef.current.map((al) => ({
      ...al,
      hp: Math.min(al.maxHp, al.hp + perAlly),
    }));
    syncAllies(hit);
    addFloat(perAlly, "heal");
  }, [addFloat]);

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

    // Backtrack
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

    // Must match color (level doesn't matter)
    const ct = chainColor(cur, gridRef.current);
    if (ct !== null && newCell.color !== ct) return;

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

    const color       = chainColor(path, currentGrid) ?? lastCell.color;
    const element     = COLOR_ELEMENT[color];
    const mergeLevel  = lastCell.level;
    const newLevel    = Math.min(mergeLevel + 1, 4) as 1 | 2 | 3 | 4;
    const isBomb      = newLevel === 4;
    const blockCount  = path.length; // ALL blocks count for damage

    // Record cleared block positions for break animation
    const breakItems = path.slice(0, -1).map(([r, c]) => ({
      row: r, col: c,
      color: (currentGrid[r]?.[c]?.color ?? "red") as BlockColor,
    }));
    setBlockBreakEvent({ id: String(Date.now() + Math.random()), items: breakItems });

    // Apply grid changes: remove all blocks except last (becomes merged)
    const newGrid = currentGrid.map((r) => r.map((c) => c));
    for (let i = 0; i < path.length - 1; i++) newGrid[path[i][0]][path[i][1]] = null;
    newGrid[lastPos[0]][lastPos[1]] = { color, level: newLevel, isBomb };

    const afterGravity = applyGravityAndFill(newGrid, isFeverRef.current);
    syncGrid(afterGravity);

    // ── Attack: current turn ally attacks for all non-heal colors ────────────
    let isAttackStroke = false;

    if (element === "heal") {
      // Green: heal ALL allies 1,500 per block
      healAllAllies(1500 * blockCount);

    } else {
      // All other colors: current turn ally attacks using that color's coefficient
      const ally = alliesRef.current[currentAllyIdxRef.current];
      if (ally && ally.hp > 0) {
        const coeff = calcCoeff(color, blockCount);
        const dmg   = calcDamage(ally.atk, coeff, bossRef.current.def);
        damageBoss(dmg, ally.element);
      }
      isAttackStroke = true;
    }

    // Rage increases once per attack stroke
    if (isAttackStroke) increaseRage();

    setScore((s) => s + blockCount * 10);
    setComboCount((c) => c + 1);
    setTurn((t) => t + 1);

    // Fever gauge (outside fever) / time extension (inside fever)
    if (isFeverRef.current) {
      // Add 0.3s per block cleared during fever
      feverTimerMsRef.current = Math.min(
        feverTimerMsRef.current + blockCount * 300,
        15000 // cap at 15 seconds
      );
      setFeverSecsLeft(Math.ceil(feverTimerMsRef.current / 1000));
    } else {
      const fi = blockCount * mergeLevel * 4;
      const ng = Math.min(FEVER_MAX, feverGaugeRef.current + fi);
      feverGaugeRef.current = ng;
      setFeverGauge(ng);
      if (ng >= FEVER_MAX) activateFever();
    }

    // Advance stroke / turn
    const newStrokes = strokesThisTurnRef.current + 1;
    if (newStrokes >= STROKES_PER_TURN) {
      // Advance to next alive ally
      const allyCount = ALLY_DEFS.length;
      let nextIdx = (currentAllyIdxRef.current + 1) % allyCount;
      for (let i = 0; i < allyCount; i++) {
        if (alliesRef.current[nextIdx].hp > 0) break;
        nextIdx = (nextIdx + 1) % allyCount;
      }
      currentAllyIdxRef.current  = nextIdx;
      strokesThisTurnRef.current = 0;
      setCurrentAllyIdx(nextIdx);
      setStrokesThisTurn(0);
    } else {
      strokesThisTurnRef.current = newStrokes;
      setStrokesThisTurn(newStrokes);
    }
  }, [damageBoss, healAllAllies, increaseRage, activateFever]);

  // ─── Bomb ─────────────────────────────────────────────────────────────────

  const handleBombTap = useCallback((row: number, col: number) => {
    const currentGrid = gridRef.current;
    const cell = currentGrid[row]?.[col];
    if (!cell?.isBomb) return;

    const newGrid  = currentGrid.map((r) => r.map((c) => c));
    let   count    = 0;
    let   healBlocks = 0;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nr = row + dr; const nc = col + dc;
        if (nr >= 0 && nr < GRID_ROWS && nc >= 0 && nc < GRID_COLS) {
          if (newGrid[nr][nc]?.color === "green") healBlocks++;
          newGrid[nr][nc] = null;
          count++;
        }
      }
    }

    syncGrid(applyGravityAndFill(newGrid, isFeverRef.current));

    const attackBlocks = count - healBlocks;
    if (attackBlocks > 0) {
      const ally  = alliesRef.current[currentAllyIdxRef.current];
      const coeff = attackBlocks * 2;
      const dmg   = ally?.hp > 0
        ? calcDamage(ally.atk, coeff, bossRef.current.def)
        : attackBlocks * 12;
      const allyEl = ally?.hp > 0 ? ally.element : "fire" as Element;
      damageBoss(dmg, allyEl);
      addFloat(dmg, "blast");
      increaseRage();
    }
    if (healBlocks > 0) healAllAllies(1500 * healBlocks);

    setScore((s) => s + count * 20);
    setTurn((t) => t + 1);

    if (isFeverRef.current) {
      feverTimerMsRef.current = Math.min(feverTimerMsRef.current + count * 300, 15000);
      setFeverSecsLeft(Math.ceil(feverTimerMsRef.current / 1000));
      setFeverTimerPct(Math.min(1, feverTimerMsRef.current / FEVER_BASE_MS));
    } else {
      const fg = Math.min(FEVER_MAX, feverGaugeRef.current + count * 5);
      feverGaugeRef.current = fg;
      setFeverGauge(fg);
      if (fg >= FEVER_MAX) activateFever();
    }

    const newStrokes = strokesThisTurnRef.current + 1;
    if (newStrokes >= STROKES_PER_TURN) {
      const allyCount = ALLY_DEFS.length;
      let nextIdx = (currentAllyIdxRef.current + 1) % allyCount;
      for (let i = 0; i < allyCount; i++) {
        if (alliesRef.current[nextIdx].hp > 0) break;
        nextIdx = (nextIdx + 1) % allyCount;
      }
      currentAllyIdxRef.current  = nextIdx;
      strokesThisTurnRef.current = 0;
      setCurrentAllyIdx(nextIdx);
      setStrokesThisTurn(0);
    } else {
      strokesThisTurnRef.current = newStrokes;
      setStrokesThisTurn(newStrokes);
    }
  }, [damageBoss, healAllAllies, increaseRage, addFloat, activateFever]);

  // ─── Reset ────────────────────────────────────────────────────────────────

  const resetGame = useCallback(() => {
    const g = makeGrid();        syncGrid(g);
    const a = makeAllies();      syncAllies(a);
    const b = makeBoss();        syncBoss(b);
    setBossAnim("idle");
    setBossSkillEffect("none");
    setCurrentAllyIdx(0);        currentAllyIdxRef.current  = 0;
    setStrokesThisTurn(0);       strokesThisTurnRef.current = 0;
    setScore(0); setTurn(1);
    setLinkPath([]); linkPathRef.current = [];
    setIsLinking(false); isLinkingRef.current = false;
    setDamageFloats([]);
    setComboCount(0);
    setFeverGauge(0); feverGaugeRef.current = 0;
    setIsFever(false); isFeverRef.current = false;
    setFeverSecsLeft(0); setFeverTimerPct(0);
    feverTimerMsRef.current = 0; stopFeverTimer();
    setAttackEvents([]);
    setCombatHits([]);
  }, [stopFeverTimer]);

  return (
    <GameContext.Provider value={{
      grid, allies, boss, bossAnim, bossSkillEffect,
      currentAllyIdx, strokesThisTurn,
      score, turn, linkPath, isLinking,
      damageFloats, comboCount, feverGauge, isFever, feverSecsLeft,
      feverTimerPct, attackEvents, combatHits, blockBreakEvent,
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
