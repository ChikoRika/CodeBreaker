import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

// ─── Types ────────────────────────────────────────────────────────────────────

export type BlockColor = "red" | "blue" | "green" | "yellow" | "purple" | "rainbow";
export type Element    = "fire" | "water" | "heal" | "light" | "wind" | "dark";
export type SkillType  = "active" | "passive" | "leader";

export const COLOR_ELEMENT: Record<BlockColor, Element> = {
  red:     "fire",
  blue:    "water",
  green:   "heal",
  yellow:  "light",
  purple:  "wind",
  rainbow: "fire", // fallback; actual element decided by chain color
};

export type Block = {
  level:  1 | 2 | 3 | 4;
  color:  BlockColor;
  isBomb: boolean;
};
export type Cell = Block | null;

export type SkillDef = {
  id:   string;
  name: string;
  type: SkillType;
  icon: string;
  desc: string;
};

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
  atk:     number;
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
export type BossSkillEffect = "none" | "tenjikaibaku" | "cheonbeol_charge" | "cheonbeol" | "shuffle";

export const GRID_COLS        = 6;
export const GRID_ROWS        = 5;
export const FEVER_MAX        = 100;
export const FEVER_BASE_MS    = 5000;
export const FEVER_MAX_MS     = 12000;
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

// ─── Skill definitions per ally ───────────────────────────────────────────────

export const ALLY_SKILLS: Record<string, SkillDef[]> = {
  fire: [
    {
      id: "fire_active1",  name: "화염 강타",  type: "active",
      icon: "🔥",
      desc: "불꽃 에너지를 응집시켜 강타합니다.\n공격력의 800% 데미지를 입힙니다.",
    },
    {
      id: "fire_passive1", name: "불꽃 의지",  type: "passive",
      icon: "💪",
      desc: "체력이 30% 이하일 때 공격력이 30% 증가합니다.",
    },
    {
      id: "fire_leader1",  name: "화염 동료",  type: "leader",
      icon: "👑",
      desc: "파티 내 불 속성 유닛의 공격력이 15% 증가합니다.",
    },
  ],
  water: [
    {
      id: "water_active1",  name: "물결 치유",  type: "active",
      icon: "💧",
      desc: "아군 전체의 체력을 최대 HP의 20% 회복합니다.",
    },
    {
      id: "water_passive1", name: "방어의 물",  type: "passive",
      icon: "🛡️",
      desc: "받는 데미지를 15% 감소시킵니다.",
    },
    {
      id: "water_leader1",  name: "물의 수호",  type: "leader",
      icon: "👑",
      desc: "파티 전체의 체력이 10% 증가합니다.",
    },
  ],
  light: [
    {
      id: "light_active1",  name: "번개 일격",  type: "active",
      icon: "⚡",
      desc: "강력한 번개로 적을 공격합니다.\n공격력의 600% 데미지를 입힙니다.",
    },
    {
      id: "light_passive1", name: "빛의 가호",  type: "passive",
      icon: "✨",
      desc: "전투 중 매 3턴마다 자동으로 체력을 5% 회복합니다.",
    },
    {
      id: "light_leader1",  name: "빛의 증폭",  type: "leader",
      icon: "👑",
      desc: "파티 전체의 빛 속성 블록 효과가 20% 증가합니다.",
    },
  ],
};

function makeAllies(): Ally[] {
  return ALLY_DEFS.map((d) => ({ ...d, hp: d.maxHp }));
}

function makeBoss(): Boss {
  return { hp: 100000, maxHp: 100000, atk: 1000, def: 200, rage: 0, maxRage: 1000 };
}

// ─── Context type ─────────────────────────────────────────────────────────────

export type GameContextType = {
  grid:             Cell[][];
  allies:           Ally[];
  boss:             Boss;
  bossAnim:         BossAnimState;
  bossSkillEffect:  BossSkillEffect;
  currentAllyIdx:   number;
  strokesThisTurn:  number;
  score:            number;
  turn:             number;
  linkPath:         [number, number][];
  isLinking:        boolean;
  damageFloats:     DamageFloat[];
  comboCount:       number;
  feverGauge:       number;
  isFever:          boolean;
  feverSecsLeft:    number;
  feverTimerPct:    number;
  attackEvents:     AttackEvent[];
  combatHits:       CombatHit[];
  blockBreakEvent:  BlockBreakEvent | null;
  allySkillGauges:  number[];
  isPuzzleLocked:   boolean;
  startLink:        (row: number, col: number) => void;
  extendLink:       (row: number, col: number) => void;
  endLink:          () => void;
  handleBombTap:    (row: number, col: number) => void;
  useAllySkill:     (allyIdx: number, skillId: string) => void;
  resetGame:        () => void;
};

