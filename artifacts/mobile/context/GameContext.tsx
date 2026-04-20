import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

// ─── Types ────────────────────────────────────────────────────────────────────

export type BlockColor  = "red" | "blue" | "green" | "yellow" | "pink";
export type Element     = "fire" | "water" | "wind" | "light";
export type BattlePhase = "PLAYER_TURN" | "ACTION_PHASE" | "BOSS_PHASE" | "CLEANUP_PHASE";
export type BossAnimState = "idle" | "hit" | "attack";

export type NormalBlock   = { kind: "normal";    color: BlockColor; level: 1|2|3|4 };
export type Obstacle1Block = { kind: "obstacle1"; color: BlockColor; hp: 1|2 };
export type Obstacle2Block = { kind: "obstacle2" };
export type GiantPartBlock = { kind: "giant_part"; giantId: string };
export type Block = NormalBlock | Obstacle1Block | Obstacle2Block | GiantPartBlock;
export type Cell  = Block | null;

export type GiantBlock = {
  id:      string;
  row:     number;   // top-left row
  col:     number;   // top-left col
  size:    2 | 3;
  color:   BlockColor;
  element: Element;
  allyId:  string;   // which ally owns this giant block
};

export type Ally = {
  id:           string;
  element:      Element;
  name:         string;
  emoji:        string;
  label:        string;
  borderColor:  string;
  bgTop:        string;
  bgBot:        string;
  textColor:    string;
  atk:          number;
  def:          number;
  hp:           number;
  maxHp:        number;
  skillType:    "active" | "passive";
  skillName:    string;
  skillDesc:    string;
  skillIcon:    string;
  giantSkillName: string;
  giantSkillDesc: string;
};

export type Boss = {
  hp:           number;
  maxHp:        number;
  atk:          number;
  def:          number;
  element:      Element;
  count:        number;    // current countdown
  maxCount:     number;    // 3 normally → 2 when enraged
  skillIndex:   number;    // next skill to use (0,1,2 cycling)
  isEnraged:    boolean;
};

