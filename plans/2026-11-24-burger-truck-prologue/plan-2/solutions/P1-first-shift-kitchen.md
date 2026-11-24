# P1. Teach the kitchen and complete the first service
User problem: P1 — learn every food station and serve paying customers on day 1 → feature F1

## Cause

Part 1 shipped a data-driven core (`src/core/types.ts`, `src/core/world.ts`, `src/systems/*.ts`) and only a debug
panel (`src/ui/debug-panel.ts:9`). `src/content/game.json` has two resources and no stations, customers, quests or
dialogues. There is no player view: no scene, movement, context menu, HUD or dialogue box.

## Approach

Everything story-specific is content in `src/content/game.json` (validated by `validateContent`,
`src/core/content.ts:251`); everything visual is a generic UI layer that renders any content plus a layout file
`src/content/scene.json`. No new effect or condition types: the core stays as part 1 built it.

- Stations, the boss and customers are entities; cooking, ordering, serving and payment are actions
  (`performAction`, `src/systems/interactions.ts:44`).
- The tutorial is a chain of quests: each quest's `completeWhen` is the step's goal and its `onComplete` starts the
  next one. The HUD's objective list (active quests) is the tutorial hint. Why not a separate tutorial system: quests
  already persist, complete once and are shown; a second system would duplicate them.
- A new game emits the custom event `newGame` (one change in `src/game.ts`), a once-trigger starts the welcome
  dialogue. Why not start it from the UI: the UI would hard-code a story id.
- The UI is DOM (absolutely positioned elements in a fixed 960×540 scene), not Canvas: jsdom can test it, and emoji
  icons give a cheerful look without assets.

## Content (exact, `src/content/game.json`)

Keep `phases` ids, `dayStartPhase`, `startMoney: 0`, `settings: { "salesTarget": 10 }`.

Resources (`id` "name" initial): `meat` "Мясо" 3 · `mince` "Фарш" 0 · `patty` "Котлеты" 0 · `bun` "Булочки" 3 ·
`tomato` "Помидоры" 2 · `tomato_slices` "Ломтики помидора" 0 · `burger` "Бургеры" 0.
Meat 3 = exactly three burgers for three customers, so the meat runs out at closure, as the boss says.

Strings: `cancel` "Отмена", `phase.advance.morning` "Открыть фургон", `phase.advance.day` "Закрыть фургон",
`phase.advance.evening` "Закончить вечер", `phase.advance.night` "Лечь спать", `dialogue.next` "Далее",
`dialogue.end` "Закончить", `hint.tooFar` "Подойдите ближе", `hud.day` "День", `hud.objectives` "Задания".

Actions (`id` "label": requires → effects; `$target` = the entity acted on):

| id | label | requires | effects |
|---|---|---|---|
| `check_stock` | Проверить запасы | — | setFlag `stockChecked` true; notify info "Всё на месте! Запасы видны на панели слева." |
| `grind_meat` | Перемолоть мясо | meat ≥ 1 | meat −1; mince +1 |
| `grill_patty` | Пожарить котлету | mince ≥ 1 | mince −1; patty +1 |
| `slice_tomato` | Нарезать помидор | tomato ≥ 1 | tomato −1; tomato_slices +2 |
| `assemble_burger` | Собрать бургер | bun ≥ 1, patty ≥ 1, tomato_slices ≥ 1 | bun −1; patty −1; tomato_slices −1; burger +1 |
| `take_order` | Принять заказ | phase `day` | setEntityState `$target` `ordered`; setFlag `orderTaken` true |
| `serve_order` | Отдать бургер | burger ≥ 1 | burger −1; setEntityState `$target` `served`; setFlag `orderServed` true |
| `take_payment` | Получить оплату | — | addMoney 5; setEntityState `$target` `paid`; setEntityLocation `$target` `offstage`; setFlag `paymentTaken` true; notify success "+5 ₽. Спасибо, приходите ещё!" |
| `talk_boss` | Поговорить | — | startDialogue `boss_chat` |

Entity defs (`id` "name" kind, initialState, states → actions): `fridge` "Холодильник" station, `idle` → [check_stock] ·
`grinder` "Мясорубка" station, `idle` → [grind_meat] · `grill` "Гриль" station, `idle` → [grill_patty] ·
`cutting_board` "Разделочная доска" station, `idle` → [slice_tomato] · `assembly_table` "Стол сборки" station,
`idle` → [assemble_burger] · `boss` "Начальник" npc, `present` → [talk_boss] · `customer` "Покупатель" customer,
`waiting` → [take_order], `ordered` → [serve_order], `served` → [take_payment], `paid` → [].