// ─── Grid helpers ─────────────────────────────────────────────────────────────

const COLORS: BlockColor[] = ["red", "blue", "green", "yellow", "purple"];
const FEVER_COL_COLORS: BlockColor[] = ["red", "red", "blue", "blue", "yellow", "yellow"];

// #4: Heal(green) blocks appear less often; rainbow is rare (~5%)
function randomColor(): BlockColor {
  const r = Math.random();
  if (r < 0.05) return "rainbow"; //  5% rainbow (connects to all)
  if (r < 0.13) return "green";   //  8% heal
  if (r < 0.36) return "red";     // 23% fire
  if (r < 0.59) return "blue";    // 23% water
  if (r < 0.79) return "yellow";  // 20% light
  return "purple";                 // 21% wind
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

// #5: Multiple fever grid patterns — randomly selected
function makeFeverGrid(): Cell[][] {
  const mk = (c: BlockColor): Block => ({ level: 2, color: c, isBomb: false });
  const patterns: (() => Cell[][])[] = [
    // Pattern 1: Left half / right half split
    () => {
      const pairs: [BlockColor, BlockColor][] = [
        ["red","blue"],["yellow","red"],["blue","yellow"],["red","blue"],["yellow","red"],
      ];
      return pairs.map(([c1,c2]) => [mk(c1),mk(c1),mk(c1),mk(c2),mk(c2),mk(c2)]);
    },
    // Pattern 2: Alternating columns
    () => {
      const cols: BlockColor[] = ["red","yellow","purple","blue","red","yellow"];
      return Array.from({ length: GRID_ROWS }, () => cols.map(mk));
    },
    // Pattern 3: Row stripes
    () => {
      const rows: BlockColor[] = ["red","blue","yellow","red","purple"];
      return rows.map((c) => Array.from({ length: GRID_COLS }, () => mk(c)));
    },
    // Pattern 4: Checker 2×2 blocks
    () => Array.from({ length: GRID_ROWS }, (_, r) =>
      Array.from({ length: GRID_COLS }, (__, c) => {
        const tile = Math.floor(r / 2) * 3 + Math.floor(c / 2);
        const colors: BlockColor[] = ["red","blue","yellow","red","blue","yellow"];
        return mk(colors[tile % colors.length]);
      })
    ),
    // Pattern 5: Diagonal stripes
    () => Array.from({ length: GRID_ROWS }, (_, r) =>
      Array.from({ length: GRID_COLS }, (__, c) => {
        const diag = (r + c) % 3;
        return mk(diag === 0 ? "red" : diag === 1 ? "yellow" : "purple");
      })
    ),
  ];
  return patterns[Math.floor(Math.random() * patterns.length)]();
}

// #3-1: Shuffle grid cells in place
function shuffleGrid(grid: Cell[][]): Cell[][] {
  const flat: Cell[] = grid.flat();
  for (let i = flat.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [flat[i], flat[j]] = [flat[j], flat[i]];
  }
  const newGrid: Cell[][] = [];
  for (let r = 0; r < GRID_ROWS; r++) {
    newGrid.push(flat.slice(r * GRID_COLS, (r + 1) * GRID_COLS));
  }
  return newGrid;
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

// Returns the LAST non-rainbow color in the path, or null if all rainbow.
// This lets rainbow act as a bridge: after a rainbow you can pivot to any color.
function chainColor(path: [number, number][], grid: Cell[][]): BlockColor | null {
  for (let i = path.length - 1; i >= 0; i--) {
    const [r, c] = path[i];
    const cell = grid[r][c];
    if (cell && cell.color !== "rainbow") return cell.color;
  }
  return null;
}

// ─── Damage helpers ───────────────────────────────────────────────────────────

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
  const [allySkillGauges,  setAllySkillGauges]  = useState<number[]>([0, 0, 0]);
  const [isPuzzleLocked,   setIsPuzzleLocked]   = useState(false);
  const combatHitCounter = useRef(0);
  const isPuzzleLockedRef = useRef(false);

  // Synchronous refs
  const gridRef             = useRef(grid);
  const alliesRef           = useRef<Ally[]>(makeAllies());
  const bossRef             = useRef<Boss>(makeBoss());
  const linkPathRef         = useRef<[number, number][]>([]);
  const isLinkingRef        = useRef(false);
  const isFeverRef          = useRef(false);
  const feverGaugeRef       = useRef(0);
  const feverTimerMsRef     = useRef(0);
  const feverIntervalRef    = useRef<ReturnType<typeof setInterval> | null>(null);
  const currentAllyIdxRef   = useRef(0);
  const strokesThisTurnRef  = useRef(0);
  const floatCounter        = useRef(0);
  const eventCounter        = useRef(0);
  const allySkillGaugesRef  = useRef<number[]>([0, 0, 0]);
  const comboCountRef       = useRef(0);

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

  // ─── Fever (time-based) — 2× faster drain ────────────────────────────────

  const stopFeverTimer = useCallback(() => {
    if (feverIntervalRef.current) {
      clearInterval(feverIntervalRef.current);
      feverIntervalRef.current = null;
    }
  }, []);

  const startFeverTimer = useCallback(() => {
    stopFeverTimer();
    feverIntervalRef.current = setInterval(() => {
      feverTimerMsRef.current -= 100; // drain 1000ms/s → 5000ms = 5 seconds
      if (feverTimerMsRef.current <= 0) {
        feverTimerMsRef.current = 0;
        stopFeverTimer();
        isFeverRef.current    = false;
        feverGaugeRef.current = 0;
        comboCountRef.current = 0;
        const freshGrid = makeGrid();
        gridRef.current = freshGrid;
        setGrid(freshGrid);
        setIsFever(false);
        setFeverGauge(0);
        setFeverSecsLeft(0);
        setFeverTimerPct(0);
        setComboCount(0);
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

  // ─── Rage increase — new boss skill system ───────────────────────────────

  const increaseRage = useCallback(() => {
    if (isPuzzleLockedRef.current) return;
    const b        = bossRef.current;
    const a        = alliesRef.current;
    const lostFrac = (b.maxHp - b.hp) / b.maxHp;
    const rnd1 = Math.floor(Math.random() * 91) + 10;
    const rnd2 = Math.floor(Math.random() * 91) + 10;
    const inc  = rnd1 + Math.floor(lostFrac * rnd2);

    const prevRage = b.rage;
    const rawRage  = prevRage + inc;

    if (rawRage >= b.maxRage) {
      // #3-2: 천벌 — 1/3 of each ally's maxHp damage (AoE)
      isPuzzleLockedRef.current = true;
      setIsPuzzleLocked(true);
      setBossAnim("attack");
      setBossSkillEffect("cheonbeol_charge");

      setTimeout(() => {
        setBossSkillEffect("cheonbeol");
        const hit = a.map((al) => ({ ...al, hp: Math.max(0, al.hp - Math.floor(al.maxHp / 3)) }));
        syncAllies(hit);
        a.forEach((al, i) => {
          setTimeout(() => addCombatHit("dark", Math.floor(al.maxHp / 3), "ally", i, true), i * 200);
        });
        syncBoss({ ...b, rage: 0 });

        setTimeout(() => {
          setBossSkillEffect("none");
          setBossAnim("idle");
          isPuzzleLockedRef.current = false;
          setIsPuzzleLocked(false);
        }, 2400);
      }, 1400);
    } else {
      // #3-1: Shuffle at every 20% milestone (200, 400, 600, 800)
      const prevStep = Math.floor(prevRage / 200);
      const newStep  = Math.floor(rawRage  / 200);
      if (newStep > prevStep) {
        const shuffled = shuffleGrid(gridRef.current);
        syncGrid(shuffled);
        setBossSkillEffect("shuffle");
        setTimeout(() => setBossSkillEffect("none"), 900);
      } else {
        // Normal attack every 100 rage
        const prevMs = Math.floor(prevRage / 100);
        const newMs  = Math.floor(rawRage  / 100);
        if (newMs > prevMs) {
          const alive = a.filter((al) => al.hp > 0);
          if (alive.length > 0) {
            const target    = alive[Math.floor(Math.random() * alive.length)];
            const targetIdx = a.findIndex((al) => al.id === target.id);
            syncAllies(a.map((al) =>
              al.id === target.id ? { ...al, hp: Math.max(0, al.hp - b.atk) } : al
            ));
            addFloat(b.atk, "damage");
            addCombatHit("fire", b.atk, "ally", targetIdx, false);
            setBossAnim("attack");
            setTimeout(() => setBossAnim("idle"), 450);
          }
        }
      }
      syncBoss({ ...b, rage: rawRage });
    }
  }, [addFloat, addCombatHit]);

  // ─── Boss HP damage — #1 allyIdx passthrough + #3-3 counter-attack ──────

  const damageBoss = useCallback((dmg: number, element: Element, srcAllyIdx?: number) => {
    if (dmg <= 0) return;
    addAttackEvent(element, dmg);
    addCombatHit(element, dmg, "boss", srcAllyIdx, dmg > 8000);
    setBossAnim("hit");
    setTimeout(() => setBossAnim("idle"), 450);
    syncBoss({ ...bossRef.current, hp: Math.max(0, bossRef.current.hp - dmg) });

    // #3-3: Counter-attack passive — boss fires rainbow lightning back
    if (srcAllyIdx !== undefined && alliesRef.current[srcAllyIdx]?.hp > 0) {
      const ctrDmg = Math.floor(alliesRef.current[srcAllyIdx].maxHp * 0.04);
      setTimeout(() => {
        const al = alliesRef.current;
        if (al[srcAllyIdx]?.hp > 0) {
          addCombatHit("dark", ctrDmg, "ally", srcAllyIdx, false);
          syncAllies(al.map((a, i) =>
            i === srcAllyIdx ? { ...a, hp: Math.max(0, a.hp - ctrDmg) } : a
          ));
        }
      }, 480);
    }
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

    // Rainbow connects to anything (incoming & outgoing).
    // Also, when the LAST block in the chain is rainbow, any color may follow.
    // During fever all blocks connect freely.
    const isNewRainbow  = newCell.color === "rainbow";
    const lastPos       = cur[cur.length - 1];
    const lastCell      = gridRef.current[lastPos[0]]?.[lastPos[1]];
    const lastIsRainbow = lastCell?.color === "rainbow";

    if (!isFeverRef.current && !isNewRainbow && !lastIsRainbow) {
      const ct = chainColor(cur, gridRef.current);
      if (ct !== null && newCell.color !== ct) return;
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

    const color      = chainColor(path, currentGrid) ?? lastCell.color;
    const element    = COLOR_ELEMENT[color];
    const mergeLevel = lastCell.level;
    const newLevel   = Math.min(mergeLevel + 1, 4) as 1 | 2 | 3 | 4;
    const isBomb     = newLevel === 4;
    // Rainbow blocks have no battle effect — exclude from blockCount
    const blockCount = path.filter(([r, c]) => currentGrid[r]?.[c]?.color !== "rainbow").length;
    const blueCount  = path.filter(([r, c]) => currentGrid[r]?.[c]?.color === "blue").length;

    // Level multiplier: L1=1×, L2=2×, L3=4×
    const levelMult  = mergeLevel === 3 ? 4 : mergeLevel === 2 ? 2 : 1;

    // Break animation
    const breakItems = path.slice(0, -1).map(([r, c]) => ({
      row: r, col: c,
      color: (currentGrid[r]?.[c]?.color ?? "red") as BlockColor,
    }));
    setBlockBreakEvent({ id: String(Date.now() + Math.random()), items: breakItems });

    // Apply grid changes
    const newGrid = currentGrid.map((r) => r.map((c) => c));
    for (let i = 0; i < path.length - 1; i++) newGrid[path[i][0]][path[i][1]] = null;
    newGrid[lastPos[0]][lastPos[1]] = { color, level: newLevel, isBomb };
    syncGrid(applyGravityAndFill(newGrid, isFeverRef.current));

    let isAttackStroke = false;

    // 피버 중 콤보 계수 (콤보 1개당 +20% 데미지/힐 강화)
    const comboMult = isFeverRef.current && comboCountRef.current > 0
      ? 1 + comboCountRef.current * 0.30  // #10: enhanced combo — 30% per stack
      : 1;

    if (element === "heal") {
      // Green: heal ALL allies, level multiplied + combo
      healAllAllies(Math.floor(1500 * blockCount * levelMult * comboMult));

    } else if (element === "water") {
      // Blue: skill gauge — 15% per blue block, NO damage
      const gain = blueCount * 15;
      const newGauges = allySkillGaugesRef.current.map((g, i) =>
        i === currentAllyIdxRef.current ? Math.min(100, g + gain) : g
      );
      allySkillGaugesRef.current = newGauges;
      setAllySkillGauges([...newGauges]);

    } else if (element === "light") {
      // #1: Yellow: ALL allies attack — pass each ally's index so projectiles fire from each
      alliesRef.current.forEach((ally, allyIdx) => {
        if (ally.hp > 0) {
          const coeff = blockCount * levelMult;
          damageBoss(
            Math.floor(calcDamage(ally.atk, coeff, bossRef.current.def) * comboMult),
            ally.element,
            allyIdx,  // #1 fix: pass allyIdx for each ally
          );
        }
      });
      isAttackStroke = true;

    } else {
      // Red (fire) or Purple (wind): current ally attacks + combo
      const curIdx = currentAllyIdxRef.current;
      const ally   = alliesRef.current[curIdx];
      if (ally && ally.hp > 0) {
        let coeff: number;
        if (color === "purple") {
          // Purple: random 1-10 per block
          let total = 0;
          for (let i = 0; i < blockCount; i++) total += Math.floor(Math.random() * 10) + 1;
          coeff = total * levelMult;
        } else {
          // Red: 2 per block
          coeff = blockCount * 2 * levelMult;
        }
        damageBoss(
          Math.floor(calcDamage(ally.atk, coeff, bossRef.current.def) * comboMult),
          ally.element,
          curIdx,  // pass current ally index
        );
      }
      isAttackStroke = true;
    }

    if (isAttackStroke) increaseRage();

    setScore((s) => s + blockCount * 10);
    setTurn((t) => t + 1);

    // 피버 고정 5초 — 추가 타임 없음, 콤보는 피버에서만 카운트
    if (isFeverRef.current) {
      // 피버 중: 콤보 증가
      comboCountRef.current += 1;
      setComboCount((c) => c + 1);
    } else {
      // 비피버: 콤보 리셋 + 피버 게이지 증가
      comboCountRef.current = 0;
      setComboCount(0);
      const fi = blockCount * mergeLevel * 4;
      const ng = Math.min(FEVER_MAX, feverGaugeRef.current + fi);
      feverGaugeRef.current = ng;
      setFeverGauge(ng);
      if (ng >= FEVER_MAX) activateFever();
    }

    // Advance stroke / turn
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
    }
    if (healBlocks > 0) healAllAllies(healBlocks * 1500);
    increaseRage();
  }, [damageBoss, healAllAllies, increaseRage, addFloat]);

  // ─── Use ally skill ────────────────────────────────────────────────────────

  const useAllySkill = useCallback((allyIdx: number, skillId: string) => {
    const newGauges = [...allySkillGaugesRef.current];
    newGauges[allyIdx] = 0;
    allySkillGaugesRef.current = newGauges;
    setAllySkillGauges([...newGauges]);

    const ally = alliesRef.current[allyIdx];
    if (!ally || ally.hp <= 0) return;

    // Apply skill effects
    if (skillId === "fire_active1") {
      const dmg = Math.floor(ally.atk * 8);
      damageBoss(dmg, ally.element);
    } else if (skillId === "water_active1") {
      const healPer = Math.floor(ally.maxHp * 0.2);
      healAllAllies(healPer);
    } else if (skillId === "light_active1") {
      const dmg = Math.floor(ally.atk * 6);
      damageBoss(dmg, ally.element);
    }
  }, [damageBoss, healAllAllies]);

  // ─── Reset ───────────────────────────────────────────────────────────────

  const resetGame = useCallback(() => {
    stopFeverTimer();
    const g = makeGrid();
    const a = makeAllies();
    const b = makeBoss();
    gridRef.current            = g;
    alliesRef.current          = a;
    bossRef.current            = b;
    linkPathRef.current        = [];
    isLinkingRef.current       = false;
    isFeverRef.current         = false;
    feverGaugeRef.current      = 0;
    feverTimerMsRef.current    = 0;
    currentAllyIdxRef.current  = 0;
    strokesThisTurnRef.current = 0;
    allySkillGaugesRef.current = [0, 0, 0];
    setGrid(g); setAllies(a); setBoss(b);
    setBossAnim("idle"); setBossSkillEffect("none");
    setCurrentAllyIdx(0); setStrokesThisTurn(0);
    setScore(0); setTurn(1);
    setLinkPath([]); setIsLinking(false);
    setDamageFloats([]); setComboCount(0);
    setFeverGauge(0); setIsFever(false);
    setFeverSecsLeft(0); setFeverTimerPct(0);
    setAttackEvents([]); setCombatHits([]);
    setBlockBreakEvent(null);
    setAllySkillGauges([0, 0, 0]);
  }, [stopFeverTimer]);

  const value: GameContextType = {
    grid, allies, boss, bossAnim, bossSkillEffect,
    currentAllyIdx, strokesThisTurn, score, turn,
    linkPath, isLinking,
    damageFloats, comboCount,
    feverGauge, isFever, feverSecsLeft, feverTimerPct,
    attackEvents, combatHits, blockBreakEvent,
    allySkillGauges, isPuzzleLocked,
    startLink, extendLink, endLink, handleBombTap, useAllySkill, resetGame,
  };

  // ── Cleanup fever timer on unmount to prevent state-update-after-unmount ──
  useEffect(() => {
    return () => {
      if (feverIntervalRef.current) {
        clearInterval(feverIntervalRef.current);
        feverIntervalRef.current = null;
      }
    };
  }, []);

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextType {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame must be inside GameProvider");
  return ctx;
}