export type BossSkill = {
  name:     string;
  desc:     string;
  animHint: string;  // describes the visual effect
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

// Legacy compat — still used in overlays
export type BossSkillEffect = "none" | "tenjikaibaku" | "cheonbeol_charge" | "cheonbeol" | "shuffle"
  | "rock_fall" | "earth_roar" | "element_lock" | "dual_pattern";

// ─── Constants ────────────────────────────────────────────────────────────────

export const GRID_COLS     = 6;
export const GRID_ROWS     = 5;
export const FEVER_MAX     = 100;
export const FEVER_BASE_MS = 5000;

// Color → Element
export const COLOR_ELEMENT: Record<BlockColor, Element | "heal"> = {
  red:    "fire",
  blue:   "water",
  green:  "wind",
  yellow: "light",
  pink:   "heal",
};

// Element advantage: fire > wind > water > fire (cycle); light neutral
export function elementMult(attacker: Element, defender: Element): number {
  if (attacker === defender) return 1.0;
  if (attacker === "fire"  && defender === "wind")  return 1.5;
  if (attacker === "wind"  && defender === "fire")  return 0.7;
  if (attacker === "wind"  && defender === "water") return 1.5;
  if (attacker === "water" && defender === "wind")  return 0.7;
  if (attacker === "water" && defender === "fire")  return 1.5;
  if (attacker === "fire"  && defender === "water") return 0.7;
  return 1.0; // light neutral
}

// ─── Boss skill definitions ───────────────────────────────────────────────────

export const GRAK_SKILLS: BossSkill[] = [
  {
    name:     "낙석 주의",
    desc:     "퍼즐 판의 랜덤한 3개 칸에 바위를 소환합니다.",
    animHint: "rock_fall",
  },
  {
    name:     "대지의 울림",
    desc:     "아군 전체에게 광역 데미지 + 피버 게이지 15% 감소.",
    animHint: "earth_roar",
  },
  {
    name:     "이중 패턴",
    desc:     "퍼즐 블록을 모두 먹어치운 후 새 블록으로 교체, 전체 광역 공격을 시전합니다.",
    animHint: "dual_pattern",
  },
];

// ─── Ally definitions ─────────────────────────────────────────────────────────

export const ALLY_DEFS = [
  {
    id: "fire", element: "fire" as Element, name: "아카네",
    emoji: "🔥", label: "불",
    borderColor: "#F97316", bgTop: "#FFF7ED", bgBot: "#FED7AA", textColor: "#C2410C",
    atk: 2800, def: 1200, maxHp: 45000,
    skillType: "active" as const,
    skillName: "화염 강타", skillIcon: "🔥",
    skillDesc: "공격력의 1200% 화염 데미지를 입힙니다.",
    giantSkillName: "화염 폭발",
    giantSkillDesc: "공격력의 2500% 초강력 화염 데미지.",
  },
  {
    id: "water", element: "water" as Element, name: "미유",
    emoji: "💧", label: "물",
    borderColor: "#3B82F6", bgTop: "#EFF6FF", bgBot: "#BFDBFE", textColor: "#1D4ED8",
    atk: 1400, def: 2800, maxHp: 80000,
    skillType: "passive" as const,
    skillName: "방어의 물", skillIcon: "🛡️",
    skillDesc: "받는 데미지를 15% 감소시킵니다.",
    giantSkillName: "파도 치유",
    giantSkillDesc: "아군 전체 HP를 최대치의 35% 회복합니다.",
  },
  {
    id: "wind", element: "wind" as Element, name: "카제",
    emoji: "🌀", label: "풍",
    borderColor: "#10B981", bgTop: "#ECFDF5", bgBot: "#A7F3D0", textColor: "#065F46",
    atk: 2200, def: 1600, maxHp: 58000,
    skillType: "active" as const,
    skillName: "선풍 강타", skillIcon: "🌀",
    skillDesc: "공격력의 1000% 풍속성 데미지를 입힙니다.",
    giantSkillName: "폭풍 강타",
    giantSkillDesc: "풍속성 데미지 + 보스 카운트 1 감소.",
  },
];

function makeAllies(): Ally[] {
  return ALLY_DEFS.map((d) => ({ ...d, hp: d.maxHp }));
}

function makeBoss(): Boss {
  return {
    hp: 300000, maxHp: 300000,
    atk: 5500, def: 2500,
    element: "light" as Element,
    count: 3, maxCount: 3,
    skillIndex: 0,
    isEnraged: false,
  };
}

// ─── Grid helpers ─────────────────────────────────────────────────────────────

// Normal block color weights: red/blue/green/yellow equal, pink = half each
const COLOR_POOL: BlockColor[] = [
  "red","red",
  "blue","blue",
  "green","green",
  "yellow","yellow",
  "pink",
];

function randomColor(): BlockColor {
  return COLOR_POOL[Math.floor(Math.random() * COLOR_POOL.length)];
}

function makeNormalBlock(): NormalBlock {
  return { kind: "normal", color: randomColor(), level: 1 };
}

function makeGrid(): Cell[][] {
  return Array.from({ length: GRID_ROWS }, () =>
    Array.from({ length: GRID_COLS }, () => makeNormalBlock())
  );
}

export function isAdjacent(a: [number, number], b: [number, number]): boolean {
  return (
    Math.abs(a[0] - b[0]) <= 1 &&
    Math.abs(a[1] - b[1]) <= 1 &&
    (a[0] !== b[0] || a[1] !== b[1])
  );
}

// Returns the color of the chain (all blocks must be same color)
function chainColor(path: [number, number][], grid: Cell[][]): BlockColor | null {
  for (const [r, c] of path) {
    const cell = grid[r]?.[c];
    if (cell?.kind === "normal" || cell?.kind === "obstacle1") {
      return (cell as NormalBlock | Obstacle1Block).color;
    }
  }
  return null;
}

// Apply gravity: blocks fall down, empty cells at top filled with new blocks.
// giant_part cells are FIXED — they must never be overwritten.
function applyGravity(grid: Cell[][], lockedColor?: BlockColor): Cell[][] {
  const g = grid.map((row) => [...row]);
  for (let col = 0; col < GRID_COLS; col++) {
    // 1. Collect all moveable (non-null, non-giant_part) cells, bottom-to-top
    const moveable: Cell[] = [];
    for (let row = GRID_ROWS - 1; row >= 0; row--) {
      const cell = g[row][col];
      if (cell !== null && cell.kind !== "giant_part") {
        moveable.push(cell);
      }
    }
    // 2. Clear every non-giant_part slot in the column
    for (let row = 0; row < GRID_ROWS; row++) {
      if (g[row][col]?.kind !== "giant_part") {
        g[row][col] = null;
      }
    }
    // 3. Re-fill from bottom upward, skipping giant_part slots.
    //    Existing moveable cells go first (gravity), then new blocks fill the rest.
    let moveIdx = 0;
    for (let row = GRID_ROWS - 1; row >= 0; row--) {
      if (g[row][col]?.kind === "giant_part") continue; // leave these alone
      if (moveIdx < moveable.length) {
        g[row][col] = moveable[moveIdx++];
      } else {
        g[row][col] = makeNormalBlock();
      }
    }
  }
  return g;
}

// Clear obstacle2 blocks adjacent to any of the cleared positions
function clearAdjacentObstacle2(grid: Cell[][], clearedPositions: [number,number][]): Cell[][] {
  const g = grid.map((r) => [...r]);
  const toRemove = new Set<string>();
  for (const [cr, cc] of clearedPositions) {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = cr + dr, nc = cc + dc;
        if (nr >= 0 && nr < GRID_ROWS && nc >= 0 && nc < GRID_COLS) {
          if (g[nr][nc]?.kind === "obstacle2") {
            toRemove.add(`${nr},${nc}`);
          }
        }
      }
    }
  }
  for (const key of toRemove) {
    const [r, c] = key.split(",").map(Number);
    g[r][c] = null;
  }
  return g;
}

// Place obstacle2 blocks at random empty normal positions (for boss skill)
function spawnObstacle2(grid: Cell[][], count: number): Cell[][] {
  const g = grid.map((r) => [...r]);
  const empties: [number, number][] = [];
  for (let r = 0; r < GRID_ROWS; r++)
    for (let c = 0; c < GRID_COLS; c++)
      if (g[r][c]?.kind === "normal") empties.push([r, c]);
  for (let i = 0; i < Math.min(count, empties.length); i++) {
    const idx = Math.floor(Math.random() * (empties.length - i));
    const [er, ec] = empties[idx];
    empties[idx] = empties[empties.length - 1 - i];
    g[er][ec] = { kind: "obstacle2" };
  }
  return g;
}

// Place obstacle1 blocks (colored, boss thumbnail, 2 hp)
function spawnObstacle1(grid: Cell[][], count: number): Cell[][] {
  const g = grid.map((r) => [...r]);
  const colors: BlockColor[] = ["red", "blue", "green", "yellow", "pink"];
  const empties: [number, number][] = [];
  for (let r = 0; r < GRID_ROWS; r++)
    for (let c = 0; c < GRID_COLS; c++)
      if (g[r][c]?.kind === "normal") empties.push([r, c]);
  for (let i = 0; i < Math.min(count, empties.length); i++) {
    const idx = Math.floor(Math.random() * (empties.length - i));
    const [er, ec] = empties[idx];
    empties[idx] = empties[empties.length - 1 - i];
    g[er][ec] = {
      kind:  "obstacle1",
      color: colors[Math.floor(Math.random() * colors.length)],
      hp:    2,
    };
  }
  return g;
}

// ─── Giant block helpers ──────────────────────────────────────────────────────

let giantIdCounter = 0;