Instances (`id` def location): `fridge`, `grinder`, `grill`, `cutting_board`, `assembly_table`, `boss` (own defs) at
`truck`; `customer_1`, `customer_2`, `customer_3` (def `customer`) at `counter`.

Phases: `morning.advanceWhen` = [questStatus `tut_slice` completed]; `day.advanceWhen` = [entityState `customer_1`
`paid`, entityState `customer_2` `paid`, entityState `customer_3` `paid`]; `evening.advanceWhen` = [questStatus
`find_supplier` completed]; `night` unchanged. `onEnter` stays empty.

Quests (all `onComplete` = [startQuest <next>] unless noted; titles of tutorial quests are "Обучение"):

| id | goal | completeWhen | next |
|---|---|---|---|
| `tut_stock` | Загляните в холодильник и проверьте запасы. | flag stockChecked true | `tut_grind` |
| `tut_grind` | Перемелите мясо в мясорубке. | mince ≥ 1 | `tut_grill` |
| `tut_grill` | Пожарьте котлету на гриле. | patty ≥ 1 | `tut_slice` |
| `tut_slice` | Нарежьте помидор на разделочной доске. | tomato_slices ≥ 1 | `tut_open` |
| `tut_open` | Откройте фургон для покупателей. | phase day | `tut_order` |
| `tut_order` | Примите заказ у покупателя у окна. | flag orderTaken true | `tut_assemble` |
| `tut_assemble` | Соберите бургер: булочка, котлета, помидор. | burger ≥ 1 | `tut_serve` |
| `tut_serve` | Отдайте бургер покупателю. | flag orderServed true | `tut_pay` |
| `tut_pay` | Получите оплату. | flag paymentTaken true | `tut_close` |
| `tut_close` | Обслужите всех покупателей и закройте фургон. | phase evening | none (`onComplete` []) |

The P2 quest `find_supplier` and dialogues are in `solutions/P2-closing-boss-quest.md`.

Dialogues of P1 (speaker "Начальник"): `boss_welcome`, once true: "Доброе утро! Добро пожаловать в наш фургончик!",
"Сегодня твой первый день. Я всё покажу.", "Начни с холодильника — проверь, что у нас есть."; onEnd [startQuest
`tut_stock`]. `boss_chat`, once false: "Работаем, работаем! Покупатели ждут."; onEnd [].

Trigger `new_game_welcome`: on `custom`, when [eventPayload `name` = `newGame`], effects [startDialogue
`boss_welcome`], once true.

## API

`src/game.ts` — a new game announces itself (both on first start without a save and on `reset()`):

```ts
// in createGame, after the world is built and onCommit is attached:
if (state === null) world.transact([{ type: 'emit', name: 'newGame' }]);
// reset():
storage.remove(SAVE_KEY);
world.commit(createInitialState(content), [{ type: 'custom', payload: { name: 'newGame' } }]);
```

`src/ui/scene-model.ts` (pure, no DOM):

```ts
import type { Content, GameState } from '../core/types';
export const OFFSTAGE = 'offstage';
export interface Point { x: number; y: number }
export interface AreaLayout { id: string; label: string; x: number; y: number; w: number; h: number }
export interface InstanceLayout { x: number; y: number; icon: string; stateIcons?: Record<string, string>; visibleIn?: string[] }
export interface SceneLayout {
  size: { w: number; h: number }; reach: number; playerStart: Point; playerSpeed: number;
  areas: AreaLayout[]; drops: Record<string, Point>; instances: Record<string, InstanceLayout>;
}
export class LayoutError extends Error {}
export function validateLayout(raw: unknown, content: Content): SceneLayout;
export interface SceneEntity { id: string; name: string; icon: string; pos: Point }
export function visibleEntities(state: GameState, content: Content, layout: SceneLayout): SceneEntity[];
export function movePlayer(pos: Point, dir: Point, dt: number, layout: SceneLayout): Point;
export function inReach(a: Point, b: Point, reach: number): boolean;
export function nearestInReach(player: Point, entities: SceneEntity[], reach: number): SceneEntity | null;
```

