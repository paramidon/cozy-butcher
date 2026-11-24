# Burger truck prologue — part 1: game state foundation

- Plan: `plans/2026-11-24-burger-truck-prologue/plan-1/` · slug: `burger-truck-prologue-p1` · tracking branch: `plan/burger-truck-prologue-p1` · created 2026-11-24 · base: 0ba242a · planned 2026-11-24 16:14 – 2026-11-24 16:20
- Index: `plans/2026-11-24-burger-truck-prologue/index.md` part 1
- Re-plans: none
- Flow: autonomous · target: integration/burger-truck-prologue

## Features
A feature reaches the main branch only as a whole, when all its tasks are ✅ or ➖ and the user approved it after review.

| ID | Slug | Title | P | Tasks (wave) | Done when | Status | Waiting for | Branch | Merged |
|---|---|---|---|---|---|---|---|---|---|
| F1 | `game-state-foundation` | Reusable game state, content config and save recovery | P8 | A, B, C (1), D, E, F, G, H (2) | `npm run typecheck`, `npm test` (acceptance tests 1–9 of the solution, incl. `tests/integration/prologue-save.test.ts`) and `npm run build` green | 🔄 | wave 2 | `feat/burger-truck-prologue-p1/F1-game-state-foundation` | |

Merged: short hash of the merge commit into the main branch.

## Waves

| Wave | File | Tasks | Status |
|---|---|---|---|
| 1 | `waves/w01.md` | A, B (after A), C (after A) | ✅ |
| 2 | `waves/w02.md` | D, E (after D), F (after D), G (after D), H (after D, E, F, G) | 🔄 since 2026-11-24 16:27 |

## Tasks

| ID | Slug | Feature | Wave | Complexity | Status |
|---|---|---|---|---|---|
| A | `scaffold-core-contracts` | F1 | 1 | medium | ✅ |
| B | `content-validation` | F1 | 1 | medium | ✅ |
| C | `conditions-effects-engine` | F1 | 1 | medium | ✅ |
| D | `world-save-pipeline` | F1 | 2 | medium | 🔄 |
| E | `interaction-menu-system` | F1 | 2 | medium | 🔄 |
| F | `dialogue-progress-systems` | F1 | 2 | medium | 🔄 |
| G | `day-phase-cycle` | F1 | 2 | medium | 🔄 |
| H | `boot-shell-integration` | F1 | 2 | medium | 🔄 |

Files, prompts and dependencies are in the wave files. Branch names, statuses and their rules:
`wave-plan/layout.md` of the wave skills. Marks are committed on the tracking branch `plan/burger-truck-prologue-p1`
and reach the main branch with each feature merge.

## User problems

- P8 — Establish reusable state, configuration and save recovery for the prologue and later days → F1 · `solutions/P8-game-state-foundation.md`

## How to try

- F1 — open the game page: a debug panel shows "Day 1 · Утро", money 0, Мясо 10, Булочки 10; press "Next phase" four times → "Day 2 · Утро"; reload the page → still day 2; "Reset save" → day 1 again; before: the repository had no runnable game at all.

## Known test failures before start

- none — the repository has no package manifest or tests at `0ba242a` (checked in the integration worktree).

## Assumptions

- Stack: TypeScript (strict) + Vite + Vitest, no game engine; the core is DOM-free and tested headless. Part 2 renders with DOM and Canvas 2D on top of it.
- Saves: one autosave slot in `localStorage` (`cozy-butcher.save`), written after every commit; a corrupt save is kept under `cozy-butcher.save.broken` and a new game starts with a notice.
- Story content (prologue dialogue, stations, NPCs) is part 2; part 1 ships only base resources, the four phases and the sales-target setting in `src/content/game.json`, plus a full test fixture that exercises every system.
- The debug panel is a developer tool with English labels; player-facing strings in content stay in Russian (index assumption).
- Old saves stay loadable when later parts add content: missing items are filled with their initial values; unknown ids reject the save.