// Find top-left corner position for a giant block (size×size),
// with lastRow/lastCol being one of its 4 corners.
function findGiantPosition(
  lastRow: number, lastCol: number, size: number,
  grid: Cell[][], giants: GiantBlock[]
): { row: number; col: number } | null {
  // 4 corner offsets: [lastBlock is top-left, top-right, bottom-left, bottom-right]
  const offsets = [
    [0, 0],
    [0, -(size - 1)],
    [-(size - 1), 0],
    [-(size - 1), -(size - 1)],
  ];
  for (const [dr, dc] of offsets) {
    const topRow = lastRow + dr;
    const topCol = lastCol + dc;
    if (topRow < 0 || topCol < 0 || topRow + size > GRID_ROWS || topCol + size > GRID_COLS) continue;
    let conflict = false;
    outer: for (let r = topRow; r < topRow + size; r++) {
      for (let c = topCol; c < topCol + size; c++) {
        const cell = grid[r]?.[c];
        if (cell?.kind === "obstacle2" || cell?.kind === "giant_part") {
          conflict = true; break outer;
        }
        for (const g of giants) {
          if (r >= g.row && r < g.row + g.size && c >= g.col && c < g.col + g.size) {
            conflict = true; break outer;
          }
        }
      }
    }
    if (!conflict) return { row: topRow, col: topCol };
  }
  return null;
}

// Create giant block in grid + giants array
function createGiantBlock(
  topRow: number, topCol: number, size: 2|3, color: BlockColor, element: Element,
  grid: Cell[][], giants: GiantBlock[], allyId: string
): { grid: Cell[][]; giants: GiantBlock[] } {
  const id = `giant_${giantIdCounter++}`;
  const newGrid = grid.map((r) => [...r]);
  const newGiants = [...giants, { id, row: topRow, col: topCol, size, color, element, allyId }];
  for (let r = topRow; r < topRow + size; r++) {
    for (let c = topCol; c < topCol + size; c++) {
      newGrid[r][c] = { kind: "giant_part", giantId: id };
    }
  }
  return { grid: newGrid, giants: newGiants };
}

// Explode a giant block: remove it + clear surrounding radius
function explodeGiant(
  giantId: string, grid: Cell[][], giants: GiantBlock[]
): { grid: Cell[][]; giants: GiantBlock[]; cleared: [number,number][] } {
  const giant = giants.find((g) => g.id === giantId);
  if (!giant) return { grid, giants, cleared: [] };

  const radius = giant.size === 2 ? 1 : 2;
  const newGrid = grid.map((r) => [...r]);

  // Remove giant_part cells
  const clearedByGiant: [number,number][] = [];
  for (let r = giant.row; r < giant.row + giant.size; r++) {
    for (let c = giant.col; c < giant.col + giant.size; c++) {
      newGrid[r][c] = null;
      clearedByGiant.push([r, c]);
    }
  }

  // Explode surrounding area
  const explosion: [number,number][] = [];
  const minR = Math.max(0, giant.row - radius);
  const maxR = Math.min(GRID_ROWS - 1, giant.row + giant.size - 1 + radius);
  const minC = Math.max(0, giant.col - radius);
  const maxC = Math.min(GRID_COLS - 1, giant.col + giant.size - 1 + radius);
  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      const cell = newGrid[r][c];
      if (cell !== null && cell.kind !== "obstacle2") {
        newGrid[r][c] = null;
        explosion.push([r, c]);
      }
    }
  }

  // Remove adjacent obstacle2 triggered by explosion
  const allCleared = [...clearedByGiant, ...explosion];
  const g2 = clearAdjacentObstacle2(newGrid, allCleared);

  return {
    grid: g2,
    giants: giants.filter((g) => g.id !== giantId),
    cleared: allCleared,
  };
}

// ─── Damage formulas ──────────────────────────────────────────────────────────

// Ally attack: new formula per spec
function calcAllyDamage(
  normalBlocksRemoved: NormalBlock[],
  pathLength: number,
  attackerElement: Element,
  bossElement: Element,
  bossDef: number,
  panelExplosionBonus = 1.0,
): number {
  const count = normalBlocksRemoved.length;
  if (count === 0) return 0;
  const levelSum = normalBlocksRemoved.reduce((s, b) => s + b.level, 0);
  const base     = levelSum * 800;
  const chain    = 1 + pathLength * pathLength * 0.1;
  const typeM    = elementMult(attackerElement, bossElement);
  const elemB    = 1.5 * typeM;   // 속성 일치 1.5 × 상성 배율
  const temp     = base * chain * elemB * panelExplosionBonus;
  return Math.max(1, Math.floor(temp) - bossDef);
}

// Boss attack on ally
function calcBossDamage(bossAtk: number, allyDef: number, allyIsPassiveWater: boolean): number {
  const reduction = allyIsPassiveWater ? 0.85 : 1.0; // 미유 패시브 15% 감소
  const raw = Math.max(Math.floor(bossAtk * 0.1), bossAtk - allyDef);
  return Math.floor(raw * reduction);
}

// ─── Context type ─────────────────────────────────────────────────────────────

export type GameContextType = {
  grid:              Cell[][];
  giants:            GiantBlock[];
  allies:            Ally[];
  boss:              Boss;
  bossAnim:          BossAnimState;
  bossSkillEffect:   BossSkillEffect;
  currentAllyIdx:    number;
  allyTurnsLeft:     number;
  battlePhase:       BattlePhase;
  linkPath:          [number, number][];
  isLinking:         boolean;
  damageFloats:      DamageFloat[];
  attackEvents:      AttackEvent[];
  combatHits:        CombatHit[];
  blockBreakEvent:   BlockBreakEvent | null;
  allySkillGauges:   number[];
  isPuzzleLocked:    boolean;
  lockedColors:      BlockColor[];
  feverGauge:        number;
  isFever:           boolean;
  feverSecsLeft:     number;
  feverTimerPct:     number;
  comboCount:        number;
  score:             number;
  startLink:         (row: number, col: number) => void;
  extendLink:        (row: number, col: number) => void;
  endLink:           () => void;
  handleGiantTap:    (giantId: string) => void;
  useAllySkill:      (allyIdx: number) => void;
  resetGame:         () => void;
};