`src/ui/hud.ts`, `src/ui/dialogue-box.ts`, `src/ui/toasts.ts` (DOM, each re-renders its own root fully):

```ts
export function renderHud(root: HTMLElement, world: World, onAdvance: () => void): void;
export function renderDialogue(root: HTMLElement, world: World, onNext: () => void): void;
export class Toasts {
  constructor(root: HTMLElement, world: World, opts?: { lifetimeMs?: number; setTimer?: (fn: () => void, ms: number) => unknown });
  sync(): void;              // shows every pending notification not shown yet
  flash(text: string): void; // a UI-only message (not in the save), same look, kind 'info'
}
```

`src/ui/game-view.ts`:

```ts
export interface GameView { step(dt: number): void; openMenu(entityId: string): void; destroy(): void }
export function mountGameView(root: HTMLElement, game: Game, layout: SceneLayout): GameView;
```

## Algorithm

**validateLayout:** `raw` must be an object with finite numbers in `size`, `reach > 0`, `playerStart`, `playerSpeed > 0`,
each area and each point; every id of `content.instances` has an entry in `instances` and every key of `instances` is a
content instance; `drops` has a point for every location named by a `setEntityLocation` effect in `content.actions`,
`content.dialogues[].onEnd`, `content.triggers[].effects`, `content.quests[].onComplete` and `content.phases[].onEnter`,
except `offstage`. Any violation → `LayoutError` whose message starts with the JSON path (`instances.grill.x`).

**visibleEntities:** for each `content.instances` entry in content order: `st = state.entities[id]`; skip when
`st.location === OFFSTAGE`; `L = layout.instances[id]`. At home (`st.location === inst.location`): skip when
`L.visibleIn` exists and does not include `state.phase`; `pos = {x: L.x, y: L.y}`. Moved elsewhere: always visible
(`visibleIn` is ignored), `pos = drops[st.location]` plus `{x: 44 * k, y: 0}` where `k` counts the earlier entities
(content order) at that same moved-to location. `icon = L.stateIcons?.[st.state] ?? L.icon`; `name` = the entity
def's `name`.

**movePlayer:** `len = hypot(dir.x, dir.y)`; `len === 0` → return `pos`; `dt = min(dt, 0.1)`;
`next = pos + dir / len * playerSpeed * dt`; clamp `x` to `[0, size.w]`, `y` to `[0, size.h]`.

**inReach:** `hypot(a.x - b.x, a.y - b.y) <= reach`. **nearestInReach:** the entity with the smallest distance among
those in reach; ties → the first in the list; none → `null`.

**HUD** (`renderHud`): line `"{strings['hud.day']} {day} · {phase name}"`; money `"₽ {money}"`; one chip per resource
in content order, `"{name}: {count}"`, attribute `data-resource="{id}"`; heading `strings['hud.objectives']` and one
item per active quest (`activeQuests`, `src/systems/progress.ts:8`), `"{title}: {goal}"`; the advance button with
label `strings['phase.advance.' + phase]`, omitted when that string is missing, `disabled = !canAdvance(world)`
(`src/systems/phases.ts:13`), click → `onAdvance`.

**Dialogue box** (`renderDialogue`): `currentDialogue(world)` (`src/systems/dialogue.ts:21`) null → root hidden
(`hidden = true`, empty). Else speaker, text, and one button `strings['dialogue.end']` when `isLast`, else
`strings['dialogue.next']`; click → `onNext`.

**Toasts:** `sync()` creates an element `.toast.toast-<kind>` for each `pendingNotifications(world)` seq not shown yet;
after `lifetimeMs` (default 4000) it calls `dismissNotification(world, seq)` (`src/systems/progress.ts:23`) and removes
the element. `flash(text)` shows a `.toast.toast-info` removed after `lifetimeMs`, nothing is committed.

