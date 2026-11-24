# F1 · Reusable game state, content config and save recovery

- Branch: `feat/burger-truck-prologue-p1/F1-game-state-foundation` · worktree: `D:/Documents/cozy-butcher.worktrees/burger-truck-prologue-p1-F1`

## Tasks

- A (wave 1) — The project now builds and tests as a TypeScript/Vite/Vitest project, with the shared game type contract, a working event bus and a complete sample content fixture.
- B (wave 1) — The game now loads and validates its data-driven content and rejects bad content with a precise error path; the base content ships as `game.json`.
- C (wave 1) — The game now has a pure rules engine that evaluates conditions and applies effects all-or-nothing to a copy of the state, and builds the initial state from content.

## How to test

Tasks A–C have nothing to try by hand (no `Try:` lines).
