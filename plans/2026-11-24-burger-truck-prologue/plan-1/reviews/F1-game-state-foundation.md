# F1 · Reusable game state, content config and save recovery

- Branch: `feat/burger-truck-prologue-p1/F1-game-state-foundation` · worktree: `D:/Documents/cozy-butcher.worktrees/burger-truck-prologue-p1-F1`
- 👀 review since 2026-11-24 16:32
- Merged 2026-11-24 16:33 into `integration/burger-truck-prologue` `b718629`, auto-approved

## Essence

The repository goes from having no runnable game to a TypeScript/Vite project with a content-driven game core (rules, atomic commits, interactions, dialogue, quests, day phases), autosave with corrupt-save recovery, and a developer debug panel.

## How to test

1. Open the game page → a debug panel shows "Day 1 · Утро", money 0, Мясо 10, Булочки 10.
2. Press "Next phase" four times → "Day 2 · Утро".
3. Reload the page → still Day 2.
4. Press "Reset save" → Day 1 again.

## Worth a look

- Task D also validates save fields beyond the plan's list (version, flags, settings, notifications, `nextSeq`) and rejects a save entity whose `def` differs from content.
- Task H's `reset()` removes the stored save before committing the initial state; the final stored save is the same.
- `src/ui/debug-panel.ts` starts with `/// <reference types="vite/client" />` so `tsc` accepts the CSS import.
- The manual browser check was not run by any task; the four-phase cycle with the real `game.json` is covered only by the fixture-based tests.
- Assumptions from the README: stack TypeScript + Vite + Vitest; one autosave slot `cozy-butcher.save`; corrupt saves kept under `cozy-butcher.save.broken`; story content is part 2.

## Tasks

- A (wave 1) — The project now builds and tests as a TypeScript/Vite/Vitest project, with the shared game type contract, a working event bus and a complete sample content fixture.
- B (wave 1) — The game now loads and validates its data-driven content and rejects bad content with a precise error path; the base content ships as `game.json`.
- C (wave 1) — The game now has a pure rules engine that evaluates conditions and applies effects all-or-nothing to a copy of the state, and builds the initial state from content.
- D (wave 2) — Every game change now goes through one all-or-nothing commit step, which runs one-time triggers and quest completion. Saves are validated against the game content, and content added after a save was written is filled in on load.
- E (wave 2) — Any NPC, equipment or object now gets a context menu whose actions follow its current state, with a Cancel item last. Unavailable or disabled actions are rejected and change nothing.
- F (wave 2) — Added the dialogue runner (start, advance, current line, once-only, onEnd effects) and the read/dismiss API for quests, achievements and pending notifications.
- G (wave 2) — The game now has a configurable day cycle: morning, day, evening and night advance in order, a phase can be blocked by an open dialogue or an unmet condition, and night rolls over to the next day's morning.
- H (wave 2) — The game now starts from a saved or fresh state, autosaves after every change, and recovers from a corrupt save by keeping the bad text under a ".broken" key. A developer debug panel drives phases, actions, dialogue, notifications and reset.

## Check

`npm run typecheck`, `npm test` (64 tests) and `npm run build` green in the feature worktree after merging `integration/burger-truck-prologue`; no known failures.