**Game view:** builds `.scene` (`size` px, class `phase-<phase>` updated on every commit) with one `.area` per area
(label shown), one `button.entity` per visible entity (icon, `title` = name, `data-entity` = id, positioned at `pos`)
and `.player` (🧑‍🍳) at the player position (UI-only, starts at `playerStart`, not saved); beside it the HUD, dialogue
box, toasts and a context menu `.menu`. Input: arrows and WASD set `dir` while held; `step(dt)` moves the player with
`movePlayer` unless a dialogue is active or the menu is open; `mountGameView` drives `step` with
`requestAnimationFrame`. Click on an entity or `E` (nearest in reach) → `openMenu(id)`: if a dialogue is active,
nothing; not in reach → `toasts.flash(strings['hint.tooFar'])`; else the menu lists `getActions(world, id)`
(`src/systems/interactions.ts:28`), disabled ones greyed; a click calls `performAction` in try/catch (an error →
`toasts.flash(message)`) and closes the menu; Cancel and `Escape` close it. `Space`/`Enter` with an active dialogue →
`advanceDialogue`. The advance button → `advancePhase` in try/catch. `world.onCommit` → re-render HUD, entities,
dialogue box, `toasts.sync()`. On mount: one render and `toasts.sync()`.

`src/main.ts`: validate content and layout, `createGame`, `mountGameView` into `#app`; when `location.search`
contains `debug`, also mount the part 1 debug panel into a new element after `#app`.

Look: warm pastel palette (cream `#fff6e5` background, truck `#ffd6a5`, street `#cdeac0`, accents `#ff8fab`), rounded
corners, `.phase-evening` scene background `#ffd8be` (warm sunset, same palette). No dark or grim styles.

## Layout (`src/content/scene.json`, F1 part)

`size` 960×540, `reach` 90, `playerStart` (250, 300), `playerSpeed` 220. Areas: `truck` "Фургон" (40, 120, 420, 320) ·
`counter` "Окно выдачи" (460, 200, 120, 200) · `street` "Улица" (580, 40, 360, 460). `drops`: `{}` (F2 adds `truck`).
Instances: `fridge` (80, 170) 🧊 · `grinder` (170, 170) ⚙️ · `grill` (260, 170) 🔥 · `cutting_board` (350, 170) 🔪 ·
`assembly_table` (400, 300) 🍔 · `boss` (110, 380) 👨‍💼 · `customer_1` (520, 240) 🙂 · `customer_2` (520, 300) 😊 ·
`customer_3` (520, 360) 😄; customers have `visibleIn: ["day"]` and `stateIcons` `{ "ordered": "💬", "served": "💰" }`.

## Limits

- The player position is not saved; a reload puts the player at `playerStart`. Everything else comes from the save.
- `performAction` refuses while a dialogue is active; the menu does not open then.
- Day 2 customers, restocking and the night are part 3; nothing here resets customers.

## Acceptance tests

1. `tests/ui/scene-model.test.ts`: `movePlayer({x:100,y:100},{x:1,y:1},0.5,L)` with speed 220 → (177.78, 177.78)
   ±0.01; dt 1 clamps to 0.1 → (115.56, 115.56); a move past (960, 540) clamps to the border; `inReach` at distance 90 →
   true, 90.01 → false; an offstage entity and a home entity whose `visibleIn` excludes the phase are not listed; two
   entities moved to one drop at (200, 260) sit at (200, 260) and (244, 260); `stateIcons` wins over `icon`;
   `validateLayout` rejects a missing instance with a message starting `instances.`.
2. `tests/ui/widgets.test.ts` (jsdom): HUD of the new game shows "День 1 · Утро", "₽ 0", chip `meat` "Мясо: 3" and a
   disabled "Открыть фургон"; the dialogue box shows "Начальник" and the first welcome line with "Далее"; a notify
   commit makes one `.toast-info`, after the fake timer it is dismissed in the world.
3. `tests/integration/first-shift.test.ts`: the whole day 1 played through the systems API (helper
   `playFirstShift` in `tests/helpers/play.ts`) — welcome dialogue active on a new game; morning cannot advance before
   a slice exists; after three customers pay: money 15, meat 0, mince 0, patty 0, burger 0, buns 0, all customers
   `offstage`; the save written after each commit restores the same state with `loadGame`, and a restored game does
   not replay the welcome dialogue.
4. `tests/ui/game-view.test.ts` (jsdom): with `src/content/game.json` and `src/content/scene.json`, mount, advance
   the welcome dialogue by `Space` three times, open the fridge menu (player moved in reach with `step`), click
   "Проверить запасы" → objective changes to "Перемелите мясо в мясорубке."; opening the grill from `playerStart` (out
   of reach) shows "Подойдите ближе".
