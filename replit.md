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
- **Game logic**: `artifacts/mobile/context/GameContext.tsx` (완전 재설계 v2)
  - BlockColor: red/blue/green/yellow/pink (5색, purple/rainbow 제거)
  - Element: fire/water/wind/light (4속성)
  - Block discriminated union: normal|obstacle1|obstacle2|giant_part
  - GiantBlock: 별도 배열로 관리 (id,row,col,size,color,element)
  - BattlePhase: PLAYER_TURN→ACTION_PHASE→BOSS_PHASE→CLEANUP_PHASE
  - `ALLY_DEFS`: fire 아카네 (ATK 2800/DEF 1200/HP 45k, active, 삼중강타/불꽃보충), water 미유 (ATK 1400/DEF 2800/HP 80k, active, 핑크물결/파도치유), wind 시즈카 (ATK 2200/DEF 1600/HP 58k, active, 초록선풍/폭풍강타)
  - Boss 그락: HP 300k/ATK 5500/DEF 2500/COUNT 3, 속성 빛
  - 보스 카운트 시스템: 플레이어 1턴 → count-1; count=0 → GRAK_SKILLS[skillIndex] 발동 → reset/cycle
  - GRAK_SKILLS 3스킬: 낙석주의(방해블록2개생성)/대지의울림(전체1500dmg)/속성잠금(red잠금2턴)
  - 광폭화: HP≤30% → maxCount 2로 감소, isEnraged=true, 빨간 이펙트
  - 데미지: Σ(i=1..N){ levelAvg×636×typeM×bonus / sqrt(i) } - bossDef×0.05 (감소 수익 공식, 1/3 스케일)
  - 피버 버스트: Σ(i=1..N){ 636×typeM / sqrt(i) } 피버 종료 시 누적 블록으로 일괄 적용
  - 피버 중: 개별 스트로크 데미지 0, 블록 feverBlocksRef에 누적; 피버 종료 후 일괄 데미지
  - 보스공격: MAX(atk×0.1, atk-allyDef) 랜덤 아군에게
  - Giant formation: chain≥6→2×2, chain≥12→3×3; 탭으로 폭발, 거대블록 색상=생성 아군의 원소색
  - 속성잠금: lockedColors 배열; 잠긴 색상 블록은 연결 불가
  - 1턴=1한붓그리기; STROKES_PER_TURN 제거
  - useAllySkill(allyIdx) — 단일 파라미터 (allyIdx만)
  - GRID_COLS=6, GRID_ROWS=5; FEVER_MAX=100
- **Components**:
  - `BattleArea.tsx` — 보스 HP바, 픽셀아트 신호등(3구, 카운트별 초록→주황→빨강), 다음스킬 예고(fontSize 11/lineHeight 15), 광폭화 붉은 깜빡임, 적군 정보 버튼(보라색 #5C3AED), 모달(3스킬 순환표)
  - `PuzzleGrid.tsx` — 5색 블록 렌더링, obstacle1(보스썸네일+HP수), obstacle2(어두운 돌), GiantBlockOverlay(원소색상별: fire=#FF4B7E/water=#2BC5E8/wind=#3DCCA8/light=#FFD03A), giant_part 투명 셀, 속성잠금, BOSS/ACTION 페이즈 dim, FeverGauge 항상-테두리
  - `AllyStrip.tsx` — 3속성(fire/water/wind), 액티브 ally만 WaterFill 게이지, 오른쪽 세로 스킬게이지 바(7px, 아래서위로, 100%=황금색), 거대블록 스킬 아이콘(⭐), "남은 턴 N" 텍스트, 1스킬모달
  - `PixelBoss.tsx` — 8 pixel-art boss 변형 (bossType=0 고정으로 그락)
  - `AttackEffect.tsx` — 아군→보스 투사체 애니메이션
  - `FeverEffect.tsx` — 전체화면 피버 오버레이

### Design
- White/bright theme (#F8F9FF, #FFFFFF backgrounds)
- Block palette v2: red #FF4B7E, blue #2BC5E8, green #3DCCA8, yellow #FFD03A, pink #FF8EC7 (purple/rainbow 제거)
- Block face: 레벨 숫자 + 속성 이모지 (🔥/💧/🌀/⚡/💊)
- Block break: 12 particles + shockwave ring + center flash
- Giant blocks: 절대위치 오버레이, 팝인 애니메이션, 펄스 글로우, "탭으로 발동!" 텍스트
- Ally portraits with element-colored border frames and corner bracket accents
- BossCountDisplay: maxCount 빨간 원 + 다음스킬 이름/설명 카드
- Enrage overlay: boss sprite 위 붉은 반투명 깜빡임
- dungeon-move: TILE_W=168, TILE_H=168, bright white #FAFBFF bg, PanResponder map panning, zoom ±0.15 (0.3x–1.5x)
- AudioManager: 합성 Web Audio API BGM (expo-av MP3 미사용)
- All UI strings in Korean
