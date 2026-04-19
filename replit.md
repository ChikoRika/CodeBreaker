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
- `app/codex.tsx` — 도감 screen (35 units: 20 normal, 10 hero, 5 legend)
- `app/_layout.tsx` — Root Stack with all routes registered (home/dungeons/dungeon-move/battle/codex)

### Architecture
- **App entry (Home)**: `artifacts/mobile/app/(tabs)/index.tsx`
- **Game logic**: `artifacts/mobile/context/GameContext.tsx`
  - `ALLY_DEFS`: fire (ATK 890/DEF 360/HP 18,000), water (ATK 400/DEF 600/HP 35,000), light (ATK 780/DEF 490/HP 28,000)
  - Boss: HP 100,000, DEF 200, maxRage 1,000
  - Turn system: 3 strokes/turn → advance to next ally (left→right cycle, skip dead)
  - Rage formula: random(10~100) + (lostHP/maxHP)×random(10~100), once per attack stroke
  - Rage milestones: every 100 rage → random ally 1,000 fixed damage; at 1,000 → 천지개벽 (10,000 AOE) + reset
  - Block logic: red=×2/block (current ally attacks), blue=skill gauge (NO damage), yellow=ALL allies attack, purple=random 1~10/block (current ally), green=heal all 1,500/block
  - Level multiplier on damage: L1=1×, L2=2×, L3=4×
  - Skill gauges per ally (0–100%); blue blocks add 5% each, or blockCount×2% if chain≥5
  - Skill gauge full → thumbnail blinks white; tap portrait → SkillInfoModal (3 skills per ally, active/passive/leader)
  - ALLY_SKILLS: fire=화염강타 800%, water=물결치유 20%HP all, light=번개일격 600%
  - Fever drain: 200ms/100ms tick (2× faster); chain time extension = blockCount×150ms
  - GRID_COLS=6, GRID_ROWS=5; STROKES_PER_TURN=3; FEVER_MAX=100
- **Components**:
  - `BattleArea.tsx` — score/turn/combo, boss HP bar, pixel boss, rage gauge
  - `PixelBoss.tsx` — 8 boss pixel-art variants (0-4 regular, 5-7 boss-tile); bossType wired from dungeonId+tileType route params
  - `AllyStrip.tsx` — 3 ally portraits + individual HP bars; current-turn ally neon border+sparkles; traffic-light (3 dots) showing remaining strokes; skill gauge blink (white overlay when 100%); tap portrait→SkillInfoModal
  - `PuzzleGrid.tsx` — PanResponder drag-to-link; 0.6×CELL_SIZE threshold (diagonal fix); green blocks show ❤️; fever gauge; NO TurnIndicator
  - `AttackEffect.tsx` — projectile animations from ally to boss on block clear
  - `FeverEffect.tsx` — full-screen fever overlay

### Design
- White/bright theme (#F8F9FF, #FFFFFF backgrounds)
- Block palette: pink #FF4B7E, cyan #2BC5E8, teal #3DCCA8, yellow #FFD03A, purple #8B69E6 (jewel-tone, no glass overlays)
- Green blocks show 💊 emoji (heal); blocks have clean flat faces with shadow layer
- Block break: 12 particles + shockwave ring + center flash
- Ally portraits with element-colored border frames and corner bracket accents; ally-hit red flash on grid
- RageBar: gray→charcoal→black gradient, faster pulse at 100%
- Boss hit: white flash overlay over BattleArea
- BossInfoModal: shows ATK stat row; normal attack description mentions RAGE milestone
- PixelBoss: 5 boss variants (0=Demon Lord purple, 1=Ice Wizard blue, 2=Lava Golem red, 3=Shadow Knight dark, 4=Thunder Eagle gold)
- dungeon-move: TILE_W=168, TILE_H=168, bright white #FAFBFF bg, PanResponder map panning, zoom ±0.15 (0.3x–1.5x) with zoom display and center-on-player button, "?" for unvisited tiles tracked via visitedIds Set, directional arrow polygons on connection lines, dice reveal modal before movement begins
- AudioManager: fully synthesized Web Audio API BGM (no expo-av MP3), home BGM (C major 100 BPM) + battle BGM (G major/minor 128 BPM), same function signatures (playHomeBGM/stopHomeBGM/playBattleBGM/stopBattleBGM/setBGMVolume/getBGMVolume)
- All UI strings in Korean
