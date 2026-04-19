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

Expo React Native vertical mobile battle puzzle game (Korean UI).

### Architecture
- **App entry**: `artifacts/mobile/app/(tabs)/index.tsx`
- **Game logic**: `artifacts/mobile/context/GameContext.tsx`
  - Single boss (500 HP, maxRage 100), hero party (100 HP)
  - GRID_COLS=6, GRID_ROWS=5; BlockColor: red/blue/green/yellow/purple
  - Elements: fire/water/heal/light/wind; green=heal, others=damage
  - Fever system (FEVER_MAX gauge), bomb blocks, skill blocks
  - Attack events dispatched per block-clear; combo multiplier
- **Components**:
  - `BattleArea.tsx` — top section: score/turn, boss HP, pixel boss, rage gauge
  - `PixelBoss.tsx` — 16×22 pixel-art demon with idle/hit/attack animations
  - `AllyStrip.tsx` — 3 ally portraits (fire/water/light) with element-colored frames
  - `PuzzleGrid.tsx` — PanResponder drag-to-link + tap bomb; hero HP bar; fever gauge
  - `AttackEffect.tsx` — projectile animations from ally to boss on block clear
  - `FeverEffect.tsx` — full-screen fever overlay

### Design
- White/bright theme (#F8F9FF, #FFFFFF backgrounds)
- Block palette: pink #FF4B7E, cyan #2BC5E8, teal #3DCCA8, yellow #FFD03A, purple #8B69E6
- Rounded square blocks with 3D shadow, highlight strip, grid-line background
- Ally portraits with element-colored border frames and corner bracket accents
- All UI strings in Korean
