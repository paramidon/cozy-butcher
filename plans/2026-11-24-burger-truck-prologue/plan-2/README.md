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

## Resume from the branch audit

The index start is `/wave-auto plans/2026-11-24-burger-truck-prologue/index.md`. Implementation and verification begin when the user sends the index start as a separate message. The first unit of work is the part 2 re-plan on this tracking branch. Wave 1 ran on F1. Wave 2 needs F1 merged, wave 3 needs F2 merged, and the part 3 planner needs all of part 2 on `integration/burger-truck-prologue`. When scheduling the repairs, put the runnable F1 work ahead of the dependent evening and reward waves in the navigator's queue. Keep the wave 1 execution record.

Local heads and the heads advertised by `origin` agreed at the audit on 2026-11-29. Counts below compare commit history with `integration/burger-truck-prologue` using `git rev-list --left-right --count`.

| Local and origin branch | Tip | Integration only / branch only | What the next run can use |
|---|---|---|---|
| `main` | `0ba242a` | 26 / 0 | Original index and part numbering |
| `feat/burger-truck-prologue-p1/F1-game-state-foundation` | `bfaec1c` | 11 / 0 | P8 state, rules, saves and tests already integrated via `b718629` |
| `plan/burger-truck-prologue-p1` | `90e5f7d` | 18 / 0 | Part 1 review and merge record |
| `integration/burger-truck-prologue` | `6f4244d` | 0 / 0 | Part 1 and the original part 2 plan |
| `plan/burger-truck-prologue-p2` | `d69af9b` | 1 / 3 | Wave 1 status and I1–I4, before this audit |
| `feat/burger-truck-prologue-p2/F1-first-shift-tutorial` | `0042e7f` | 0 / 7 | Existing F1 feature head for repair and review |
| `codex/coocking-ideas` | `68a66b4` | 0 / 8 | One mixed commit whose parent is `0042e7f` |

### Part 2 transfer by task