// ─── Context ──────────────────────────────────────────────────────────────────

const GameContext = createContext<GameContextType | null>(null);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [grid,            setGrid]            = useState<Cell[][]>(makeGrid());
  const [giants,          setGiants]          = useState<GiantBlock[]>([]);
  const [allies,          setAllies]          = useState<Ally[]>(makeAllies());
  const [boss,            setBoss]            = useState<Boss>(makeBoss());
  const [bossAnim,        setBossAnim]        = useState<BossAnimState>("idle");
  const [bossSkillEffect, setBossSkillEffect] = useState<BossSkillEffect>("none");
  const [currentAllyIdx,  setCurrentAllyIdx]  = useState(0);
  const [battlePhase,     setBattlePhase]     = useState<BattlePhase>("PLAYER_TURN");
  const [linkPath,        setLinkPath]        = useState<[number, number][]>([]);
  const [isLinking,       setIsLinking]       = useState(false);
  const [damageFloats,    setDamageFloats]    = useState<DamageFloat[]>([]);
  const [attackEvents,    setAttackEvents]    = useState<AttackEvent[]>([]);
  const [combatHits,      setCombatHits]      = useState<CombatHit[]>([]);
  const [blockBreakEvent, setBlockBreakEvent] = useState<BlockBreakEvent | null>(null);
  const [allySkillGauges, setAllySkillGauges] = useState<number[]>([0, 0, 0]);
  const [allyTurnsLeft,   setAllyTurnsLeft]   = useState(3);
  const [lockedColors,    setLockedColors]    = useState<BlockColor[]>([]);
  const [lockedTurnsLeft, setLockedTurnsLeft] = useState(0);
  const [feverGauge,      setFeverGauge]      = useState(0);
  const [isFever,         setIsFever]         = useState(false);
  const [feverSecsLeft,   setFeverSecsLeft]   = useState(0);
  const [feverTimerPct,   setFeverTimerPct]   = useState(0);
  const [comboCount,      setComboCount]      = useState(0);
  const [score,           setScore]           = useState(0);

  // Synchronous refs
  const gridRef             = useRef(grid);
  const giantsRef           = useRef<GiantBlock[]>([]);
  const alliesRef           = useRef<Ally[]>(makeAllies());
  const bossRef             = useRef<Boss>(makeBoss());
  const linkPathRef         = useRef<[number, number][]>([]);
  const isLinkingRef        = useRef(false);
  const currentAllyIdxRef   = useRef(0);
  const battlePhaseRef      = useRef<BattlePhase>("PLAYER_TURN");
  const allySkillGaugesRef  = useRef<number[]>([0, 0, 0]);
  const allyTurnsLeftRef    = useRef(3);
  const lockedColorsRef     = useRef<BlockColor[]>([]);
  const lockedTurnsLeftRef  = useRef(0);
  const feverGaugeRef       = useRef(0);
  const isFeverRef          = useRef(false);
  const feverTimerMsRef     = useRef(0);
  const feverIntervalRef    = useRef<ReturnType<typeof setInterval> | null>(null);
  const comboCountRef       = useRef(0);
  const floatCounter        = useRef(0);
  const eventCounter        = useRef(0);
  const combatHitCounter    = useRef(0);

  const syncGrid   = (g: Cell[][])  => { gridRef.current   = g;  setGrid(g);   };
  const syncGiants = (gs: GiantBlock[]) => { giantsRef.current = gs; setGiants(gs); };
  const syncBoss   = (b: Boss)      => { bossRef.current   = b;  setBoss(b);   };
  const syncAllies = (a: Ally[])    => { alliesRef.current = a;  setAllies(a); };
  const syncPhase  = (p: BattlePhase) => { battlePhaseRef.current = p; setBattlePhase(p); };

  const isPuzzleLocked = battlePhase !== "PLAYER_TURN";

  // ─── Helpers ──────────────────────────────────────────────────────────────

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

  const addCombatHit = useCallback((
    element: Element, damage: number,
    targetType: CombatHit["targetType"], allyIdx?: number, strong?: boolean
  ) => {
    const id = `ch${combatHitCounter.current++}`;
    setCombatHits((p) => [...p.slice(-9), { id, element, damage, targetType, allyIdx, strong }]);
  }, []);

  // ─── Fever ────────────────────────────────────────────────────────────────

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
        comboCountRef.current = 0;
        setIsFever(false); setFeverGauge(0);
        setFeverSecsLeft(0); setFeverTimerPct(0); setComboCount(0);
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
    setIsFever(true); setFeverGauge(0);
    setFeverSecsLeft(Math.ceil(FEVER_BASE_MS / 1000));
    setFeverTimerPct(1);
    startFeverTimer();
  }, [startFeverTimer]);

  // ─── Boss HP damage + enrage check ────────────────────────────────────────

  const damageBoss = useCallback((dmg: number, element: Element, srcAllyIdx?: number) => {
    if (dmg <= 0) return;
    const b = bossRef.current;
    addAttackEvent(element, dmg);
    addCombatHit(element, dmg, "boss", srcAllyIdx, dmg > 15000);
    setBossAnim("hit");
    setTimeout(() => setBossAnim("idle"), 450);
    const newHp = Math.max(0, b.hp - dmg);
    const newScore = score + dmg;
    setScore(newScore);

    // Enrage check: HP drops to ≤30%
    const shouldEnrage = !b.isEnraged && newHp <= b.maxHp * 0.3;
    syncBoss({
      ...b,
      hp: newHp,
      isEnraged: shouldEnrage ? true : b.isEnraged,
      maxCount:  shouldEnrage ? 2 : b.maxCount,
      count:     shouldEnrage ? Math.min(b.count, 2) : b.count,
    });
    if (shouldEnrage) {
      setBossSkillEffect("none"); // visual reset
    }
  }, [addAttackEvent, addCombatHit, score]);

  // ─── Heal all allies ──────────────────────────────────────────────────────

  const healAllAllies = useCallback((perAlly: number) => {
    const hit = alliesRef.current.map((al) => ({
      ...al, hp: Math.min(al.maxHp, al.hp + perAlly),
    }));
    syncAllies(hit);
    addFloat(perAlly, "heal");
  }, [addFloat]);

  // ─── Boss skill execution ─────────────────────────────────────────────────

  const executeBossSkill = useCallback(() => {
    const b   = bossRef.current;
    const idx = b.skillIndex;
    const skill = GRAK_SKILLS[idx];

    setBossSkillEffect(skill.animHint as BossSkillEffect);
    setBossAnim("attack");

    if (idx === 0) {
      // 낙석 주의: spawn 3 obstacle2 blocks
      setTimeout(() => {
        const newGrid = spawnObstacle2(gridRef.current, 3);
        syncGrid(newGrid);
        setBossSkillEffect("none");
        setBossAnim("idle");
        // Advance skill index after animation completes
        syncBoss({ ...bossRef.current, count: bossRef.current.maxCount, skillIndex: 1 });
      }, 1200);

    } else if (idx === 1) {
      // 대지의 울림: AoE damage to all allies + fever gauge -15%
      setTimeout(() => {
        const a = alliesRef.current;
        const hit = a.map((al) => {
          const isWater = al.element === "water";
          const dmg = calcBossDamage(b.atk, al.def, isWater);
          return { ...al, hp: Math.max(0, al.hp - dmg) };
        });
        syncAllies(hit);
        a.forEach((al, i) => {
          setTimeout(() => {
            const isWater = al.element === "water";
            addCombatHit("light", calcBossDamage(b.atk, al.def, isWater), "ally", i, true);
          }, i * 150);
        });
        // Reduce fever gauge 15%
        const newFeverGauge = Math.max(0, feverGaugeRef.current - 15);
        feverGaugeRef.current = newFeverGauge;
        setFeverGauge(newFeverGauge);
        setBossSkillEffect("none");
        setBossAnim("idle");
        // Advance skill index after animation completes
        syncBoss({ ...bossRef.current, count: bossRef.current.maxCount, skillIndex: 2 });
      }, 1000);

    } else if (idx === 2) {
      // 이중 패턴: suck all blocks → refill → AoE attack
      setTimeout(() => {
        setBossSkillEffect("dual_pattern");
        setBossAnim("attack");
        // 600ms sucking animation, then clear grid
        setTimeout(() => {
          // Clear entire grid (no ally effects triggered)
          const emptyGrid = Array.from({ length: GRID_ROWS }, () =>
            Array.from({ length: GRID_COLS }, () => null as Cell)
          );
          syncGrid(emptyGrid);
          syncGiants([]);
          // 700ms pause (empty board), then fill with new blocks
          setTimeout(() => {
            const freshGrid = makeGrid();
            syncGrid(freshGrid);
            // 700ms for blocks to fall in, then AoE attack
            setTimeout(() => {
              const a = alliesRef.current;
              const hit = a.map((al) => {
                const isWater = al.element === "water";
                const dmg = calcBossDamage(b.atk, al.def, isWater);
                return { ...al, hp: Math.max(0, al.hp - dmg) };
              });
              syncAllies(hit);
              a.forEach((al, i) => {
                setTimeout(() => {
                  const isWater = al.element === "water";
                  addCombatHit("light", calcBossDamage(b.atk, al.def, isWater), "ally", i, true);
                }, i * 130);
              });
              setBossSkillEffect("none");
              setBossAnim("idle");
              // Advance skill index after animation completes
              syncBoss({ ...bossRef.current, count: bossRef.current.maxCount, skillIndex: 0 });
            }, 700);
          }, 700);
        }, 600);
      }, 500);
    }
  }, [addCombatHit]);

  // Normal boss attack (fires at count hits, between skill uses)
  // Actually per spec, boss ONLY uses skills (not separate normal attacks).
  // Each skill hit does the boss's normal damage to a random ally.
  const bossNormalAttack = useCallback(() => {
    const b = bossRef.current;
    const a = alliesRef.current;
    const alive = a.filter((al) => al.hp > 0);
    if (!alive.length) return;
    const target    = alive[Math.floor(Math.random() * alive.length)];
    const targetIdx = a.findIndex((al) => al.id === target.id);
    const isWater   = target.element === "water";
    const dmg = calcBossDamage(b.atk, target.def, isWater);
    syncAllies(a.map((al, i) =>
      i === targetIdx ? { ...al, hp: Math.max(0, al.hp - dmg) } : al
    ));
    addFloat(dmg, "damage");
    addCombatHit("light", dmg, "ally", targetIdx, false);
    setBossAnim("attack");
    setTimeout(() => setBossAnim("idle"), 450);
  }, [addFloat, addCombatHit]);

  // ─── Phase transitions ────────────────────────────────────────────────────

  const doCleanup = useCallback(() => {
    syncPhase("CLEANUP_PHASE");

    // Expire locked color turns
    if (lockedTurnsLeftRef.current > 0) {
      lockedTurnsLeftRef.current -= 1;
      if (lockedTurnsLeftRef.current === 0) {
        lockedColorsRef.current = [];
        setLockedColors([]);
        setLockedTurnsLeft(0);
      } else {
        setLockedTurnsLeft(lockedTurnsLeftRef.current);
      }
    }

    // Per-ally 3-turn system: decrement turns, advance ally only when exhausted
    const newTurns = allyTurnsLeftRef.current - 1;
    if (newTurns <= 0) {
      // Advance to next ally
      const aliveCount = alliesRef.current.filter((a) => a.hp > 0).length;
      if (aliveCount > 0) {
        let next = (currentAllyIdxRef.current + 1) % alliesRef.current.length;
        let tries = 0;
        while (alliesRef.current[next]?.hp <= 0 && tries < 3) {
          next = (next + 1) % alliesRef.current.length;
          tries++;
        }
        currentAllyIdxRef.current = next;
        setCurrentAllyIdx(next);
      }
      allyTurnsLeftRef.current = 3;
      setAllyTurnsLeft(3);
    } else {
      allyTurnsLeftRef.current = newTurns;
      setAllyTurnsLeft(newTurns);
    }

    // Fill empty cells (gravity)
    const filled = applyGravity(gridRef.current);
    syncGrid(filled);

    setTimeout(() => {
      syncPhase("PLAYER_TURN");
    }, 400);
  }, []);

  const doBossPhase = useCallback(() => {
    syncPhase("BOSS_PHASE");
    const b = bossRef.current;

    // Decrement count
    const newCount = b.count - 1;

    if (newCount <= 0) {
      // Boss acts — dual_pattern takes longer than others
      const isDualPattern = b.skillIndex === 2;
      setBossSkillEffect("none");
      setTimeout(() => {
        executeBossSkill();
        setTimeout(() => {
          doCleanup();
        }, isDualPattern ? 3500 : 2000);
      }, 400);
    } else {
      // Just decrement, no attack
      syncBoss({ ...b, count: newCount });
      setTimeout(() => {
        doCleanup();
      }, 600);
    }
  }, [executeBossSkill, doCleanup]);

  // ─── Stroke result processing ─────────────────────────────────────────────

  const processStroke = useCallback((path: [number, number][]) => {
    if (path.length < 3) {
      syncPhase("PLAYER_TURN");
      return;
    }

    syncPhase("ACTION_PHASE");
    const g  = gridRef.current;
    const gs = giantsRef.current;

    // Classify path blocks (giant_part cells are collected for explosion)
    const normalBlocks:   NormalBlock[]   = [];
    const obs1Blocks:     { pos: [number,number]; block: Obstacle1Block }[] = [];
    const giantIdsInPath: Set<string>     = new Set();

    for (const [r, c] of path) {
      const cell = g[r]?.[c];
      if (!cell) continue;
      if (cell.kind === "normal")    normalBlocks.push(cell as NormalBlock);
      if (cell.kind === "obstacle1") obs1Blocks.push({ pos: [r, c], block: cell as Obstacle1Block });
      if (cell.kind === "giant_part") giantIdsInPath.add((cell as any).giantId);
    }

    // Determine chain color (for element & damage)
    const color = chainColor(path, g);

    // Build new grid: remove normal blocks, decrement obstacle1 hp
    let newGrid = g.map((row) => [...row]);
    let newGiants = [...gs];
    const clearedPositions: [number, number][] = [];

    // Remove normal blocks
    for (const [r, c] of path) {
      const cell = g[r]?.[c];
      if (cell?.kind === "normal") {
        newGrid[r][c] = null;
        clearedPositions.push([r, c]);
      }
    }

    // Process obstacle1
    const removedObs1: NormalBlock[] = [];
    for (const { pos: [r, c], block } of obs1Blocks) {
      const newHp = block.hp - 1;
      if (newHp <= 0) {
        newGrid[r][c] = null;
        clearedPositions.push([r, c]);
        removedObs1.push({ kind: "normal", color: block.color, level: 1 });
      } else {
        newGrid[r][c] = { ...block, hp: newHp as 1|2 };
      }
    }

    // Explode any giant blocks in the path (obstacle2 cleared only by giant explosion)
    let giantExplodeBonus = 1.0;
    for (const giantId of giantIdsInPath) {
      const result = explodeGiant(giantId, newGrid, newGiants);
      newGrid  = result.grid;
      newGiants = result.giants;
      clearedPositions.push(...result.cleared);
      giantExplodeBonus = 1.5;
    }

    // NOTE: obstacle2 is NOT cleared by normal chain (only by giant explosion)
    // clearAdjacentObstacle2 intentionally NOT called here

    // Break animation
    const breakItems = clearedPositions.map(([r, c]) => ({
      row: r, col: c,
      color: (g[r]?.[c]?.kind === "normal" ? (g[r][c] as NormalBlock).color : "red") as BlockColor,
    }));
    if (breakItems.length > 0) {
      setBlockBreakEvent({ id: String(Date.now() + Math.random()), items: breakItems });
    }

    // Count normal (non-giant_part) blocks in path for giant formation
    const normalPathCount = path.filter(([r, c]) => {
      const cell = g[r]?.[c];
      return cell && (cell.kind === "normal" || cell.kind === "obstacle1");
    }).length;

    // Giant block formation: 5~8 → 2x2, 9+ → 3x3
    const lastPos  = path[path.length - 1];
    const lastCell = g[lastPos[0]]?.[lastPos[1]];
    const giantColor: BlockColor = color ?? "red";
    const giantElement: Element  = (COLOR_ELEMENT[giantColor] as Element) ?? "fire";
    const currentAlly = alliesRef.current[currentAllyIdxRef.current];

    if (normalPathCount >= 5 && (lastCell?.kind === "normal") && color && giantIdsInPath.size === 0) {
      const size: 2|3 = normalPathCount >= 9 ? 3 : 2;
      const pos = findGiantPosition(lastPos[0], lastPos[1], size, newGrid, newGiants);
      if (pos) {
        const result = createGiantBlock(
          pos.row, pos.col, size, giantColor, giantElement, newGrid, newGiants,
          currentAlly?.id ?? "fire"
        );
        newGrid   = result.grid;
        newGiants = result.giants;
      }
    }

    syncGrid(newGrid);
    syncGiants(newGiants);

    // ─── Combat effects ────────────────────────────────────────────────────

    const allNormalRemoved = [...normalBlocks, ...removedObs1];
    const colorEl = color ? COLOR_ELEMENT[color] : null;

    // Pink: heal
    const pinkCount = allNormalRemoved.filter((b) => b.color === "pink").length;
    if (pinkCount > 0) {
      healAllAllies(pinkCount * 1200);
    }

    // Element attack (from normal/obstacle1 blocks OR giant explosion in chain)
    if (colorEl && colorEl !== "heal") {
      const element = colorEl as Element;
      const attackerIdx = alliesRef.current.findIndex((al) => al.element === element && al.hp > 0);
      if (attackerIdx >= 0) {
        const attacker  = alliesRef.current[attackerIdx];
        const b         = bossRef.current;
        const attackingBlocks = allNormalRemoved.filter((bl) => bl.color === color);

        // Fire normal attack from cleared blocks (including when giant forms)
        if (attackingBlocks.length > 0) {
          const dmg = calcAllyDamage(attackingBlocks, path.length, element, b.element, b.def, giantExplodeBonus);
          if (dmg > 0) {
            setTimeout(() => {
              damageBoss(dmg, element, attackerIdx);
            }, 300);
          }
        }

        // Fire attack from giant explosions in chain
        if (giantIdsInPath.size > 0) {
          for (const giantId of giantIdsInPath) {
            const explodedGiant = gs.find((g) => g.id === giantId);
            if (explodedGiant) {
              const gAlly = alliesRef.current.find((al) => al.id === explodedGiant.allyId);
              if (gAlly && gAlly.hp > 0) {
                const gAllyIdx = alliesRef.current.findIndex((al) => al.id === gAlly.id);
                let dmg = 0;
                if (gAlly.element === "fire") {
                  dmg = Math.max(1, Math.floor(gAlly.atk * 25 * elementMult("fire", b.element)) - b.def);
                } else if (gAlly.element === "water") {
                  healAllAllies(Math.floor(gAlly.maxHp * 0.35));
                } else if (gAlly.element === "wind") {
                  dmg = Math.max(1, Math.floor(gAlly.atk * 20 * elementMult("wind", b.element)) - b.def);
                  const newCount = Math.max(1, bossRef.current.count - 1);
                  syncBoss({ ...bossRef.current, count: newCount });
                }
                if (dmg > 0) {
                  setTimeout(() => {
                    damageBoss(dmg, gAlly.element, gAllyIdx);
                    addFloat(dmg, "blast");
                  }, 400);
                }
              }
            }
          }
        }

        // Fill skill gauge for active-skill ally
        if (attacker.skillType === "active") {
          const gaugeGain = attackingBlocks.length * 15;
          const newGauges = allySkillGaugesRef.current.map((g2, i) =>
            i === attackerIdx ? Math.min(100, g2 + gaugeGain) : g2
          );
          allySkillGaugesRef.current = newGauges;
          setAllySkillGauges([...newGauges]);
        }
      } else {
        // No ally matching this color: current active ally fires at 50% damage (subdued)
        const curIdx  = currentAllyIdxRef.current;
        const curAlly = alliesRef.current[curIdx];
        if (curAlly && curAlly.hp > 0 && normalPathCount < 5) {
          const b2 = bossRef.current;
          const halfBlocks = allNormalRemoved.filter((bl) => bl.color === color);
          if (halfBlocks.length > 0) {
            const fullDmg = calcAllyDamage(halfBlocks, path.length, curAlly.element, b2.element, b2.def, 1.0);
            const halfDmg = Math.max(1, Math.floor(fullDmg * 0.5));
            setTimeout(() => {
              damageBoss(halfDmg, curAlly.element, curIdx);
            }, 450);
          }
        }
      }
    }

    // Fever gauge
    if (!isFeverRef.current) {
      const feverGain = Math.min(5, path.length);
      const newFever  = Math.min(FEVER_MAX, feverGaugeRef.current + feverGain);
      feverGaugeRef.current = newFever;
      setFeverGauge(newFever);
      if (newFever >= FEVER_MAX) {
        activateFever();
      }
    } else {
      // In fever: combo count
      comboCountRef.current += 1;
      setComboCount(comboCountRef.current);
    }

    // After action, proceed to boss phase
    setTimeout(() => {
      doBossPhase();
    }, 700);
  }, [damageBoss, healAllAllies, activateFever, doBossPhase]);

  // ─── Link mechanics ───────────────────────────────────────────────────────

  const startLink = useCallback((row: number, col: number) => {
    if (battlePhaseRef.current !== "PLAYER_TURN") return;
    const cell = gridRef.current[row]?.[col];
    if (!cell) return;
    // Allow normal, obstacle1, and giant_part as chain start
    if (cell.kind === "obstacle2") return;
    // Check locked color (only for non-giant cells)
    if (cell.kind !== "giant_part") {
      const cellColor = cell.kind === "normal" ? cell.color : (cell as Obstacle1Block).color;
      if (lockedColorsRef.current.includes(cellColor)) return;
    }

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

    const cell = gridRef.current[row]?.[col];
    if (!cell) return;
    if (cell.kind === "obstacle2") return;
    if (!isAdjacent(last, [row, col])) return;

    // giant_part is color-neutral: always allowed, skips color check
    if (cell.kind === "giant_part") {
      const newPath: [number, number][] = [...cur, [row, col]];
      linkPathRef.current = newPath;
      setLinkPath(newPath);
      playLinkSound();
      return;
    }

    const cellColor = cell.kind === "normal" ? cell.color : (cell as Obstacle1Block).color;

    // Check locked
    if (lockedColorsRef.current.includes(cellColor)) return;

    // If the last cell in the chain is giant_part, any color is allowed (exit giant freely)
    const lastPathCell = gridRef.current[last[0]]?.[last[1]];
    if (lastPathCell?.kind === "giant_part") {
      const newPath: [number, number][] = [...cur, [row, col]];
      linkPathRef.current = newPath;
      setLinkPath(newPath);
      playLinkSound();
      return;
    }

    // Same color rule (fever = free connect, giant_part already handled above)
    if (!isFeverRef.current) {
      const ct = chainColor(cur, gridRef.current);
      if (ct !== null && cellColor !== ct) return;
    }

    const newPath: [number, number][] = [...cur, [row, col]];
    linkPathRef.current = newPath;
    setLinkPath(newPath);
    playLinkSound();
  }, []);

  const endLink = useCallback(() => {
    if (!isLinkingRef.current) return;
    isLinkingRef.current = false;
    setIsLinking(false);
    const path = linkPathRef.current;
    linkPathRef.current = [];
    setLinkPath([]);
    processStroke(path);
  }, [processStroke]);

  // ─── Giant tap ────────────────────────────────────────────────────────────

  const handleGiantTap = useCallback((giantId: string) => {
    if (battlePhaseRef.current !== "PLAYER_TURN") return;
    const giant = giantsRef.current.find((g) => g.id === giantId);
    if (!giant) return;

    syncPhase("ACTION_PHASE");

    const { grid: newGrid, giants: newGiants, cleared } = explodeGiant(giantId, gridRef.current, giantsRef.current);
    syncGrid(newGrid);
    syncGiants(newGiants);

    setBlockBreakEvent({ id: String(Date.now()), items: cleared.map(([r, c]) => ({ row: r, col: c, color: giant.color })) });

    // Giant skill: depends on current ally
    const curAlly = alliesRef.current[currentAllyIdxRef.current];
    const b = bossRef.current;

    setTimeout(() => {
      if (curAlly && curAlly.hp > 0) {
        if (curAlly.element === "fire") {
          // 화염 폭발: ATK × 25
          const dmg = Math.max(1, Math.floor(curAlly.atk * 25 * elementMult("fire", b.element)) - b.def);
          damageBoss(dmg, "fire", currentAllyIdxRef.current);
          addFloat(dmg, "blast");
        } else if (curAlly.element === "water") {
          // 파도 치유: heal 35% maxHP each
          healAllAllies(Math.floor(curAlly.maxHp * 0.35));
        } else if (curAlly.element === "wind") {
          // 폭풍 강타: wind damage + count -1
          const dmg = Math.max(1, Math.floor(curAlly.atk * 20 * elementMult("wind", b.element)) - b.def);
          damageBoss(dmg, "wind", currentAllyIdxRef.current);
          const newCount = Math.max(1, bossRef.current.count - 1);
          syncBoss({ ...bossRef.current, count: newCount });
        }
      }
      setTimeout(() => doBossPhase(), 600);
    }, 400);
  }, [damageBoss, healAllAllies, addFloat, doBossPhase]);

  // ─── Ally active skill ────────────────────────────────────────────────────

  const useAllySkill = useCallback((allyIdx: number) => {
    if (battlePhaseRef.current !== "PLAYER_TURN") return;
    const ally = alliesRef.current[allyIdx];
    if (!ally || ally.skillType !== "active") return;
    const gauge = allySkillGaugesRef.current[allyIdx];
    if (gauge < 100) return;

    syncPhase("ACTION_PHASE");
    const b = bossRef.current;

    if (ally.element === "fire") {
      const dmg = Math.max(1, Math.floor(ally.atk * 12 * elementMult("fire", b.element)) - b.def);
      setTimeout(() => { damageBoss(dmg, "fire", allyIdx); }, 200);
    } else if (ally.element === "wind") {
      const dmg = Math.max(1, Math.floor(ally.atk * 10 * elementMult("wind", b.element)) - b.def);
      setTimeout(() => { damageBoss(dmg, "wind", allyIdx); }, 200);
    }

    const newGauges = allySkillGaugesRef.current.map((g, i) => i === allyIdx ? 0 : g);
    allySkillGaugesRef.current = newGauges;
    setAllySkillGauges([...newGauges]);

    setTimeout(() => doBossPhase(), 800);
  }, [damageBoss, doBossPhase]);

  // ─── Reset ────────────────────────────────────────────────────────────────

  const resetGame = useCallback(() => {
    stopFeverTimer();
    const g = makeGrid();
    const a = makeAllies();
    const b = makeBoss();
    gridRef.current   = g; setGrid(g);
    giantsRef.current = []; setGiants([]);
    alliesRef.current = a; setAllies(a);
    bossRef.current   = b; setBoss(b);
    currentAllyIdxRef.current  = 0; setCurrentAllyIdx(0);
    allySkillGaugesRef.current = [0, 0, 0]; setAllySkillGauges([0, 0, 0]);
    allyTurnsLeftRef.current  = 3; setAllyTurnsLeft(3);
    lockedColorsRef.current   = []; setLockedColors([]);
    lockedTurnsLeftRef.current = 0; setLockedTurnsLeft(0);
    feverGaugeRef.current = 0; setFeverGauge(0);
    isFeverRef.current    = false; setIsFever(false);
    comboCountRef.current = 0; setComboCount(0);
    setScore(0);
    battlePhaseRef.current = "PLAYER_TURN"; setBattlePhase("PLAYER_TURN");
    setBossAnim("idle");
    setBossSkillEffect("none");
    linkPathRef.current = []; setLinkPath([]);
    isLinkingRef.current = false; setIsLinking(false);
  }, [stopFeverTimer]);

  // ─── Context value ────────────────────────────────────────────────────────

  return (
    <GameContext.Provider value={{
      grid, giants, allies, boss, bossAnim, bossSkillEffect,
      currentAllyIdx, allyTurnsLeft, battlePhase, linkPath, isLinking,
      damageFloats, attackEvents, combatHits, blockBreakEvent,
      allySkillGauges, isPuzzleLocked, lockedColors,
      feverGauge, isFever, feverSecsLeft, feverTimerPct,
      comboCount, score,
      startLink, extendLink, endLink, handleGiantTap,
      useAllySkill, resetGame,
    }}>
      {children}
    </GameContext.Provider>
  );
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame must be used inside GameProvider");
  return ctx;
}

// No-op for link sound (avoids import issues)
function playLinkSound() {}
