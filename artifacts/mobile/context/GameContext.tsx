import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  getGradeWeight,
  SUMMON_COST_SINGLE,
  UNIT_POOL,
  type UnitData,
  type UnitGrade,
} from "@/data/units";
import {
  CSV_ENEMIES,
  CSV_UNITS,
  formatSkillDescription,
  getSkillById,
  getUnitSkillsByLink,
} from "@/data/battleCsvData";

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
  normalSkillTrigger: "Active" | "Passive";
  normalSkillName:    string;
  normalSkillDesc:    string;
  skillIcon:    string;
  bigSkillName: string;
  bigSkillDesc: string;
};

export type Boss = {
  enemyId:      number;
  name:         string;
  hp:           number;
  maxHp:        number;
  atk:          number;
  def:          number;
  element:      Element;
  skillIds:     [number, number, number];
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
  id:        string;
  element:   Element;
  damage:    number;
  isMatched?: boolean;  // true = elemental match, false = mismatch, undefined = special/fever
};

export type DamageFloat = {
  id:    string;
  value: number;
  type:  "damage" | "heal" | "blast" | "weak" | "strong" | "crit" | "weak_crit" | "strong_crit";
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
  weak?:      boolean;
  heal?:      boolean;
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
export const FEVER_MAX     = 1000;
export const FEVER_BASE_MS = 8000;
export const SKILL_GAUGE_MAX = 40;
const ALLY_DAMAGE_SCALE = 20;
const BOSS_DAMAGE_SCALE = 1;
const BATTLE_SPEED_MULTIPLIER = 1;

function fastMs(ms: number): number {
  return Math.max(1, Math.floor(ms / BATTLE_SPEED_MULTIPLIER));
}

// ─── Fever patterns (20 one-stroke-friendly layouts, 5 rows × 6 cols = 30) ───
// Each array: row0_col0..5, row1_col0..5, ..., row4_col0..5
type FP = BlockColor[];
const R="red" as BlockColor, B="blue" as BlockColor, G="green" as BlockColor,
      Y="yellow" as BlockColor, P="pink" as BlockColor;
export const FEVER_PATTERNS: BlockColor[][] = [
  // 0 – all red
  [R,R,R,R,R,R, R,R,R,R,R,R, R,R,R,R,R,R, R,R,R,R,R,R, R,R,R,R,R,R],
  // 1 – all blue
  [B,B,B,B,B,B, B,B,B,B,B,B, B,B,B,B,B,B, B,B,B,B,B,B, B,B,B,B,B,B],
  // 2 – all green
  [G,G,G,G,G,G, G,G,G,G,G,G, G,G,G,G,G,G, G,G,G,G,G,G, G,G,G,G,G,G],
  // 3 – all yellow
  [Y,Y,Y,Y,Y,Y, Y,Y,Y,Y,Y,Y, Y,Y,Y,Y,Y,Y, Y,Y,Y,Y,Y,Y, Y,Y,Y,Y,Y,Y],
  // 4 – all pink
  [P,P,P,P,P,P, P,P,P,P,P,P, P,P,P,P,P,P, P,P,P,P,P,P, P,P,P,P,P,P],
  // 5 – rainbow rows (one full row each color)
  [R,R,R,R,R,R, B,B,B,B,B,B, G,G,G,G,G,G, Y,Y,Y,Y,Y,Y, P,P,P,P,P,P],
  // 6 – top-half pink / bottom-half yellow
  [P,P,P,P,P,P, P,P,P,P,P,P, P,P,P,P,P,P, Y,Y,Y,Y,Y,Y, Y,Y,Y,Y,Y,Y],
  // 7 – left half red / right half blue (vertical split)
  [R,R,R,B,B,B, R,R,R,B,B,B, R,R,R,B,B,B, R,R,R,B,B,B, R,R,R,B,B,B],
  // 8 – left pink / right green
  [P,P,P,G,G,G, P,P,P,G,G,G, P,P,P,G,G,G, P,P,P,G,G,G, P,P,P,G,G,G],
  // 9 – 4 quadrants red/blue/green/yellow
  [R,R,R,B,B,B, R,R,R,B,B,B, R,R,R,B,B,B, G,G,G,Y,Y,Y, G,G,G,Y,Y,Y],
  // 10 – blue border + red inside
  [B,B,B,B,B,B, B,R,R,R,R,B, B,R,R,R,R,B, B,R,R,R,R,B, B,B,B,B,B,B],
  // 11 – red / yellow / red horizontal sandwich
  [R,R,R,R,R,R, R,R,R,R,R,R, Y,Y,Y,Y,Y,Y, B,B,B,B,B,B, B,B,B,B,B,B],
  // 12 – diagonal split (red top-left / blue bottom-right)
  [R,R,R,R,R,B, R,R,R,R,B,B, R,R,R,B,B,B, R,R,B,B,B,B, R,B,B,B,B,B],
  // 13 – cross (green cross on yellow)
  [Y,Y,G,Y,Y,Y, Y,Y,G,Y,Y,Y, G,G,G,G,G,G, Y,Y,G,Y,Y,Y, Y,Y,G,Y,Y,Y],
  // 14 – checkerboard 2×2 pink/yellow
  [P,P,Y,Y,P,P, P,P,Y,Y,P,P, Y,Y,P,P,Y,Y, Y,Y,P,P,Y,Y, P,P,Y,Y,P,P],
  // 15 – alternating red/blue columns (2 cols each)
  [R,R,B,B,R,R, R,R,B,B,R,R, R,R,B,B,R,R, R,R,B,B,R,R, R,R,B,B,R,R],
  // 16 – zigzag red-blue rows
  [R,R,R,R,R,R, B,B,B,B,B,B, R,R,R,R,R,R, B,B,B,B,B,B, R,R,R,R,R,R],
  // 17 – pink snake: cols 0-2 top rows, cols 3-5 bottom rows
  [P,P,P,G,G,G, P,P,P,G,G,G, P,P,G,G,G,G, P,P,P,G,G,G, P,P,P,G,G,G],
  // 18 – three vertical stripes red/green/blue
  [R,R,G,G,B,B, R,R,G,G,B,B, R,R,G,G,B,B, R,R,G,G,B,B, R,R,G,G,B,B],
  // 19 – top row mixed, big yellow center, bottom row mixed
  [R,B,G,P,R,B, Y,Y,Y,Y,Y,Y, Y,Y,Y,Y,Y,Y, Y,Y,Y,Y,Y,Y, B,G,P,R,B,G],
] as BlockColor[][];

// Color → Element
export const COLOR_ELEMENT: Record<BlockColor, Element | "heal"> = {
  red:    "fire",
  blue:   "water",
  green:  "wind",
  yellow: "light",
  pink:   "heal",
};

// Element → Color (fixed rule: fire=red, water=blue, wind=green, light=yellow)
export const ELEMENT_COLOR: Record<Element, BlockColor> = {
  fire:  "red",
  water: "blue",
  wind:  "green",
  light: "yellow",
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

export const GRAK_SKILLS: BossSkill[] = [9001, 9002, 9003].map((id) => {
  const s = getSkillById(id)!;
  const animHint = id === 9001 ? "rock_fall" : id === 9002 ? "earth_roar" : "dual_pattern";
  return { name: s.name, desc: formatSkillDescription(s), animHint };
});

// ─── Ally definitions ─────────────────────────────────────────────────────────

const elementTheme: Record<Element, { label: string; emoji: string; borderColor: string; bgTop: string; bgBot: string; textColor: string }> = {
  fire: { label: "불", emoji: "🔥", borderColor: "#F97316", bgTop: "#FFF7ED", bgBot: "#FED7AA", textColor: "#C2410C" },
  water: { label: "물", emoji: "💧", borderColor: "#3B82F6", bgTop: "#EFF6FF", bgBot: "#BFDBFE", textColor: "#1D4ED8" },
  wind: { label: "풍", emoji: "🌀", borderColor: "#10B981", bgTop: "#ECFDF5", bgBot: "#A7F3D0", textColor: "#065F46" },
  light: { label: "빛", emoji: "⚡", borderColor: "#F59E0B", bgTop: "#FFFBEB", bgBot: "#FDE68A", textColor: "#92400E" },
};

export const ALLY_DEFS = CSV_UNITS.slice(0, 3).map((u, idx) => {
  const t = elementTheme[u.element];
  const linked = getUnitSkillsByLink(u.unitId);
  const slot2 = linked.slot2 ?? getSkillById(5001 + (idx % 3)) ?? getSkillById(5001)!;
  const bigSkill = linked.bigBlock ?? getSkillById(5004 + (idx % 3)) ?? getSkillById(5004)!;
  return {
    id: String(u.unitId),
    element: u.element as Element,
    name: u.name,
    emoji: t.emoji,
    label: t.label,
    borderColor: t.borderColor,
    bgTop: t.bgTop,
    bgBot: t.bgBot,
    textColor: t.textColor,
    atk: u.atk,
    def: u.def,
    maxHp: u.maxHp,
    normalSkillTrigger: slot2.trigger === "Active" ? "Active" : "Passive",
    normalSkillName: slot2.name,
    skillIcon: t.emoji,
    normalSkillDesc: formatSkillDescription(slot2),
    bigSkillName: bigSkill.name,
    bigSkillDesc: formatSkillDescription(bigSkill),
  };
});

const DEFAULT_BATTLE_DECK = CSV_UNITS.slice(0, 3).map((u) => String(u.unitId));

function buildAllyFromCsvUnit(u: (typeof CSV_UNITS)[number], idx = 0): Ally {
  const t = elementTheme[u.element];
  const linked = getUnitSkillsByLink(u.unitId);
  const slot2 = linked.slot2 ?? getSkillById(5001 + (idx % 3)) ?? getSkillById(5001)!;
  const bigSkill = linked.bigBlock ?? getSkillById(5004 + (idx % 3)) ?? getSkillById(5004)!;
  return {
    id: String(u.unitId),
    element: u.element as Element,
    name: u.name,
    emoji: t.emoji,
    label: t.label,
    borderColor: t.borderColor,
    bgTop: t.bgTop,
    bgBot: t.bgBot,
    textColor: t.textColor,
    atk: u.atk,
    def: u.def,
    hp: u.maxHp,
    maxHp: u.maxHp,
    normalSkillTrigger: slot2.trigger === "Active" ? "Active" : "Passive",
    normalSkillName: slot2.name,
    normalSkillDesc: formatSkillDescription(slot2),
    skillIcon: t.emoji,
    bigSkillName: bigSkill.name,
    bigSkillDesc: formatSkillDescription(bigSkill),
  };
}

function makeAllies(deckUnitIds: string[] = DEFAULT_BATTLE_DECK): Ally[] {
  const picked = deckUnitIds
    .map((id) => CSV_UNITS.find((u) => String(u.unitId) === id))
    .filter(Boolean) as (typeof CSV_UNITS)[number][];
  const ready = (picked.length ? picked : CSV_UNITS.slice(0, 3)).slice(0, 3);
  while (ready.length < 3) ready.push(CSV_UNITS[ready.length] ?? CSV_UNITS[0]);
  return ready.map((u, i) => buildAllyFromCsvUnit(u, i));
}

function makeBoss(): Boss {
  const e = CSV_ENEMIES[Math.floor(Math.random() * CSV_ENEMIES.length)];
  return {
    enemyId: e.enemyId,
    name: e.name,
    hp: e.maxHp, maxHp: e.maxHp,
    atk: e.atk, def: e.def,
    element: "light" as Element,
    skillIds: e.skillIds,
    count: e.actionCountMax, maxCount: e.actionCountMax,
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

function hasAnyChainPath(grid: Cell[][], lockedColors: BlockColor[] = []): boolean {
  const seen = Array.from({ length: GRID_ROWS }, () => Array.from({ length: GRID_COLS }, () => false));
  const lockedSet = new Set(lockedColors);
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      if (seen[r][c]) continue;
      const cell = grid[r][c];
      if (!cell || (cell.kind !== "normal" && cell.kind !== "obstacle1")) continue;
      const color = cell.kind === "normal" ? cell.color : cell.color;
      if (lockedSet.has(color)) continue;
      let count = 0;
      const q: Array<[number, number]> = [[r, c]];
      seen[r][c] = true;
      while (q.length) {
        const [cr, cc] = q.pop()!;
        count++;
        const dirs: Array<[number, number]> = [[1,0],[-1,0],[0,1],[0,-1]];
        for (const [dr, dc] of dirs) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (nr < 0 || nr >= GRID_ROWS || nc < 0 || nc >= GRID_COLS) continue;
          if (seen[nr][nc]) continue;
          const ncell = grid[nr][nc];
          if (!ncell || (ncell.kind !== "normal" && ncell.kind !== "obstacle1")) continue;
          const nColor = ncell.kind === "normal" ? ncell.color : ncell.color;
          if (nColor !== color || lockedSet.has(nColor)) continue;
          seen[nr][nc] = true;
          q.push([nr, nc]);
        }
      }
      if (count >= 3) return true;
    }
  }
  return false;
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

// Fire giant passive: ensure up to `count` cells become red, even when board has empties.
// Priority: non-red normal cells -> empty cells -> any normal cells.
function injectFireBlocks(grid: Cell[][], count = 3): Cell[][] {
  const g = grid.map((r) => [...r]);
  const nonRedNormals: [number, number][] = [];
  const empties: [number, number][] = [];
  const anyNormals: [number, number][] = [];

  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const cell = g[r][c];
      if (cell?.kind === "normal") {
        anyNormals.push([r, c]);
        if ((cell as NormalBlock).color !== "red") nonRedNormals.push([r, c]);
      } else if (cell === null) {
        empties.push([r, c]);
      }
    }
  }

  const pickFrom = (arr: [number, number][], n: number): [number, number][] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, n);
  };

  const selected = [
    ...pickFrom(nonRedNormals, count),
  ];
  if (selected.length < count) {
    selected.push(...pickFrom(empties, count - selected.length));
  }
  if (selected.length < count) {
    selected.push(...pickFrom(anyNormals, count - selected.length));
  }

  for (const [r, c] of selected.slice(0, count)) {
    g[r][c] = { kind: "normal", color: "red", level: 1 };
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

  const radius = 1; // 3x3 giant explosion radius reduced from 2 to 1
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

// Ally attack: block-numbered diminishing returns formula (1/3 of old damage scale)
// Damage = Σ(i=1..N) { levelAvg × 636 × typeM × bonus / sqrt(i) }
// Each block numbered from 1: block 1 full value, block 2 ~ 70%, block 3 ~ 58%, etc.
function calcDefenseAdjustedDamage(atk: number, multiplier: number, targetDef: number): number {
  return atk * multiplier * (1000 / (1000 + Math.max(0, targetDef)));
}

function calcAllyDamage(
  normalBlocksRemoved: NormalBlock[],
  _pathLength: number,
  attackerAtk: number,
  attackerElement: Element,
  bossElement: Element,
  bossDef: number,
  panelExplosionBonus = 1.0,
): number {
  const count = normalBlocksRemoved.length;
  if (count === 0) return 0;
  const typeM = elementMult(attackerElement, bossElement);
  const levelAvg = normalBlocksRemoved.reduce((s, b) => s + b.level, 0) / count;
  const base = calcDefenseAdjustedDamage(attackerAtk * levelAvg, panelExplosionBonus * typeM, bossDef);
  const logBonus = count <= 3 ? 1 : 1 + Math.log(count - 2);
  return Math.max(1, Math.floor(base * logBonus * ALLY_DAMAGE_SCALE));
}

// Fever burst damage: same diminishing formula applied to total fever blocks
function calcFeverBurstDamage(
  blockCount: number,
  attackerElement: Element,
  bossElement: Element,
  bossDef: number,
): number {
  if (blockCount <= 0) return 0;
  const typeM = elementMult(attackerElement, bossElement);
  const basePerBlock = 636 * typeM;   // level-1 equivalent
  let total = 0;
  for (let i = 1; i <= blockCount; i++) {
    total += basePerBlock / Math.sqrt(i);
  }
  return Math.max(1, Math.floor(total * ALLY_DAMAGE_SCALE) - Math.floor(bossDef * 0.05));
}

// Boss attack on ally
function calcBossDamage(bossAtk: number, allyDef: number, allyIsPassiveWater: boolean, bossSkillMultiplier = 1): number {
  const reduction = allyIsPassiveWater ? 0.85 : 1.0; // 미유 패시브 15% 감소
  const raw = calcDefenseAdjustedDamage(bossAtk, bossSkillMultiplier, allyDef) * BOSS_DAMAGE_SCALE;
  return Math.max(1, Math.floor(raw * reduction));
}

function pickSummonGrade(): UnitGrade {
  const roll = Math.random() * 100;
  if (roll < getGradeWeight("SSR")) return "SSR";
  if (roll < getGradeWeight("SSR") + getGradeWeight("SR")) return "SR";
  return "R";
}

function pickRandomUnitByGrade(grade: UnitGrade): UnitData {
  const pool = UNIT_POOL.filter((u) => u.grade === grade);
  return pool[Math.floor(Math.random() * pool.length)];
}

// ─── Context type ─────────────────────────────────────────────────────────────

export type GameContextType = {
  grid:              Cell[][];
  giants:            GiantBlock[];
  allies:            Ally[];
  boss:              Boss;
  bossAnim:          BossAnimState;
  bossSkillEffect:   BossSkillEffect;
  bossSkills:        BossSkill[];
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
  allyAtkBuffActive: boolean;
  battleLog:         string[];
  allySkillTexts:    Array<string | null>;
  bossCountFull:     boolean;
  rockDropCells:     [number, number][];
  crystals:          number;
  ownedUnits:        UnitData[];
  battleDeckUnitIds: string[];
  startLink:         (row: number, col: number) => void;
  extendLink:        (row: number, col: number) => void;
  endLink:           () => void;
  handleGiantTap:    (giantId: string) => void;
  useAllySkill:      (allyIdx: number) => void;
  addCrystals:       (amount: number) => void;
  summonUnits:       (count: 1 | 10) => UnitData[] | null;
  setBattleDeck:     (unitIds: string[]) => void;
  rerollBoard:       () => void;
  addBattleLog:      (entry: string) => void;
  resetGame:         () => void;
};

// ─── Context ──────────────────────────────────────────────────────────────────

const GameContext = createContext<GameContextType | null>(null);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [battleDeckUnitIds, setBattleDeckUnitIds] = useState<string[]>(DEFAULT_BATTLE_DECK);
  const [grid,            setGrid]            = useState<Cell[][]>(makeGrid());
  const [giants,          setGiants]          = useState<GiantBlock[]>([]);
  const [allies,          setAllies]          = useState<Ally[]>(makeAllies(DEFAULT_BATTLE_DECK));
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
  const [allyTurnsLeft,   setAllyTurnsLeft]   = useState(1);
  const [lockedColors,    setLockedColors]    = useState<BlockColor[]>([]);
  const [lockedTurnsLeft, setLockedTurnsLeft] = useState(0);
  const [feverGauge,      setFeverGauge]      = useState(0);
  const [isFever,         setIsFever]         = useState(false);
  const [feverSecsLeft,   setFeverSecsLeft]   = useState(0);
  const [feverTimerPct,   setFeverTimerPct]   = useState(0);
  const [comboCount,      setComboCount]      = useState(0);
  const [score,           setScore]           = useState(0);
  const [allyAtkBuffActive, setAllyAtkBuffActive] = useState(false);
  const [battleLog,       setBattleLog]       = useState<string[]>([]);
  const [allySkillTexts,  setAllySkillTexts]  = useState<Array<string | null>>([null, null, null]);
  const [bossCountFull,   setBossCountFull]   = useState(false);
  const bossSkills: BossSkill[] = boss.skillIds.map((id) => {
    const s = getSkillById(id);
    return {
      name: s?.name ?? `Skill ${id}`,
      desc: s ? formatSkillDescription(s) : "Unknown skill",
      animHint: id === 9001 ? "rock_fall" : id === 9002 ? "earth_roar" : "dual_pattern",
    };
  }) as BossSkill[];

  const [rockDropCells,   setRockDropCells]   = useState<[number,number][]>([]);
  const [crystals,        setCrystals]        = useState(3200);
  const [ownedUnits,      setOwnedUnits]      = useState<UnitData[]>(UNIT_POOL.slice(0, 4));

  // Synchronous refs
  const gridRef             = useRef(grid);
  const giantsRef           = useRef<GiantBlock[]>([]);
  const alliesRef           = useRef<Ally[]>(makeAllies(DEFAULT_BATTLE_DECK));
  const bossRef             = useRef<Boss>(makeBoss());
  const linkPathRef         = useRef<[number, number][]>([]);
  const isLinkingRef        = useRef(false);
  const currentAllyIdxRef   = useRef(0);
  const battlePhaseRef      = useRef<BattlePhase>("PLAYER_TURN");
  const allySkillGaugesRef  = useRef<number[]>([0, 0, 0]);
  const allyTurnsLeftRef    = useRef(1);
  const lockedColorsRef     = useRef<BlockColor[]>([]);
  const lockedTurnsLeftRef  = useRef(0);
  const feverGaugeRef         = useRef(0);
  const isFeverRef            = useRef(false);
  const feverTimerMsRef       = useRef(0);
  const feverIntervalRef      = useRef<ReturnType<typeof setInterval> | null>(null);
  const feverPatternQueueRef  = useRef<number[]>([]);
  const feverBlocksRef        = useRef(0);                          // blocks cleared during fever
  const feverColorBlocksRef   = useRef<Record<BlockColor,number>>({ red:0, blue:0, green:0, yellow:0, pink:0 });
  const feverEndDmgRef        = useRef<() => void>(() => {});       // callback: deal fever damage
  const comboCountRef       = useRef(0);
  const floatCounter        = useRef(0);
  const eventCounter        = useRef(0);
  const combatHitCounter    = useRef(0);
  const pendingFeverRef     = useRef(false);
  const skipGridRefillOnceRef = useRef(false);
  const allyAtkBuffRef      = useRef(1.0);       // current buff multiplier (1.0 = none)
  const allyAtkBuffTurnsRef = useRef(0);          // turns remaining
  const battleLogRef        = useRef<string[]>([]);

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
    setTimeout(() => setDamageFloats((p) => p.filter((x) => x.id !== id)), fastMs(1400));
  }, []);

  const addAttackEvent = useCallback((element: Element, damage: number, isMatched?: boolean) => {
    const id = `atk${eventCounter.current++}`;
    setAttackEvents((p) => [...p, { id, element, damage, isMatched }]);
    setTimeout(() => setAttackEvents((p) => p.filter((x) => x.id !== id)), fastMs(1800));
  }, []);

  const addCombatHit = useCallback((
    element: Element, damage: number,
    targetType: CombatHit["targetType"], allyIdx?: number, strong?: boolean, weak?: boolean, heal?: boolean
  ) => {
    const id = `ch${combatHitCounter.current++}`;
    setCombatHits((p) => [...p.slice(-12), { id, element, damage, targetType, allyIdx, strong, weak, heal }]);
    setTimeout(() => {
      setCombatHits((p) => p.filter((x) => x.id !== id));
    }, fastMs(900));
  }, []);

  const addBattleLog = useCallback((entry: string) => {
    const now = new Date();
    const ts = `${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}:${String(now.getSeconds()).padStart(2,"0")}`;
    const line = `[${ts}] ${entry}`;
    battleLogRef.current = [...battleLogRef.current.slice(-99), line];
    setBattleLog([...battleLogRef.current]);
  }, []);

  const showAllySkillText = useCallback((allyIdx: number, text: string) => {
    if (allyIdx < 0) return;
    setAllySkillTexts((prev) => {
      const next = [...prev];
      next[allyIdx] = text;
      return next;
    });
    setTimeout(() => {
      setAllySkillTexts((prev) => {
        const next = [...prev];
        if (next[allyIdx] === text) next[allyIdx] = null;
        return next;
      });
    }, fastMs(1200));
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
        clearInterval(feverIntervalRef.current!);
        feverIntervalRef.current = null;
        isFeverRef.current    = false;
        feverGaugeRef.current = 0;
        comboCountRef.current = 0;
        setIsFever(false); setFeverGauge(0);
        setFeverSecsLeft(0); setFeverTimerPct(0); setComboCount(0);
        // Deal accumulated fever damage at the end
        feverEndDmgRef.current();
      } else {
        setFeverSecsLeft(Math.ceil(feverTimerMsRef.current / 1000));
        setFeverTimerPct(Math.min(1, feverTimerMsRef.current / FEVER_BASE_MS));
      }
    }, 100);
  }, [stopFeverTimer]);

  const nextFeverPattern = useCallback((): Cell[][] => {
    if (feverPatternQueueRef.current.length === 0) {
      const indices = Array.from({ length: FEVER_PATTERNS.length }, (_, i) => i);
      for (let i = indices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [indices[i], indices[j]] = [indices[j], indices[i]];
      }
      feverPatternQueueRef.current = indices;
    }
    const patIdx = feverPatternQueueRef.current.shift()!;
    const flat   = FEVER_PATTERNS[patIdx];
    return Array.from({ length: GRID_ROWS }, (_, r) =>
      Array.from({ length: GRID_COLS }, (_, c) => ({
        kind: "normal" as const,
        color: flat[r * GRID_COLS + c],
        level: 1 as const,
      }))
    );
  }, []);

  const activateFever = useCallback(() => {
    isFeverRef.current      = true;
    feverGaugeRef.current   = 0;
    feverTimerMsRef.current = FEVER_BASE_MS;
    feverPatternQueueRef.current = [];
    feverBlocksRef.current  = 0;
    feverColorBlocksRef.current = { red:0, blue:0, green:0, yellow:0, pink:0 };
    // Immediately replace grid with a fever pattern + clear all giants
    const patGrid = nextFeverPattern();
    syncGrid(patGrid);
    syncGiants([]);
    setIsFever(true); setFeverGauge(0);
    setFeverSecsLeft(Math.ceil(FEVER_BASE_MS / 1000));
    setFeverTimerPct(1);
    startFeverTimer();
  }, [startFeverTimer, nextFeverPattern]);

  // ─── Boss HP damage + enrage check ────────────────────────────────────────

  const damageBoss = useCallback((
    dmg: number,
    element: Element,
    srcAllyIdx?: number,
    isMatched?: boolean,
    skillText?: string,
    isCrit?: boolean
  ) => {
    if (dmg <= 0) return;
    const b = bossRef.current;
    addAttackEvent(element, dmg, isMatched);
    addCombatHit(element, dmg, "boss", srcAllyIdx, isMatched ?? dmg > 15000);
    setBossAnim("hit");
    setTimeout(() => setBossAnim("idle"), fastMs(450));
    const newHp = Math.max(0, b.hp - dmg);
    const newScore = score + dmg;
    setScore(newScore);
    const floatType: DamageFloat["type"] =
      isMatched === false
        ? (isCrit ? "weak_crit" : "weak")
        : isMatched === true
        ? (isCrit ? "strong_crit" : "strong")
        : (isCrit ? "crit" : "damage");
    addFloat(dmg, floatType);
    if (srcAllyIdx !== undefined) {
      showAllySkillText(srcAllyIdx, skillText ?? "기본 공격");
    }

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
  }, [addAttackEvent, addCombatHit, score, addFloat, showAllySkillText]);

  // ─── Heal all allies ──────────────────────────────────────────────────────

  const healAllAllies = useCallback((perAlly: number) => {
    const before = alliesRef.current;
    const hit = before.map((al) => ({
      ...al, hp: Math.min(al.maxHp, al.hp + perAlly),
    }));
    syncAllies(hit);
    before.forEach((al, idx) => {
      const healed = Math.max(0, Math.min(al.maxHp, al.hp + perAlly) - al.hp);
      if (healed > 0) addCombatHit(al.element, healed, "ally", idx, false, false, true);
    });
  }, [addCombatHit]);

  // ─── Boss skill execution ─────────────────────────────────────────────────

  const executeBossSkill = useCallback(() => {
    const b   = bossRef.current;
    const idx = b.skillIndex;
    const skillId = b.skillIds[idx] ?? 9001;
    const skillData = getSkillById(skillId);
    const skill = {
      name: skillData?.name ?? "보스 스킬",
      desc: skillData ? formatSkillDescription(skillData) : "강력한 공격을 시전합니다.",
      animHint: (skillId === 9001 ? "rock_fall" : skillId === 9002 ? "earth_roar" : "dual_pattern") as BossSkillEffect,
    };

    setBossSkillEffect(skill.animHint as BossSkillEffect);
    setBossAnim("attack");

    if (skillId === 9001) {
      // 낙석 주의: BattleArea RockFallOverlay + 퍼즐 내 낙석 애니메이션
      setTimeout(() => {
        const g = gridRef.current;
        const candidates: [number, number][] = [];
        for (let r = 0; r < GRID_ROWS; r++)
          for (let c = 0; c < GRID_COLS; c++)
            if (g[r][c]?.kind === "normal") candidates.push([r, c]);
        for (let i = candidates.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
        }
        const chosen = candidates.slice(0, 3);
        setRockDropCells(chosen);
        setTimeout(() => {
          setRockDropCells([]);
          const newGrid = spawnObstacle2(gridRef.current, 3);
          syncGrid(newGrid);
          setBossSkillEffect("none");
          setBossAnim("idle");
          syncBoss({ ...bossRef.current, count: bossRef.current.maxCount, skillIndex: 1 });
        }, 600);
      }, 800);

    } else if (skillId === 9002) {
      // 대지의 울림: AoE damage to all allies + fever gauge -15%
      setTimeout(() => {
        const m = getSkillById(9002)?.powerMultiplier ?? 1.5;
        const a = alliesRef.current;
        const hit = a.map((al) => {
          const isWater = al.element === "water";
          const dmg = calcBossDamage(b.atk, al.def, isWater, m);
          return { ...al, hp: Math.max(0, al.hp - dmg) };
        });
        syncAllies(hit);
        a.forEach((al, i) => {
          setTimeout(() => {
            const isWater = al.element === "water";
                addCombatHit("light", calcBossDamage(b.atk, al.def, isWater, m), "ally", i, true);
          }, i * 150);
        });
        // Reduce fever gauge 15%
        const newFeverGauge = Math.max(0, feverGaugeRef.current - Math.floor(FEVER_MAX * 0.15));
        feverGaugeRef.current = newFeverGauge;
        setFeverGauge(newFeverGauge);
        setBossSkillEffect("none");
        setBossAnim("idle");
        // Advance skill index after animation completes
        syncBoss({ ...bossRef.current, count: bossRef.current.maxCount, skillIndex: 2 });
      }, 1000);

    } else if (skillId === 9003) {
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
              const m = getSkillById(9003)?.powerMultiplier ?? 2;
              const a = alliesRef.current;
              const hit = a.map((al) => {
                const isWater = al.element === "water";
                const dmg = calcBossDamage(b.atk, al.def, isWater, m);
                return { ...al, hp: Math.max(0, al.hp - dmg) };
              });
              syncAllies(hit);
              a.forEach((al, i) => {
                setTimeout(() => {
                  const isWater = al.element === "water";
                    addCombatHit("light", calcBossDamage(b.atk, al.def, isWater, m), "ally", i, true);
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
    } else {
      // Generic boss action skill (e.g. 9004, 9005): heavy AoE
      setTimeout(() => {
        const m = skillData?.powerMultiplier ?? 2.2;
        const a = alliesRef.current;
        const hit = a.map((al) => {
          const isWater = al.element === "water";
          const dmg = calcBossDamage(b.atk, al.def, isWater, m);
          return { ...al, hp: Math.max(0, al.hp - dmg) };
        });
        syncAllies(hit);
        a.forEach((al, i) => {
          setTimeout(() => {
            const isWater = al.element === "water";
            addCombatHit("light", calcBossDamage(b.atk, al.def, isWater, m), "ally", i, true);
          }, i * 120);
        });
        setBossSkillEffect("none");
        setBossAnim("idle");
        syncBoss({ ...bossRef.current, count: bossRef.current.maxCount, skillIndex: (idx + 1) % 3 });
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
    setTimeout(() => setBossAnim("idle"), fastMs(450));
  }, [addFloat, addCombatHit]);

  // ─── Phase transitions ────────────────────────────────────────────────────

  const doCleanup = useCallback((options?: { skipGridRefill?: boolean }) => {
    syncPhase("CLEANUP_PHASE");

    // Expire locked color turns (only during normal play, not fever)
    if (!isFeverRef.current && lockedTurnsLeftRef.current > 0) {
      lockedTurnsLeftRef.current -= 1;
      if (lockedTurnsLeftRef.current === 0) {
        lockedColorsRef.current = [];
        setLockedColors([]);
        setLockedTurnsLeft(0);
      } else {
        setLockedTurnsLeft(lockedTurnsLeftRef.current);
      }
    }

    // Per-ally 3-turn system: skip during fever (no turn consumption)
    if (!isFeverRef.current) {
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
        allyTurnsLeftRef.current = 1;
        setAllyTurnsLeft(1);
      } else {
        allyTurnsLeftRef.current = newTurns;
        setAllyTurnsLeft(newTurns);
      }
    }

    // Fill empty cells (gravity), unless this cleanup comes right after boss action.
    const shouldSkipGridRefill = options?.skipGridRefill || skipGridRefillOnceRef.current;
    skipGridRefillOnceRef.current = false;
    const filled = shouldSkipGridRefill ? gridRef.current : applyGravity(gridRef.current);

    // If in fever: clear all giants + replace entire grid with next pattern
    if (isFeverRef.current) {
      syncGiants([]);
      const patGrid = nextFeverPattern();
      syncGrid(patGrid);
    } else {
      syncGrid(filled);
    }

    setTimeout(() => {
      // Activate pending fever AFTER all combat sequences
      if (pendingFeverRef.current && !isFeverRef.current) {
        pendingFeverRef.current = false;
        activateFever();
      }
      // Decrement ATK buff turns
      if (allyAtkBuffTurnsRef.current > 0) {
        allyAtkBuffTurnsRef.current -= 1;
        if (allyAtkBuffTurnsRef.current <= 0) {
          allyAtkBuffRef.current = 1.0;
          setAllyAtkBuffActive(false);
        }
      }
      syncPhase("PLAYER_TURN");
    }, 400);
  }, [activateFever, nextFeverPattern]);

  const doBossPhase = useCallback(() => {
    syncPhase("BOSS_PHASE");
    const b = bossRef.current;

    // Decrement count
    const newCount = b.count - 1;

    if (newCount <= 0) {
      // Boss acts — show 3-blink all-red traffic light, then execute skill
      const isDualPattern = b.skillIndex === 2;
      setBossSkillEffect("none");
      syncBoss({ ...b, count: 0 });
      setBossCountFull(true);
      // 3 blinks × 400ms = 1200ms, then skill
      setTimeout(() => {
        setBossCountFull(false);
        executeBossSkill();
        setTimeout(() => {
          // Always run gravity + refill after boss skill so cleared cells never stay empty
          // (dual_pattern / rock / etc. leave a playable board before PLAYER_TURN).
          doCleanup();
        }, isDualPattern ? 3500 : 2000);
      }, 1200);
    } else {
      // Just decrement count — still refill puzzle (gravity + new blocks) after player cleared cells
      syncBoss({ ...b, count: newCount });
      setTimeout(() => {
        doCleanup();
      }, 600);
    }
  }, [executeBossSkill, doCleanup]);

  // ─── Fever end burst damage ────────────────────────────────────────────────

  const handleFeverEnd = useCallback(() => {
    feverBlocksRef.current = 0;
    comboCountRef.current  = 0;
    setComboCount(0);
    // Reset puzzle grid after fever ends
    const freshGrid = makeGrid();
    syncGrid(freshGrid);
    syncGiants([]);

    const colorBlocks = { ...feverColorBlocksRef.current };
    feverColorBlocksRef.current = { red:0, blue:0, green:0, yellow:0, pink:0 };

    const totalColorBlocks = (Object.values(colorBlocks) as number[]).reduce((s, v) => s + v, 0);

    if (totalColorBlocks <= 0) {
      setTimeout(() => doBossPhase(), fastMs(200));
      return;
    }

    const b = bossRef.current;
    const allies = alliesRef.current;
    const aliveAllies = allies.map((al, i) => ({ al, i })).filter(({ al }) => al.hp > 0);

    if (aliveAllies.length === 0) {
      setTimeout(() => doBossPhase(), fastMs(200));
      return;
    }

    syncPhase("ACTION_PHASE");

    // Each alive ally attacks based on their element's block count
    const COLOR_TO_EL: Record<BlockColor, Element | null> = {
      red: "fire", blue: "water", green: "wind", yellow: "light", pink: null,
    };

    let delay = 200;
    let anyAttack = false;
    for (const { al, i } of aliveAllies) {
      const blockColor = Object.keys(COLOR_TO_EL).find(
        (k) => COLOR_TO_EL[k as BlockColor] === al.element
      ) as BlockColor | undefined;
      const count = blockColor ? (colorBlocks[blockColor] ?? 0) : 0;
      if (count <= 0) continue;
      anyAttack = true;
      const dmg = calcFeverBurstDamage(count, al.element, b.element, b.def);
      const d = delay;
      setTimeout(() => {
        damageBoss(dmg, al.element, i);
        addFloat(dmg, "blast");
      }, d);
      delay += 350;
    }

    // Pink blocks: heal
    if (colorBlocks.pink > 0) {
      healAllAllies(colorBlocks.pink * 160);
    }

    if (!anyAttack) {
      setTimeout(() => doBossPhase(), fastMs(300));
      return;
    }

    setTimeout(() => doBossPhase(), fastMs(delay + 400));
  }, [damageBoss, doBossPhase, addFloat, healAllAllies]);

  // Keep feverEndDmgRef pointing to the latest handleFeverEnd
  useEffect(() => {
    feverEndDmgRef.current = handleFeverEnd;
  }, [handleFeverEnd]);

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

    // Explode giant blocks in path + chain reactions from explosion radius
    let giantExplodeBonus = 1.0;
    const allExplodedGiantIds = new Set<string>();
    if (giantIdsInPath.size > 0) {
      const pendingGiants = [...giantIdsInPath];
      const processedGiants = new Set<string>();
      while (pendingGiants.length > 0) {
        const gid = pendingGiants.pop()!;
        if (processedGiants.has(gid)) continue;
        processedGiants.add(gid);
        allExplodedGiantIds.add(gid);
        const result = explodeGiant(gid, newGrid, newGiants);
        newGrid   = result.grid;
        newGiants = result.giants;
        clearedPositions.push(...result.cleared);
        giantExplodeBonus = 1.5;
        for (const remaining of result.giants) {
          if (!processedGiants.has(remaining.id)) {
            let hit = false;
            for (let r2 = remaining.row; r2 < remaining.row + remaining.size && !hit; r2++) {
              for (let c2 = remaining.col; c2 < remaining.col + remaining.size && !hit; c2++) {
                if (result.grid[r2]?.[c2] === null) hit = true;
              }
            }
            if (hit) pendingGiants.push(remaining.id);
          }
        }
      }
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
    const currentAlly = alliesRef.current[currentAllyIdxRef.current];
    // Giant color/element = current ally's element (fixed rule)
    const giantElement: Element  = (currentAlly?.element as Element) ?? "fire";
    const giantColor: BlockColor = ELEMENT_COLOR[giantElement] ?? "red";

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
        // Miyu passive (#4-2-1): add 3 pink blocks adjacent to the new giant
        if (currentAlly?.element === "water") {
          const ng = result.grid;
          const ng2 = ng.map((row) => [...row]);
          const newGiant = result.giants[result.giants.length - 1];
          const adjacent: [number, number][] = [];
          for (let r2 = newGiant.row - 1; r2 <= newGiant.row + newGiant.size; r2++) {
            for (let c2 = newGiant.col - 1; c2 <= newGiant.col + newGiant.size; c2++) {
              if (r2 < 0 || r2 >= GRID_ROWS || c2 < 0 || c2 >= GRID_COLS) continue;
              if (r2 >= newGiant.row && r2 < newGiant.row + newGiant.size &&
                  c2 >= newGiant.col && c2 < newGiant.col + newGiant.size) continue;
              if (ng2[r2][c2]?.kind === "normal") adjacent.push([r2, c2]);
            }
          }
          for (let i = adjacent.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [adjacent[i], adjacent[j]] = [adjacent[j], adjacent[i]];
          }
          for (const [r2, c2] of adjacent.slice(0, 3)) {
            ng2[r2][c2] = { kind: "normal", color: "pink", level: 1 };
          }
          newGrid = ng2;
        }
      }
    }

    syncGrid(newGrid);
    syncGiants(newGiants);

    // ─── Combat effects ────────────────────────────────────────────────────

    const allNormalRemoved = [...normalBlocks, ...removedObs1];
    const colorEl = color ? COLOR_ELEMENT[color] : null;

    // Pink: heal (reduced value per block)
    const pinkCount = allNormalRemoved.filter((b) => b.color === "pink").length;
    if (pinkCount > 0) {
      healAllAllies(pinkCount * 160);
    }

    // ─── Support & Main Dealer System ────────────────────────────────────────
    // currentAlly is ALWAYS the attacker, regardless of block color.
    //   Match   : block color == currentAlly element → 100% damage, full gauge
    //   Mismatch: block color != currentAlly element → 50% damage, support ally +50% gauge
    //   Yellow (빛) blocks: always mismatch (no light ally) but give 2× fever gauge as bonus.
    const curAllyIdx      = currentAllyIdxRef.current;
    const curAlly         = alliesRef.current[curAllyIdx];
    const attackingBlocks = allNormalRemoved.filter((bl) => bl.color === color);
    const isMatched       = !!(curAlly && colorEl && colorEl !== "heal" && colorEl === curAlly.element);
    const hasMatchingAlly = !!(
      colorEl &&
      colorEl !== "heal" &&
      alliesRef.current.some((al) => al.element === colorEl && al.hp > 0)
    );
    const weakMismatch = !hasMatchingAlly;
    const dmgMult = weakMismatch ? 0.5 : 1.0;

    if (curAlly && curAlly.hp > 0 && colorEl && colorEl !== "heal") {
      const dominantEl = colorEl as Element;
      const b          = bossRef.current;

      // Normal attack from cleared blocks (skip during fever — accumulated instead)
      if (attackingBlocks.length > 0 && !isFeverRef.current) {
        const rawDmg   = calcAllyDamage(attackingBlocks, path.length, curAlly.atk, curAlly.element, b.element, b.def, giantExplodeBonus);
        const crit = Math.random() < 0.2;
        const critMult = crit ? 1.5 : 1.0;
        const finalDmg = Math.max(1, Math.floor(rawDmg * dmgMult * allyAtkBuffRef.current * critMult));
        setTimeout(() => {
          damageBoss(finalDmg, curAlly.element, curAllyIdx, !weakMismatch && isMatched, curAlly.normalSkillName, crit);
          if (isMatched) playMatchHit(); else playWeakHit();
        }, fastMs(300));
        addBattleLog(
          weakMismatch
            ? `[WEAK] ${curAlly.name} 약한 공격(속성 불일치) ${finalDmg.toLocaleString()} 데미지`
            : isMatched
            ? `[BOOST] ${curAlly.name} 속성 일치! ${finalDmg.toLocaleString()} 데미지`
            : `[HIT] ${curAlly.name} 연계 공격 ${finalDmg.toLocaleString()} 데미지`
        );
      }

      // Skill gauge: currentAlly gets full if match, half if mismatch
      if (attackingBlocks.length > 0) {
        const newGauges = [...allySkillGaugesRef.current];
        const baseGain = attackingBlocks.length + (attackingBlocks.length > 3 ? (attackingBlocks.length - 3) * 0.5 : 0);
        const gaugeGain = Math.max(1, Math.ceil(baseGain * dmgMult * 2));
        if (curAlly.normalSkillTrigger === "Active") {
          const prev = newGauges[curAllyIdx];
          newGauges[curAllyIdx] = Math.min(SKILL_GAUGE_MAX, prev + gaugeGain);
          if (newGauges[curAllyIdx] > prev) playGaugeSound();
        }
        // Support ally: if mismatch and a matching alive ally exists, they get 50% gauge
        if (!isMatched) {
          const supportIdx = alliesRef.current.findIndex(
            (al, i) => i !== curAllyIdx && al.element === dominantEl && al.hp > 0
          );
          if (supportIdx >= 0 && alliesRef.current[supportIdx].normalSkillTrigger === "Active") {
            const supportGain = Math.max(1, Math.ceil(baseGain * 1.0));
            const prev2 = newGauges[supportIdx];
            newGauges[supportIdx] = Math.min(SKILL_GAUGE_MAX, prev2 + supportGain);
            if (newGauges[supportIdx] > prev2) playGaugeSound();
          }
        }
        if (giantIdsInPath.size > 0 && curAlly.normalSkillTrigger === "Active") {
          newGauges[curAllyIdx] = Math.min(SKILL_GAUGE_MAX, newGauges[curAllyIdx] + 5);
        }
        allySkillGaugesRef.current = newGauges;
        setAllySkillGauges([...newGauges]);
      }
    }

    // Giant explosion effects — always based on EACH GIANT'S owner ally (independent of color match)
    if (allExplodedGiantIds.size > 0) {
      const b2 = bossRef.current;
      let windDelay = 400;
      for (const gid of allExplodedGiantIds) {
        const explGiant = gs.find((gg) => gg.id === gid);
        if (!explGiant) continue;
        const ownerIdx = alliesRef.current.findIndex((al) => al.id === explGiant.allyId);
        const owner    = ownerIdx >= 0 ? alliesRef.current[ownerIdx] : null;
        if (!owner || owner.hp <= 0) continue;

        if (owner.element === "fire") {
          // 불꽃 보충: board state(빈칸 포함)에 관계없이 최대 3칸을 빨강으로 보장 생성.
          setTimeout(() => {
            const ng2 = injectFireBlocks(gridRef.current, 3);
            syncGrid(ng2);
          }, 500);
        } else if (owner.element === "water") {
          // 파도 공세: 1턴 ATK 버프 1.5배 + 크기별 치유
          setTimeout(() => {
            allyAtkBuffRef.current = 1.5;
            allyAtkBuffTurnsRef.current = 1;
            setAllyAtkBuffActive(true);
            addBattleLog("미유 파도 공세: 아군 전체 공격력 1턴간 1.5배!");
            const healPerCell = explGiant.size === 2 ? 1000 : 3000;
            healAllAllies(explGiant.size * explGiant.size * healPerCell);
          }, 400);
        } else if (owner.element === "wind") {
          // 폭풍 강타: size-based damage (skip during fever)
          if (!isFeverRef.current) {
            const size2      = explGiant.size;
            const multiplier = size2 === 2 ? 8 : 20;
            const d          = windDelay;
            const ownerRef   = owner;
            const ownerIdxRef = ownerIdx;
            setTimeout(() => {
              const dmg2 = Math.max(1, Math.floor(ownerRef.atk * multiplier * elementMult("wind", b2.element) * allyAtkBuffRef.current) - b2.def);
              damageBoss(dmg2, "wind", ownerIdxRef);
              addFloat(dmg2, "blast");
            }, d);
            windDelay += 250;
          }
        }
      }
    }

    // Fever gauge / fever block accumulation
    // Yellow (빛) blocks give 2× fever gauge as a bonus (no light ally exists)
    if (!isFeverRef.current) {
      const removedCount = clearedPositions.length;
      const feverGain = Math.floor((removedCount * 10) * (1 + Math.max(0, removedCount - 3) * 0.2));
      const newFever = Math.min(FEVER_MAX, feverGaugeRef.current + feverGain);
      feverGaugeRef.current = newFever;
      setFeverGauge(newFever);
      if (newFever >= FEVER_MAX && !pendingFeverRef.current) {
        pendingFeverRef.current = true; // activated after combat sequence ends
      }
      // Normal play: proceed to boss phase after combat delay
      setTimeout(() => doBossPhase(), fastMs(700));
    } else {
      // Fever: accumulate cleared blocks by color for burst damage
      feverBlocksRef.current += clearedPositions.length;
      comboCountRef.current += 1;
      setComboCount(comboCountRef.current);
      // Track per-color block accumulation
      for (const [r, c] of clearedPositions) {
        const originalCell = g[r]?.[c];
        if (originalCell?.kind === "normal") {
          const col2 = (originalCell as NormalBlock).color;
          feverColorBlocksRef.current[col2] = (feverColorBlocksRef.current[col2] ?? 0) + 1;
        }
      }
      // Also accumulate newly cleared normal blocks in path
      for (const blk of normalBlocks) {
        feverColorBlocksRef.current[blk.color] = (feverColorBlocksRef.current[blk.color] ?? 0) + 1;
      }
      // Quickly refill grid with next pattern and return to player turn
      setTimeout(() => doCleanup(), fastMs(400));
    }
  }, [damageBoss, healAllAllies, addBattleLog, doBossPhase, doCleanup]);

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

    // Same color rule is always enforced, including fever mode.
    const ct = chainColor(cur, gridRef.current);
    if (ct !== null && cellColor !== ct) return;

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
    if (!giantsRef.current.find((g) => g.id === giantId)) return;

    syncPhase("ACTION_PHASE");

    // Chain explosion: tapped giant + any giants caught in blast radius
    let chainGrid  = gridRef.current;
    let chainGs    = giantsRef.current;
    const allCleared: [number,number][]  = [];
    const explodedGs: GiantBlock[]       = [];
    const pending   = [giantId];
    const processed = new Set<string>();

    while (pending.length > 0) {
      const id = pending.pop()!;
      if (processed.has(id)) continue;
      processed.add(id);
      const g = chainGs.find(gg => gg.id === id);
      if (!g) continue;
      explodedGs.push(g);
      const res = explodeGiant(id, chainGrid, chainGs);
      allCleared.push(...res.cleared);
      for (const rem of res.giants) {
        if (!processed.has(rem.id)) {
          let hit = false;
          for (let r = rem.row; r < rem.row + rem.size && !hit; r++) {
            for (let c = rem.col; c < rem.col + rem.size && !hit; c++) {
              if (res.grid[r]?.[c] === null) hit = true;
            }
          }
          if (hit) pending.push(rem.id);
        }
      }
      chainGrid = res.grid;
      chainGs   = res.giants;
    }

    syncGrid(chainGrid);
    syncGiants(chainGs);
    const primaryColor = explodedGs[0]?.color ?? "red";
    setBlockBreakEvent({ id: String(Date.now()), items: allCleared.map(([r, c]) => ({ row: r, col: c, color: primaryColor })) });

    // Update fever gauge or fever block accumulation from giant tap
    if (!isFeverRef.current) {
      const removedCount = allCleared.length;
      const feverGain = Math.floor((removedCount * 10) * (1 + Math.max(0, removedCount - 3) * 0.2));
      const newFever  = Math.min(FEVER_MAX, feverGaugeRef.current + feverGain);
      feverGaugeRef.current = newFever;
      setFeverGauge(newFever);
      if (newFever >= FEVER_MAX && !pendingFeverRef.current) {
        pendingFeverRef.current = true;
      }
    } else {
      feverBlocksRef.current += allCleared.length;
      comboCountRef.current  += 1;
      setComboCount(comboCountRef.current);
    }

    const curAllyIdx = currentAllyIdxRef.current;
    const curAlly    = alliesRef.current[curAllyIdx];
    const b          = bossRef.current;

    setTimeout(() => {
      // Fire giant skills based on each giant's OWNER ally (not current active ally)
      let windDelay = 0;
      for (const explG of explodedGs) {
        const ownerIdx2 = alliesRef.current.findIndex((al) => al.id === explG.allyId);
        const owner2    = ownerIdx2 >= 0 ? alliesRef.current[ownerIdx2] : null;
        if (!owner2 || owner2.hp <= 0) continue;

        if (owner2.element === "fire") {
          // 불속성 거대블록 효과가 빈칸 많은 상태에서도 항상 보이도록 보장.
          const ng = injectFireBlocks(gridRef.current, 3);
          syncGrid(ng);
        } else if (owner2.element === "water") {
          // 파도 공세: 1턴 ATK 버프 1.5배 + 크기별 치유
          allyAtkBuffRef.current = 1.5;
          allyAtkBuffTurnsRef.current = 1;
          setAllyAtkBuffActive(true);
          addBattleLog("미유 파도 공세: 아군 전체 공격력 1턴간 1.5배!");
          const healPerCell = explG.size === 2 ? 1000 : 3000;
          healAllAllies(explG.size * explG.size * healPerCell);
        } else if (owner2.element === "wind") {
          // 폭풍 강타: size-based damage per giant
          const multiplier = explG.size === 2 ? 8 : 20;
          const d = windDelay;
          const ownerRef2 = owner2;
          const ownerIdxRef2 = ownerIdx2;
          setTimeout(() => {
            const dmg = Math.max(
              1,
              Math.floor(
                calcDefenseAdjustedDamage(ownerRef2.atk, multiplier * elementMult("wind", b.element) * allyAtkBuffRef.current, b.def)
                * ALLY_DAMAGE_SCALE
              )
            );
            damageBoss(dmg, "wind", ownerIdxRef2, true, ownerRef2.bigSkillName);
          }, d);
          windDelay += 250;
        } else {
          // Fallback: any attack-type giant skill uses the owner's elemental basic hit effect.
          const d = windDelay;
          const ownerRef2 = owner2;
          const ownerIdxRef2 = ownerIdx2;
          setTimeout(() => {
            const multiplier = explG.size === 2 ? 7 : 16;
            const dmg = Math.max(
              1,
              Math.floor(
                calcDefenseAdjustedDamage(
                  ownerRef2.atk,
                  multiplier * elementMult(ownerRef2.element, b.element) * allyAtkBuffRef.current,
                  b.def
                ) * ALLY_DAMAGE_SCALE
              )
            );
            damageBoss(dmg, ownerRef2.element, ownerIdxRef2, true, ownerRef2.bigSkillName);
          }, d);
          windDelay += 250;
        }
      }
      setTimeout(() => doBossPhase(), fastMs(600));
    }, 400);
  }, [damageBoss, healAllAllies, addFloat, addBattleLog, doBossPhase]);

  // ─── Ally active skill ────────────────────────────────────────────────────

  const useAllySkill = useCallback((allyIdx: number) => {
    if (battlePhaseRef.current !== "PLAYER_TURN") return;
    const ally = alliesRef.current[allyIdx];
    if (!ally) return;
    if (ally.normalSkillTrigger !== "Active") {
      showAllySkillText(allyIdx, `${ally.normalSkillName} (패시브)`);
      return;
    }
    const gauge = allySkillGaugesRef.current[allyIdx];
    if (gauge < SKILL_GAUGE_MAX) return;
    const b = bossRef.current;
    const castGenericAttackSkill = (element: Element, mult: number, hitCount = 1, intervalMs = 220) => {
      const dmg = Math.max(
        1,
        Math.floor(calcDefenseAdjustedDamage(ally.atk, mult * elementMult(element, b.element), b.def) * ALLY_DAMAGE_SCALE)
      );
      for (let i = 0; i < hitCount; i++) {
        setTimeout(
          () => damageBoss(dmg, element, allyIdx, true, ally.normalSkillName, Math.random() < 0.2),
          fastMs(200 + i * intervalMs)
        );
      }
    };

    if (ally.element === "fire") {
      // 삼중 강타: 3 normal attacks
      const skill = getSkillById(5001);
      const mult = skill?.powerMultiplier ?? 4;
      castGenericAttackSkill("fire", mult, 3, 250);
    } else if (ally.element === "water") {
      showAllySkillText(allyIdx, ally.normalSkillName);
      const skill = getSkillById(5002);
      const mult = skill?.powerMultiplier ?? 3.8;
      castGenericAttackSkill("water", mult, 1, 220);
      // 핑크 파워: 퍼즐 영역에 미유의 2×2 거대 블록 생성
      const g = gridRef.current;
      const gs2 = giantsRef.current;
      const candidates: { row: number; col: number }[] = [];
      for (let r = 0; r <= GRID_ROWS - 2; r++) {
        for (let c = 0; c <= GRID_COLS - 2; c++) {
          let ok = true;
          outer2: for (let dr = 0; dr < 2 && ok; dr++) {
            for (let dc = 0; dc < 2 && ok; dc++) {
              const cell = g[r + dr]?.[c + dc];
              if (cell?.kind === "obstacle2" || cell?.kind === "giant_part") { ok = false; break outer2; }
              for (const gg of gs2) {
                if (r + dr >= gg.row && r + dr < gg.row + gg.size &&
                    c + dc >= gg.col && c + dc < gg.col + gg.size) { ok = false; break outer2; }
              }
            }
          }
          if (ok) candidates.push({ row: r, col: c });
        }
      }
      if (candidates.length > 0) {
        const pos = candidates[Math.floor(Math.random() * candidates.length)];
        const result = createGiantBlock(pos.row, pos.col, 2, "pink", "water", g, gs2, ally.id);
        syncGrid(result.grid);
        syncGiants(result.giants);
        addBattleLog("미유 핑크 파워: 2×2 거대 블록 생성!");
      }
    } else if (ally.element === "wind") {
      showAllySkillText(allyIdx, ally.normalSkillName);
      const skill = getSkillById(5003);
      const mult = skill?.powerMultiplier ?? 3.8;
      castGenericAttackSkill("wind", mult, 1, 220);
      // 초록 선풍: 2×2 거대 블록 생성
      const g = gridRef.current;
      const gs2 = giantsRef.current;
      const candidates: { row: number; col: number }[] = [];
      for (let r = 0; r <= GRID_ROWS - 2; r++) {
        for (let c = 0; c <= GRID_COLS - 2; c++) {
          let ok = true;
          outer: for (let dr = 0; dr < 2 && ok; dr++) {
            for (let dc = 0; dc < 2 && ok; dc++) {
              const cell = g[r + dr]?.[c + dc];
              if (cell?.kind === "obstacle2" || cell?.kind === "giant_part") { ok = false; break outer; }
              for (const gg of gs2) {
                if (r + dr >= gg.row && r + dr < gg.row + gg.size &&
                    c + dc >= gg.col && c + dc < gg.col + gg.size) { ok = false; break outer; }
              }
            }
          }
          if (ok) candidates.push({ row: r, col: c });
        }
      }
      if (candidates.length > 0) {
        const pos = candidates[Math.floor(Math.random() * candidates.length)];
        const result = createGiantBlock(pos.row, pos.col, 2, "green", "wind", g, gs2, ally.id);
        syncGrid(result.grid);
        syncGiants(result.giants);
      }
    } else {
      // Fallback: any other elemental skill still uses that element's basic hit effect.
      showAllySkillText(allyIdx, ally.normalSkillName);
      const linkedSkill = getSkillById(5001);
      const mult = linkedSkill?.powerMultiplier ?? 3.8;
      castGenericAttackSkill(ally.element, mult, 1, 220);
    }

    const newGauges = allySkillGaugesRef.current.map((g2, i) => i === allyIdx ? 0 : g2);
    allySkillGaugesRef.current = newGauges;
    setAllySkillGauges([...newGauges]);
  }, [damageBoss, addBattleLog, showAllySkillText]);

  const rerollBoard = useCallback(() => {
    if (battlePhaseRef.current !== "PLAYER_TURN") return;
    syncGiants([]);
    let next = makeGrid();
    let tries = 0;
    while (!hasAnyChainPath(next, lockedColorsRef.current) && tries < 20) {
      next = makeGrid();
      tries++;
    }
    syncGrid(next);
    // Reshuffle only — do not advance boss count or re-enter boss phase (was breaking refill flow).
    syncPhase("PLAYER_TURN");
  }, []);

  const addCrystals = useCallback((amount: number) => {
    setCrystals((prev) => Math.max(0, prev + amount));
  }, []);

  const setBattleDeck = useCallback((unitIds: string[]) => {
    const normalized = [...unitIds].slice(0, 3);
    if (!normalized.length) return;
    setBattleDeckUnitIds(normalized);
    const next = makeAllies(normalized);
    alliesRef.current = next;
    setAllies(next);
    currentAllyIdxRef.current = 0;
    setCurrentAllyIdx(0);
  }, []);

  const summonUnits = useCallback((count: 1 | 10): UnitData[] | null => {
    const cost = count === 10 ? SUMMON_COST_SINGLE * 10 : SUMMON_COST_SINGLE;
    if (crystals < cost) return null;

    const results: UnitData[] = Array.from({ length: count }, () => {
      const grade = pickSummonGrade();
      return pickRandomUnitByGrade(grade);
    });

    setCrystals((prev) => prev - cost);
    setOwnedUnits((prev) => [...prev, ...results]);
    return results;
  }, [crystals]);

  // ─── Reset ────────────────────────────────────────────────────────────────

  const resetGame = useCallback(() => {
    stopFeverTimer();
    const g = makeGrid();
    const prevHpById = new Map(alliesRef.current.map((al) => [al.id, al.hp]));
    const a = makeAllies(battleDeckUnitIds).map((al) => {
      const prevHp = prevHpById.get(al.id);
      return prevHp === undefined ? al : { ...al, hp: Math.max(0, Math.min(al.maxHp, prevHp)) };
    });
    const b = makeBoss();
    gridRef.current   = g; setGrid(g);
    giantsRef.current = []; setGiants([]);
    alliesRef.current = a; setAllies(a);
    bossRef.current   = b; setBoss(b);
    currentAllyIdxRef.current  = 0; setCurrentAllyIdx(0);
    allySkillGaugesRef.current = [0, 0, 0]; setAllySkillGauges([0, 0, 0]);
    allyTurnsLeftRef.current  = 1; setAllyTurnsLeft(1);
    lockedColorsRef.current   = []; setLockedColors([]);
    lockedTurnsLeftRef.current = 0; setLockedTurnsLeft(0);
    feverGaugeRef.current  = 0; setFeverGauge(0);
    isFeverRef.current     = false; setIsFever(false);
    feverBlocksRef.current = 0;
    feverColorBlocksRef.current = { red:0, blue:0, green:0, yellow:0, pink:0 };
    comboCountRef.current  = 0; setComboCount(0);
    pendingFeverRef.current = false;
    setBossCountFull(false);
    setRockDropCells([]);
    allyAtkBuffRef.current = 1.0; allyAtkBuffTurnsRef.current = 0;
    setAllyAtkBuffActive(false);
    battleLogRef.current = []; setBattleLog([]);
    setAllySkillTexts([null, null, null]);
    setScore(0);
    battlePhaseRef.current = "PLAYER_TURN"; setBattlePhase("PLAYER_TURN");
    setBossAnim("idle");
    setBossSkillEffect("none");
    linkPathRef.current = []; setLinkPath([]);
    isLinkingRef.current = false; setIsLinking(false);
  }, [stopFeverTimer, battleDeckUnitIds]);

  // ─── Context value ────────────────────────────────────────────────────────

  return (
    <GameContext.Provider value={{
      grid, giants, allies, boss, bossAnim, bossSkillEffect, bossSkills,
      currentAllyIdx, allyTurnsLeft, battlePhase, linkPath, isLinking,
      damageFloats, attackEvents, combatHits, blockBreakEvent,
      allySkillGauges, isPuzzleLocked, lockedColors,
      feverGauge, isFever, feverSecsLeft, feverTimerPct,
      comboCount, score, allyAtkBuffActive, battleLog, allySkillTexts,
      bossCountFull, rockDropCells, crystals, ownedUnits, battleDeckUnitIds,
      startLink, extendLink, endLink, handleGiantTap,
      useAllySkill, addCrystals, summonUnits, setBattleDeck, rerollBoard, addBattleLog, resetGame,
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

// Sound stubs — delegate to SoundManager on web; no-op on native (placeholder)
function playLinkSound() {
  try { require("@/utils/SoundManager").playLinkSound?.(); } catch {}
}
function playGaugeSound() {
  try { require("@/utils/SoundManager").playGaugeSound?.(); } catch {}
}
function playMatchHit() {
  try { require("@/utils/SoundManager").playMatchHit?.(); } catch {}
}
function playWeakHit() {
  try { require("@/utils/SoundManager").playWeakHit?.(); } catch {}
}
