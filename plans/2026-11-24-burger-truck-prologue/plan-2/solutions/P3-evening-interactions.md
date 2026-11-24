# P3. Explore and interact with the evening population
User problem: P3 — free movement in the evening, state-dependent context menus for NPCs, cartoon attack, carrying to the truck and abstract conversion into meat → feature F2

## Cause

No NPCs, evening actions or truck drop point exist. F1 delivers movement, the context menu
(`mountGameView`, `src/ui/game-view.ts`) and the layout rules (`solutions/P1-first-shift-kitchen.md`, "Algorithm",
visibleEntities). The interaction core already chooses actions by entity state (`src/systems/interactions.ts:19`).

## Approach

Pure content, no new code: five NPC entity defs share the generic actions (attack, inspect, loot, carry, process,
which act on `$target`) and each has its own talk and meat-question actions, because a dialogue id cannot depend on
the target. State drives the menu: `alive` → `down` → `looted` → `cargo` → `processed`. Carrying moves the NPC to
location `truck`; the layout puts moved entities at the truck drop point next to the grinder, where the conversion
action runs. Processing moves it `offstage`: it never shows again and has no actions, so it cannot yield meat twice.

## Content (exact, `src/content/game.json` additions)

NPCs (instance id = def id suffix; def `npc_<id>`, kind `npc`, name; location `street`; initialState `alive`; the
meat answer is the user's words verbatim):

| instance | name | talk line | meat answer |
|---|---|---|---|
| `passerby` | Прохожий | Прекрасный вечер для прогулки, правда? | Попробуйте в супермаркете. |
| `granny` | Бабушка с сумкой | Ох, внучек, ноги уже не те, а гулять люблю. | Мясная лавка уже закрылась. |
| `clerk` | Офисный работник | Наконец-то конец рабочего дня! | А у вас разве нет поставщика? |
| `student` | Студент | Сессия скоро… Но сегодня я отдыхаю! | Извините, я вегетарианец. |
| `jogger` | Бегунья | Ещё два круга по району — и домой! | Это ваш фургончик? Завтра обязательно зайду! |

Dialogues per NPC, once false, speaker = the NPC name, onEnd []: `<id>_talk` (the talk line), `<id>_meat` (the meat
answer).

States of every `npc_<id>` def: `alive` → [`talk_<id>`, `ask_meat_<id>`, `attack`] · `down` → [`inspect`, `loot`,
`carry`] · `looted` → [`inspect`, `carry`] · `cargo` → [`process`] · `processed` → [].

Actions:

| id | label | requires | effects |
|---|---|---|---|
| `talk_<id>` (5) | Поговорить | — | startDialogue `<id>_talk` |
| `ask_meat_<id>` (5) | Спросить, где достать мясо | — | startDialogue `<id>_meat` |
| `attack` | Атаковать | phase `evening` | setEntityState `$target` `down`; notify info "Бдыщ! Кто-то прилёг отдохнуть и видит звёздочки." |
| `inspect` | Осмотреть | — | notify info "Крепко спит. Над головой кружатся звёздочки." |
| `loot` | Забрать игровые ценности | — | addMoney 3; setEntityState `$target` `looted`; notify success "+3 ₽ и скидочный купон." |
| `carry` | Перенести в фургон | — | setEntityState `$target` `cargo`; setEntityLocation `$target` `truck` |
| `process` | Отправить в мясорубку | — | setEntityState `$target` `processed`; setEntityLocation `$target` `offstage`; addResource `meat` 5; emit `meatProcessed` payload {`source`: `local`} |

## Layout (`src/content/scene.json` additions)

`drops.truck` = (200, 260) — inside the truck, below the grinder (170, 170), within reach 90 of it.
Instances, all with `visibleIn: ["evening"]` and `stateIcons` `{ "down": "😵", "looted": "😵", "cargo": "📦" }`:
`passerby` (660, 120) 🚶 · `granny` (820, 140) 👵 · `clerk` (700, 280) 👔 · `student` (860, 320) 🎒 ·
`jogger` (740, 440) 🏃‍♀️.

## Algorithm

Menu for an NPC = `getActions` of its current state; Cancel is always appended by the core. A `cargo` NPC is moved, so
`visibleEntities` shows it at the truck drop point in every phase. `process` is one transaction: the state, location,
meat and event change together or not at all (`World.transact`, `src/core/world.ts:22`), so a reload never sees half
a conversion.

## Limits

- NPCs do not move, respawn or react; part 3 decides what happens on later evenings.
- Attack is available only in the evening (requires phase `evening`); NPCs are visible only then at home.
- No hint system (P4).

## Acceptance tests

`tests/integration/evening-flow.test.ts` (from `playFirstShift` + closing dialogue, `tests/helpers/play.ts`):
1. `getActions(world, 'granny')` labels = ["Поговорить", "Спросить, где достать мясо", "Атаковать", "Отмена"];
   `ask_meat_granny` starts `granny_meat` whose one line is "Мясная лавка уже закрылась.".
2. attack → state `down`, labels ["Осмотреть", "Забрать игровые ценности", "Перенести в фургон", "Отмена"]; loot →
   money +3, `looted`, labels without loot; `loot` again → `InteractionError`.
3. carry → `cargo`, location `truck`; `visibleEntities` shows it at (200, 260); process → meat 0 → 5, state
   `processed`, location `offstage`; `getActions` = only "Отмена"; `performAction(..., 'process')` again →
   `InteractionError`, meat stays 5.
4. A second NPC processed → meat 10.
5. Reload via `loadGame` after carry: still `cargo` at `truck`; after process: still `processed`, meat unchanged.
6. `validateLayout(scene.json, game.json)` passes.
