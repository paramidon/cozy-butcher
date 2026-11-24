# F1 · Playable first shift: tutorial, service and closing conversation

- Branch: `feat/burger-truck-prologue-p2/F1-first-shift-tutorial` · worktree: `D:/Documents/cozy-butcher.worktrees/burger-truck-prologue-p2-F1`
- Waiting for open entries I1–I4 (all tasks done, check green); not offered for merge until they are resolved or accepted

## Tasks

- A (wave 1) — Added a pure scene model: layout validation, which entities are visible where, player movement and interaction reach, plus the first-shift layout in `scene.json`.
- B (wave 1) — Day 1 content: stations, cooking chain, three customers, tutorial quests, the boss's welcome and closing conversations and the quest "Найти поставщика"; a new game now emits `newGame`.
- C (wave 1) — HUD, dialogue box and toast widgets plus the whole game stylesheet.
- D (wave 1) — The game now opens in a playable scene view (movement, menus, HUD, dialogue, toasts); `?debug` adds the debug panel.

## How to test

- A: none
- B: Start a new game, advance the welcome → three boss lines, then the quest "Загляните в холодильник и проверьте запасы."; serve all three customers and close the truck → the five-line closing conversation, the boss leaves, "Найти поставщика" starts.
- C: none
- D: Open the game → welcome dialogue, Space/Enter steps through; walk to the fridge, press E → menu "Проверить запасы" / "Отмена"; far from a station → toast "Подойдите ближе"; `/?debug` shows the debug panel.

## Worth a look

- I1: plan flag ids renamed to snake_case because the validator rejects camelCase.
- I2: the plan's movePlayer acceptance numbers contradict its dt clamp.
- I3, I4: look and animation loop never seen in a real browser.

## Check

`npm run typecheck`, `npm test` (87 tests) and `npm run build` green in the feature worktree; `integration/burger-truck-prologue` already merged in.
