# Burger truck prologue — part 2: first shift, evening and first replenishment

- Plan: `plans/2026-11-24-burger-truck-prologue/plan-2/` · slug: `burger-truck-prologue-p2` · tracking branch: `plan/burger-truck-prologue-p2` · created 2026-11-24 · base: aa60e10 · planned 2026-11-24 16:33 – 2026-11-24 16:42
- Index: `plans/2026-11-24-burger-truck-prologue/index.md` part 2
- Re-plans: none
- Flow: autonomous · target: integration/burger-truck-prologue

## Features
A feature reaches the main branch only as a whole, when all its tasks are ✅ or ➖ and the user approved it after review.

| ID | Slug | Title | P | Tasks (wave) | Done when | Status | Waiting for | Branch | Merged |
|---|---|---|---|---|---|---|---|---|---|
| F1 | `first-shift-tutorial` | Playable first shift: tutorial, service and closing conversation | P1, P2 | A, B, C, D (1) | `npm run typecheck`, `npm test` (P1 acceptance 1–4, P2 acceptance) and `npm run build` green | ⚠️ blocked I1, I2, I3, I4 | I1, I2, I3, I4 | `feat/burger-truck-prologue-p2/F1-first-shift-tutorial` | |
| F2 | `evening-exploration` | Evening exploration with state-dependent NPC menus and conversion | P3, P4 | E, F (2) | the same check green, incl. `tests/integration/evening-flow.test.ts` and `tests/content/discovery-tone.test.ts` | ⬜ | wave 2 | | |
| F3 | `first-replenishment-feedback` | First replenishment: notices, quest completion, achievement, chimes | P5 | G, H (3) | the same check green, incl. `tests/ui/feedback.test.ts` and `tests/integration/first-replenishment.test.ts` | ⬜ | wave 3 | | |

Merged: short hash of the merge commit into the main branch.

## Waves

| Wave | File | Tasks | Status |
|---|---|---|---|
| 1 | `waves/w01.md` | A, B, C, D (after A, B, C) | ⚠️ done, open problems I1, I2, I3, I4 |
| 2 | `waves/w02.md` | E, F (after E) | ⬜ |
| 3 | `waves/w03.md` | G, H | ⬜ |

## Tasks

| ID | Slug | Feature | Wave | Complexity | Status |
|---|---|---|---|---|---|
| A | `scene-layout-model` | F1 | 1 | medium | ⚠️ I2 |
| B | `first-shift-content` | F1 | 1 | medium | ⚠️ I1 |
| C | `hud-dialogue-toasts` | F1 | 1 | medium | ⚠️ I3 |
| D | `game-view-wiring` | F1 | 1 | medium | ⚠️ I4 |
| E | `evening-npc-content` | F2 | 2 | medium | ⬜ |
| F | `evening-flow-test` | F2 | 2 | medium | ⬜ |
| G | `feedback-chimes-pulse` | F3 | 3 | medium | ⬜ |
| H | `first-replenishment-rewards` | F3 | 3 | medium | ⬜ |

Files, prompts and dependencies are in the wave files. Branch names, statuses and their rules:
`wave-plan/layout.md` of the wave skills. Marks are committed on the tracking branch `plan/burger-truck-prologue-p2`
and reach the main branch with each feature merge.

## User problems

- P1 — Learn every food station and serve paying customers on day 1 → F1 · `solutions/P1-first-shift-kitchen.md`
- P2 — Closing the truck plays the boss conversation once; the boss leaves; quest "Найти поставщика" starts → F1 · `solutions/P2-closing-boss-quest.md`
- P3 — Free evening exploration with state-dependent NPC menus, cartoon attack, carrying and abstract conversion → F2 · `solutions/P3-evening-interactions.md`
- P4 — The player discovers the link between evening actions and stock on their own → F2 · `solutions/lite.md` (low)
- P5 — The first conversion shows the new-source notice, meat update, quest completion and achievement once per save → F3 · `solutions/P5-first-replenishment-feedback.md`

## How to try

- F1 — open the game page (new save): the boss greets you; walk with arrows/WASD to the fridge, click it → "Проверить запасы"; follow the objectives (grinder, grill, cutting board), press "Открыть фургон", serve the three customers at the window, take payment, press "Закрыть фургон" → the boss's five-line closing conversation, he disappears, objective "Найти поставщика"; reload mid-way → you continue where you were; before: only a debug panel.
- F2 — after the closing conversation walk to the street: five passers-by; "Спросить, где достать мясо" gives answers like "Извините, я вегетарианец."; "Атаковать" → 😵 with a new menu (Осмотреть / Забрать игровые ценности / Перенести в фургон); carried → 📦 next to the grinder → "Отправить в мясорубку" → Мясо 0 → 5, the NPC is gone and cannot be processed again; before: the evening had no one to meet.
- F3 — the first conversion shows three toasts in order (new source, "Задание выполнено: Найти поставщика", gold "Entrepreneurial Spirit") with chimes, and the Мясо chip pulses; a second conversion only adds meat; "Закончить вечер" becomes available; before: meat changed silently.

## Known test failures before start

- none — 64 tests green at `aa60e10` on `integration/burger-truck-prologue` (checked in the integration worktree).

## Assumptions

- All three features are content in `src/content/game.json` + `src/content/scene.json` plus a generic DOM UI; the part 1 core gets one change only: a new game emits the custom event `newGame` (`src/game.ts`).
- The tutorial is a chain of quests shown as objectives; it ends at truck closure (index clarification).
- Day 1 has exactly 3 customers and 3 meat, so the meat runs out at closure as the boss says; price 5 ₽ per burger. Part 1's debug panel "Мясо 10" becomes "Мясо 3".
- The player position is UI-only and not saved; a reload starts the player at the truck.
- The view is DOM with emoji icons (no art assets) in a 960×540 scene; the debug panel stays reachable with `?debug`.
- Evening cannot end until "Найти поставщика" is completed; later evenings, respawn and day 2 are part 3.
- Conversion yields 5 meat per NPC; loot gives 3 ₽.
- Sounds are synthesised Web Audio chimes; the game has no music (so no music change in the evening).
- Assumed (autonomous, not asked) · F2: which five NPCs give the five meat answers → one invented neutral NPC per answer (passer-by, granny, office worker, student, jogger); not chosen: fewer NPCs with random answers.
- Assumed (autonomous, not asked) · F2: "Перенести в фургон" → the NPC is moved instantly to the truck drop point; not chosen: the player physically carries it.
- Assumed (autonomous, not asked) · F2: idle hints (P4 "при необходимости") → none, as the index clarification says; not chosen: a timed hint system.
