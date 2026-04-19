# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.

## Battle Puzzle Game (artifacts/mobile)

Expo React Native vertical mobile battle puzzle game (Korean UI) with multi-scene navigation flow.

### Navigation Flow
Home → Dungeon List → Dungeon Move (tile board) → Battle

### Route Files
- `app/(tabs)/index.tsx` — Home screen (background image + menu/inventory buttons + 5 nav buttons)
- `app/dungeons.tsx` — Dungeon list (horizontal PS-style scroll, 10 dungeons, first unlocked)
- `app/dungeon-move.tsx` — Dungeon movement tilemap (56 tiles, snake+branches, dice, 4 tile types)
- `app/battle.tsx` — Battle game screen (puzzle + boss + allies)
- `app/_layout.tsx` — Root Stack with all 4 routes registered

### Architecture
- **App entry (Home)**: `artifacts/mobile/app/(tabs)/index.tsx`
- **Game logic**: `artifacts/mobile/context/GameContext.tsx`
  - `ALLY_DEFS`: fire (ATK 890/DEF 360/HP 18,000), water (ATK 400/DEF 600/HP 35,000), light (ATK 780/DEF 490/HP 28,000)
  - Boss: HP 100,000, DEF 200, maxRage 1,000
  - Turn system: 3 strokes/turn → advance to next ally (left→right cycle, skip dead)
  - Rage formula: random(10~100) + (lostHP/maxHP)×random(10~100), once per attack stroke
  - Rage milestones: every 100 rage → random ally 1,000 fixed damage; at 1,000 → 천지개벽 (10,000 AOE) + reset
  - Damage: atk × coeff × (350/(350+def)); red=×2/block, blue=×1, purple=random(1~3), yellow=AOE all allies
  - Green=heal all 1,500/block; skill blocks removed
  - GRID_COLS=6, GRID_ROWS=5; STROKES_PER_TURN=3; FEVER_MAX=100
- **Components**:
  - `BattleArea.tsx` — score/turn/combo, boss HP bar, pixel boss, rage gauge
  - `PixelBoss.tsx` — 16×22 pixel-art demon with idle/hit/attack animations
  - `AllyStrip.tsx` — 3 ally portraits with individual HP bars + numbers; current-turn ally has neon animated border + scale + sparkles
  - `PuzzleGrid.tsx` — PanResponder drag-to-link (interpolated diagonal fix) + tap bomb; turn/stroke indicator; fever gauge
  - `AttackEffect.tsx` — projectile animations from ally to boss on block clear
  - `FeverEffect.tsx` — full-screen fever overlay

### Design
- White/bright theme (#F8F9FF, #FFFFFF backgrounds)
- Block palette: pink #FF4B7E, cyan #2BC5E8, teal #3DCCA8, yellow #FFD03A, purple #8B69E6
- Rounded square blocks with 3D shadow, highlight strip, grid-line background
- Ally portraits with element-colored border frames and corner bracket accents
- All UI strings in Korean