Inspect the [donor diff](https://github.com/paramidon/cozy-butcher/commit/68a66b4ba9487f5ff558c364889578f325b9c43f) by path with `git diff 0042e7f 68a66b4 -- <path>`. Apply individual content entries, UI hunks and matching assertions in the owning task on its feature branch. The JSON diff spans both parts. Each feature must work against its own dependencies and pass its own review.

| Feature and tasks | Reuse | Acceptance still to establish |
|---|---|---|
| F1 / A–D (P1–P2) | Continue at `0042e7f`. A has the scene model, B has the tutorial, three paying guests and the five-line closing dialogue, C has the HUD/dialogue/toasts, D mounts the interactive view. Keep `tests/helpers/play.ts`, `first-shift.test.ts`, `scene-model.test.ts`, `widgets.test.ts` and `game-view.test.ts`. | Reconcile flags and the frame clamp (I1–I2). Verify appearance and held-key movement in a real browser (I3–I4). See I5 for the donor grinder and its cancellation test. Wave 1 recorded 87 passing tests at this head. |
| F2 / E, F (P3–P4) | E can reuse the five park residents, replies, loot, carry, icons and atomic conversion in `game.json` and `scene.json`. F can extract the cargo reload and rejected second processing from `return-shift.test.ts`. | Reconcile IDs, placement, event and discovery rules (I6–I7). Check all menus including Cancel, one loot per NPC, two distinct conversions, reload at cargo and processed, and the neutral evening tone. |
| F3 / G, H (P5) | H can reuse the achievement definition, quest reward and single-achievement assertion. G can build on F1's `toasts.ts` and HUD resource chips. | Add the missing once-only source event response, ordered notices, chimes and inventory pulse (I8). Exercise the same object, a different object and reload between conversions. |

### Handoff to the part 3 planner (P6–P7)

Use the pinned [return-shift integration test](https://github.com/paramidon/cozy-butcher/blob/68a66b4ba9487f5ff558c364889578f325b9c43f/tests/integration/return-shift.test.ts) as a sequence of actions and assertions. It exercises the systems API and renders the HUD in jsdom. Its legacy-save case deletes fields from a save made with donor content. The following paths all refer to the same donor revision.

| Area | Implementation and test evidence | Acceptance to add in part 3 |
|---|---|---|
| Day 2 sunrise | `day_two_sunrise` applies `multiplySetting` ×1.2 once and starts `sunrise`. Line zero renders the title card and subtitle. The donor test asserts the dialogue ID and target 12. [src/content/game.json](https://github.com/paramidon/cozy-butcher/blob/68a66b4ba9487f5ff558c364889578f325b9c43f/src/content/game.json), [src/ui/dialogue-box.ts](https://github.com/paramidon/cozy-butcher/blob/68a66b4ba9487f5ff558c364889578f325b9c43f/src/ui/dialogue-box.ts), [src/ui/game.css](https://github.com/paramidon/cozy-butcher/blob/68a66b4ba9487f5ff558c364889578f325b9c43f/src/ui/game.css) | Show DAY 2 / Business as Usual / Another beautiful day!, sunrise and cheerful music. Follow with the boss's stock check. Reload on the card and mid-dialogue. Preserve line, target 10 → 12 and the single transition. Check the presentation and sound in the browser. |
| Till, orders and write-offs | `incrementSetting`, `settingAtLeast`, `any` and `writeOff` implement daily revenue, quota and closing stock. The test takes a 7 ₽ extra and a 5 ₽ classic order, closes with revenue 12 and sold 2, and writes off one leftover burger. Compare ticket UI and both runner-present/runner-absent cases. [src/core/types.ts](https://github.com/paramidon/cozy-butcher/blob/68a66b4ba9487f5ff558c364889578f325b9c43f/src/core/types.ts), [src/core/content.ts](https://github.com/paramidon/cozy-butcher/blob/68a66b4ba9487f5ff558c364889578f325b9c43f/src/core/content.ts), [src/core/rules.ts](https://github.com/paramidon/cozy-butcher/blob/68a66b4ba9487f5ff558c364889578f325b9c43f/src/core/rules.ts), [src/ui/hud.ts](https://github.com/paramidon/cozy-butcher/blob/68a66b4ba9487f5ff558c364889578f325b9c43f/src/ui/hud.ts), [src/ui/game-view.ts](https://github.com/paramidon/cozy-butcher/blob/68a66b4ba9487f5ff558c364889578f325b9c43f/src/ui/game-view.ts) | Keep prices, quantities and gates consistent with content. Test closing below/at quota, reload before collecting payment and after closing, with no double payment or write-off. Preserve day 1's three-guest close rule. |
| Repeat cycle and recovery | `open_new_shift` resets counters and guests and replenishes ingredients. The later-evening delivery and phase gates provide stock for another day. The donor test reaches day 3 with target 12 and fresh counters. Its grinder inspection and runner promise are donor-specific, separate from the four-phase contract. [src/content/game.json](https://github.com/paramidon/cozy-butcher/blob/68a66b4ba9487f5ff558c364889578f325b9c43f/src/content/game.json), [src/core/save.ts](https://github.com/paramidon/cozy-butcher/blob/68a66b4ba9487f5ff558c364889578f325b9c43f/src/core/save.ts), [tests/integration/return-shift.test.ts](https://github.com/paramidon/cozy-butcher/blob/68a66b4ba9487f5ff558c364889578f325b9c43f/tests/integration/return-shift.test.ts) | Prove morning → service → evening → night → playable morning on day 3, with a usable station and eligible stock. Scope the P4 tone test to discovery so it allows the day 2 sunrise. Keep the 3-meat/paid-delivery rule with recurring days if used. The first evening unlocks on the supplier quest. |

### Acceptance for the future integration run

1. On a fresh save, play through all kitchen objectives using the normal browser entry point. Serve and collect from three guests, close with 15 ₽, finish the boss dialogue, and reach free evening exploration with the supplier quest active.
2. In the park, inspect the available actions before and after a state change. Carry and process one NPC. Meat rises from 0 to 5, the quest completes, and the source notice and Entrepreneurial Spirit appear once. Reload, try the same NPC again, then process a different NPC. Meat reaches 10, with one achievement and no second set of notices.
3. End the evening, verify the three English lines and 20% increase, run day 2 through service, closing, evening and night. On day 3 verify morning controls, stock and the target of 12. The tutorial, first closing dialogue, title card and first-conversion reward must each retain their one-time state.
4. Capture genuine v1 `cozy-butcher.save` payloads from `0042e7f` during service (one paid guest), during `boss_closing`, and just after it. Load them through `createGame` with the integrated content. Expect the original phase, inventory, money, guest states, dialogue cursor or active quest, new park defaults and no recovery notice. Reconstruct till totals from the paid guests (1/5 ₽ or 3/15 ₽), then reload again and continue. On new saves also reload after carry, first conversion, sunrise, day 2 payment/closing and overnight rollover. Check that reload preserves progress and never grants an extra reward.
5. Run `npm run typecheck`, `npm test` and `npm run build` on the assembled integration tip. Play the complete route to day 3 in a real browser with keys, clicks and page reloads. Record the tested commit, browser, exact outcomes and any failures in the wave execution/review. Deliver `integration/burger-truck-prologue` for the user's review before merging to `main`.
