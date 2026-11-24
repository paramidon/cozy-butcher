# Cozy Butcher

Cozy Butcher is a single-player browser game written in TypeScript (strict) with Vite and Vitest, without a game
engine. This repository currently holds the game-state foundation: a headless core, the generic game systems,
autosave with save recovery, and a developer debug panel that lets you drive the game by hand.

## Commands

- `npm run dev` - start the Vite dev server.
- `npm test` - run the Vitest suite.
- `npm run typecheck` - type-check `src` and `tests` with `tsc --noEmit`.
- `npm run build` - type-check and build for production.

## Folder layout

- `src/core` - types, event bus, content validation, rules (conditions and effects), the world commit pipeline, saves.
- `src/systems` - generic systems built on the world: interactions, dialogue, progress, phases.
- `src/content` - game content as JSON (`game.json`).
- `src/ui` - the developer debug panel (not player UI).
- `src/game.ts`, `src/main.ts` - game assembly (autosave, reset) and the browser entry point.
- `tests` - unit tests, fixtures and the save/restore integration test.

## Content-driven design

The systems are generic: they know resources, entities with states, actions, conditions, effects, dialogues,
quests, achievements, triggers and phases, but never a concrete story. The story lives in `src/content/*.json` and
is validated at load. Every change goes through a single atomic `World.commit`, and a save is written only after a
commit, so a save never holds half an action and a reload restores exactly the last committed state.
