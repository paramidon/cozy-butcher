# P8. Reusable state, configuration and save recovery
User problem: Establish reusable state, configuration and save recovery for the prologue and later days · feature F1

## Cause

The repository holds only `plans/` at `0ba242a`: no engine, no package manifest, no tests. Every system is new.

## Approach

- Stack: TypeScript (strict), Vite for the browser build, Vitest for tests, no game engine. The core (`src/core/`,
  `src/systems/`) is pure TypeScript without DOM access, so every rule is tested headless in Node. Rendering
  (part 2) will use the DOM and Canvas 2D on top of it; part 1 ships only a developer debug panel.
- Data-driven: every game rule that the story needs is content (`Content`), validated at load. Systems know only
  generic notions — resources, entities with states, actions, conditions, effects, dialogues, quests,
  achievements, triggers, phases, settings — never a story quest. Prologue-specific behaviour (part 2) is content.
- One atomic pipeline: every change goes through `World.commit`, which applies effects to a copy of the state,
  runs once-triggers and quest completion, then swaps the state in and emits events. A save is written only after
  a commit, so a save never holds half an action (an interrupted conversion is either fully applied or absent).
- Once-per-save facts (one-time triggers, seen dialogues, unlocked achievements, completed quests) live in the
  saved state, never in memory only, so a reload never repeats them.
- Why not an ECS or an engine (Phaser and the like): the game is menu-driven and small; an engine adds an
  asset/scene model nobody asked for, and headless tests get harder.

## API

All types in `src/core/types.ts`, verbatim:

```ts
export type Id = string;
export const TARGET = '$target';          // in effects/conditions: the entity the action is performed on
export const CANCEL_ACTION = 'cancel';    // reserved action id, never defined in content

export type QuestStatus = 'inactive' | 'active' | 'completed';
export type NotificationKind = 'info' | 'success' | 'quest' | 'achievement' | 'resource';
export type Scalar = string | number | boolean;

export const GAME_EVENT_TYPES = [
  'resourceChanged', 'moneyChanged', 'flagChanged', 'settingChanged',
  'entityStateChanged', 'entityLocationChanged',
  'questStarted', 'questCompleted', 'achievementUnlocked',
  'dialogueStarted', 'dialogueAdvanced', 'dialogueEnded',
  'notification', 'notificationDismissed',
  'phaseChanged', 'dayStarted', 'actionPerformed', 'custom',
] as const;
export type GameEventType = (typeof GAME_EVENT_TYPES)[number];
export interface GameEvent { type: GameEventType; payload: Record<string, Scalar>; }

export type Condition =
  | { type: 'resourceAtLeast'; resource: Id; amount: number }
  | { type: 'moneyAtLeast'; amount: number }
  | { type: 'flag'; flag: Id; value: boolean }
  | { type: 'phase'; phase: Id }
  | { type: 'dayAtLeast'; day: number }
  | { type: 'questStatus'; quest: Id; status: QuestStatus }
  | { type: 'entityState'; entity: Id; state: Id }            // entity may be TARGET
  | { type: 'eventPayload'; key: string; equals: Scalar }     // only with an event in the context
  | { type: 'eventNumberAtLeast'; key: string; min: number }  // only with an event in the context
  | { type: 'not'; condition: Condition };

export type Effect =
  | { type: 'addResource'; resource: Id; amount: number }     // amount may be negative
  | { type: 'addMoney'; amount: number }
  | { type: 'setFlag'; flag: Id; value: boolean }
  | { type: 'setEntityState'; entity: Id; state: Id }         // entity may be TARGET
  | { type: 'setEntityLocation'; entity: Id; location: Id }   // entity may be TARGET
  | { type: 'startQuest'; quest: Id }
  | { type: 'completeQuest'; quest: Id }
  | { type: 'unlockAchievement'; achievement: Id }
  | { type: 'startDialogue'; dialogue: Id }
  | { type: 'notify'; kind: NotificationKind; text: string }
  | { type: 'setSetting'; key: string; value: number }
  | { type: 'multiplySetting'; key: string; factor: number }  // result rounded to the nearest integer
  | { type: 'emit'; name: string; payload?: Record<string, Scalar> };

export interface ResourceDef { id: Id; name: string; initial: number; }
export interface PhaseDef { id: Id; name: string; next: Id | null; advanceWhen: Condition[]; onEnter: Effect[]; }
export interface ActionDef { id: Id; label: string; requires: Condition[]; effects: Effect[]; }
export interface EntityStateDef { actions: Id[]; }
export interface EntityDef { id: Id; name: string; kind: string; initialState: Id; states: Record<Id, EntityStateDef>; }
export interface EntityInstanceDef { id: Id; def: Id; location: Id; }
export interface DialogueLine { speaker: string; text: string; }
export interface DialogueDef { id: Id; lines: DialogueLine[]; once: boolean; onEnd: Effect[]; }
export interface QuestDef { id: Id; title: string; goal: string; completeWhen: Condition[]; onComplete: Effect[]; }
export interface AchievementDef { id: Id; title: string; description: string; }
export interface TriggerDef { id: Id; on: GameEventType; when: Condition[]; effects: Effect[]; once: boolean; }

export interface Content {
  resources: ResourceDef[];
  phases: PhaseDef[];
  dayStartPhase: Id;
  startMoney: number;
  settings: Record<string, number>;
  strings: Record<string, string>;   // must contain 'cancel'
  actions: ActionDef[];
  entities: EntityDef[];
  instances: EntityInstanceDef[];
  dialogues: DialogueDef[];
  quests: QuestDef[];
  achievements: AchievementDef[];
  triggers: TriggerDef[];
}

export interface EntityState { def: Id; state: Id; location: Id; }
export interface Notification { seq: number; kind: NotificationKind; text: string; }

export interface GameState {
  version: 1;
  day: number;                         // 1-based
  phase: Id;
  money: number;
  inventory: Record<Id, number>;
  settings: Record<string, number>;
  entities: Record<Id, EntityState>;
  quests: Record<Id, QuestStatus>;
  achievements: Id[];                  // in unlock order
  flags: Record<Id, boolean>;
  firedTriggers: Id[];                 // once-triggers that already fired
  seenDialogues: Id[];                 // dialogues played to the end
  activeDialogue: { id: Id; line: number } | null;
  notifications: Notification[];       // pending, not yet dismissed
  nextSeq: number;                     // next notification seq, starts at 1
}

export interface EvalContext { target?: Id; event?: GameEvent; }
```

Module signatures (each file exports exactly these, plus private helpers):

```ts
// src/core/events.ts
export type EventHandler = (event: GameEvent) => void;
export class EventBus {
  on(type: GameEventType | '*', handler: EventHandler): () => void;   // returns unsubscribe
  emit(event: GameEvent): void;
}

// src/core/content.ts
export class ContentError extends Error { constructor(readonly path: string, message: string); }
export function validateContent(raw: unknown): Content;

// src/core/rules.ts
export class TransactionError extends Error {}
export function evaluateCondition(state: GameState, content: Content, c: Condition, ctx: EvalContext): boolean;
export function evaluateAll(state: GameState, content: Content, cs: Condition[], ctx: EvalContext): boolean;
export interface EffectResult { state: GameState; events: GameEvent[]; }
export function applyEffects(state: GameState, content: Content, effects: Effect[], ctx: EvalContext): EffectResult;
export function createInitialState(content: Content): GameState;

// src/core/world.ts
export class World {
  constructor(content: Content, state?: GameState);           // state omitted → createInitialState(content)
  readonly content: Content;
  readonly bus: EventBus;
  get state(): Readonly<GameState>;
  transact(effects: Effect[], ctx?: EvalContext, extraEvents?: GameEvent[]): GameEvent[];
  commit(next: GameState, events: GameEvent[]): GameEvent[];
  onCommit(listener: (state: Readonly<GameState>) => void): () => void;
}

// src/core/save.ts
export const SAVE_KEY = 'cozy-butcher.save';
export interface SaveStorage { load(key: string): string | null; save(key: string, data: string): void; remove(key: string): void; }
export class MemoryStorage implements SaveStorage {}
export class LocalSaveStorage implements SaveStorage {}       // wraps window.localStorage
export class SaveError extends Error {}
export interface SaveFile { format: 'cozy-butcher-save'; version: 1; savedAt: string; state: GameState; }
export function serializeState(state: GameState, now?: Date): string;
export function deserializeState(json: string, content: Content): GameState;
export function saveGame(storage: SaveStorage, state: GameState): void;
export function loadGame(storage: SaveStorage, content: Content): GameState | null;

// src/systems/interactions.ts
export class InteractionError extends Error {}
export interface AvailableAction { id: Id; label: string; enabled: boolean; }
export function getActions(world: World, entityId: Id): AvailableAction[];
export function performAction(world: World, entityId: Id, actionId: Id): GameEvent[];

// src/systems/dialogue.ts
export class DialogueError extends Error {}
export interface DialogueView { id: Id; line: number; speaker: string; text: string; isLast: boolean; }
export function currentDialogue(world: World): DialogueView | null;
export function startDialogue(world: World, id: Id): GameEvent[];
export function advanceDialogue(world: World): GameEvent[];

// src/systems/progress.ts
export function questStatus(world: World, id: Id): QuestStatus;
export function activeQuests(world: World): QuestDef[];
export function listAchievements(world: World): { def: AchievementDef; unlocked: boolean }[];
export function pendingNotifications(world: World): Notification[];
export function dismissNotification(world: World, seq: number): GameEvent[];

// src/systems/phases.ts
export class PhaseError extends Error {}
export function currentPhase(world: World): PhaseDef;
export function canAdvance(world: World): boolean;
export function advancePhase(world: World): GameEvent[];

// src/game.ts
export interface Game { world: World; storage: SaveStorage; notice: string | null; reset(): void; }
export function createGame(content: Content, storage: SaveStorage): Game;
```

## Algorithm A — EventBus

- Handlers of a type run in subscription order, then `'*'` handlers in subscription order.
- `emit` during a dispatch appends the event to a queue; the outermost `emit` drains the queue FIFO. Nested emits
  never run re-entrantly.
- A throwing handler does not stop the others; errors are collected and, once the queue is drained, rethrown: one
  error as is, several as `AggregateError`.
- Unsubscribing during a dispatch takes effect for the next event.

## Algorithm B — Content validation

`validateContent(raw)` returns a new `Content` with defaults filled and throws `ContentError(path, message)` at the
first violation; `path` is a dotted path such as `actions[2].effects[0].resource`.

1. `raw` is an object; every array field present (missing `instances`, `dialogues`, `quests`, `achievements`,
   `triggers`, `actions`, `entities` → `[]`; missing `resources`, `phases`, `dayStartPhase` → error).
   Missing `settings` → `{}`, `strings` → error unless it has `cancel`, `startMoney` → `0`.
2. Defaults: `requires`, `effects`, `advanceWhen`, `onEnter`, `onEnd`, `completeWhen`, `onComplete`, `when` →
   `[]`; `DialogueDef.once` → `false`; `TriggerDef.once` → `true`.
3. Ids match `/^[a-z0-9][a-z0-9._-]*$/` and are unique within their kind. Action id `cancel` is reserved → error.
4. Numbers: `initial`, `startMoney`, amounts of `addResource`/`addMoney`/`resourceAtLeast`/`moneyAtLeast`,
   `dayAtLeast.day` are integers; `initial`, `startMoney` ≥ 0; settings values and `setSetting.value` finite;
   `multiplySetting.factor` finite and > 0.
5. References: `phase.next` (or null), `dayStartPhase`, entity `initialState` ∈ its `states`, each state's
   `actions` ∈ actions, instance `def` ∈ entities, every effect/condition id (resource, quest, achievement,
   dialogue, phase, entity instance, setting key) exists. `setEntityState`/`entityState` with a concrete entity:
   the state exists in that instance's def; with `TARGET`: the state exists in at least one entity def.
   `trigger.on` ∈ `GAME_EVENT_TYPES`. A dialogue has ≥ 1 line. `eventPayload`/`eventNumberAtLeast` are allowed
   only inside `TriggerDef.when` (else error).
6. Phases: starting at `dayStartPhase` and following `next`, the walk visits every phase exactly once and ends at a
   phase with `next: null`; a cycle or an unreachable phase → error.

`src/content/game.json` (the real base content of part 1) holds: resources `meat` «Мясо» initial 10, `bun`
«Булочки» initial 10; phases `morning` «Утро» → `day` «День» → `evening` «Вечер» → `night` «Ночь» → null, all with
empty `advanceWhen`/`onEnter`; `dayStartPhase: "morning"`; `startMoney: 0`; `settings: {"salesTarget": 10}`;
`strings: {"cancel": "Отмена"}`; every other array empty. Part 2 adds the story content.

## Algorithm C — Conditions and effects

`evaluateCondition`: `resourceAtLeast` → `inventory[r] >= amount`; `moneyAtLeast`; `flag` → `(flags[f] ?? false)
=== value`; `phase`; `dayAtLeast` → `day >= d`; `questStatus`; `entityState` → entity (TARGET resolved via
`ctx.target`) has that state; `eventPayload` → `ctx.event?.payload[key] === equals`; `eventNumberAtLeast` →
payload value is a number ≥ min; `not`. TARGET without `ctx.target`, or an event condition without `ctx.event` →
`false` (never throws). `evaluateAll([])` → `true`.

`applyEffects`: `structuredClone(state)`, apply effects in order to the copy, collect events, return
`{state: copy, events}`. Any violation throws `TransactionError` and the input state is untouched. Per effect:

| Effect | Change | Event (payload) | Violation / no-op |
|---|---|---|---|
| addResource | `inventory[r] += amount` | `resourceChanged {resource, delta, total}` | result < 0 → error; amount 0 → no-op, no event |
| addMoney | `money += amount` | `moneyChanged {delta, total}` | result < 0 → error; 0 → no-op |
| setFlag | `flags[f] = value` | `flagChanged {flag, value}` | same value → no event |
| setEntityState | entity state | `entityStateChanged {entity, from, to}` | state not in def → error; same state → no event |
| setEntityLocation | entity location | `entityLocationChanged {entity, from, to}` | same → no event |
| startQuest | `inactive` → `active` | `questStarted {quest}` | already active/completed → no-op |
| completeQuest | `active`/`inactive` → `completed` | `questCompleted {quest}` | already completed → no-op |
| unlockAchievement | push id | `achievementUnlocked {achievement}` | already unlocked → no-op |
| startDialogue | `activeDialogue = {id, line: 0}` | `dialogueStarted {dialogue}` | `once` and seen → no-op; same dialogue active → no-op; another active → error |
| notify | push `{seq: nextSeq, kind, text}`, `nextSeq++` | `notification {seq, kind, text}` | — |
| setSetting | `settings[k] = value` | `settingChanged {key, value}` | same value → no event |
| multiplySetting | `settings[k] = Math.round(settings[k] * factor)` | `settingChanged {key, value}` | same → no event |
| emit | — | `custom {name, ...payload}` | — |

Unknown ids (resource, entity, quest, …) or TARGET without `ctx.target` → `TransactionError` (content is
validated, so this means a code or save bug).

`createInitialState(content)`: `version 1`, `day 1`, `phase = dayStartPhase`, `money = startMoney`, inventory from
`initial`, `settings` copied, entities from instances `{def, state: def.initialState, location}`, every quest
`inactive`, empty arrays, `flags {}`, `activeDialogue null`, `nextSeq 1`. It does not run the start phase's
`onEnter`.

## Algorithm D — World commit pipeline

`transact(effects, ctx = {}, extraEvents = [])` = `r = applyEffects(this.state, content, effects, ctx)`, then
`commit(r.state, [...extraEvents, ...r.events])`.

`commit(next, events)`:

1. `current = next`, `queue = [...events]`, `i = 0`, `processed = 0`.
2. Loop:
   - while `i < queue.length`: `e = queue[i++]`; `processed++`, more than 1000 → `TransactionError('trigger loop')`;
     for each trigger in content order with `on === e.type`, not (`once` and id ∈ `current.firedTriggers`), and
     `evaluateAll(current, content, when, {event: e})`: `r = applyEffects(current, content, effects, {event: e})`,
     `current = r.state`, if `once` push id to `current.firedTriggers`, append `r.events` to `queue`.
   - quest pass: for each quest in content order with `current.quests[id] === 'active'`, non-empty
     `completeWhen`, `evaluateAll(current, content, completeWhen, {})`: apply
     `[{type:'completeQuest', quest: id}, ...onComplete]`, append events; stop at the first completed quest.
   - if the quest pass completed nothing and `i === queue.length` → break.
3. Any throw → rethrow; `this.state` is unchanged and no event is emitted.
4. Swap `this.state = current`; call `onCommit` listeners in order; then `bus.emit` every event of `queue` in order.
   Return `queue`.

Systems that change fields no effect covers (dialogue line, phase, day, notifications) build `next` from
`structuredClone(world.state)`, optionally pass it through `applyEffects`, then call `commit`. Nothing mutates
`world.state` directly; `state` returns the object, typed `Readonly`.

## Algorithm E — Save and restore

- `serializeState` → `JSON.stringify(SaveFile)` with `savedAt = now.toISOString()`.
- `deserializeState(json, content)`: parse (bad JSON → `SaveError`); `format`/`version` must match; then check
  and reconcile the state against content:
  - `phase` must exist; `day` integer ≥ 1; `money`, every inventory value integer ≥ 0;
  - every entity's `def` exists and its `state` is in that def; every inventory/quest key, achievement, fired
    trigger, seen dialogue and `activeDialogue.id` is known, `activeDialogue.line` < its line count;
  - any violation → `SaveError` naming the field (`state.entities.npc-1.state`);
  - content items missing from the save are added as `createInitialState` would (new resources at `initial`,
    new instances at `initialState`, new quests `inactive`, new settings at their content value), so content
    added by later parts loads old saves.
- `saveGame` writes `serializeState(state)` under `SAVE_KEY`. `loadGame` → `null` when no key, else
  `deserializeState` (its `SaveError` propagates).
- `createGame(content, storage)`: `loadGame`; a `SaveError` → copy the raw text to `SAVE_KEY + '.broken'`,
  start a new state, `notice = 'Save could not be loaded: <message>. A new game was started.'`. Then
  `world.onCommit(s => saveGame(storage, s))` (autosave after every commit, never in between). `reset()`
  removes the save and replaces the world state with `createInitialState` (a commit with no events), so the
  autosave writes the fresh state.

## Algorithm F — Interactions, dialogue, progress, phases

Interactions:

- `getActions(world, id)`: unknown entity → `InteractionError`. For each action id of
  `def.states[entity.state].actions`, in order: `{id, label, enabled: evaluateAll(state, content, requires,
  {target: id})}`; then always `{id: CANCEL_ACTION, label: content.strings.cancel, enabled: true}`.
- `performAction`: `cancel` → `[]`, no commit. `activeDialogue !== null` → `InteractionError('dialogue active')`.
  Action not in the current state's list → `InteractionError('action not available')`; `requires` false →
  `InteractionError('action disabled')`. Else `world.transact(action.effects, {target: id},
  [{type:'actionPerformed', payload:{entity: id, action: actionId}}])`.
- Equipment is an entity like any other (for example a grinder with state `idle`); NPC states are entity states.

Dialogue:

- `currentDialogue` → view of `activeDialogue`, `isLast = line === lines.length - 1`, or null.
- `startDialogue(world, id)` → `world.transact([{type:'startDialogue', dialogue: id}])`.
- `advanceDialogue`: none active → `DialogueError`. Not last → `next.activeDialogue.line++`, event
  `dialogueAdvanced {dialogue, line}`, commit. Last → `activeDialogue = null`, push id to `seenDialogues` (if not
  there), event `dialogueEnded {dialogue}`, then `applyEffects(next, content, def.onEnd, {})` and commit with both
  event lists (ended event first).

Progress:

- `questStatus`, `activeQuests` (content order), `listAchievements` (content order), `pendingNotifications`
  (seq order): read-only.
- `dismissNotification(world, seq)`: remove it, event `notificationDismissed {seq}`, commit; unknown seq → `[]`,
  no commit.

Phases:

- `currentPhase` → the def of `state.phase`.
- `canAdvance` → `activeDialogue === null && evaluateAll(state, content, phase.advanceWhen, {})`.
- `advancePhase`: `!canAdvance` → `PhaseError`. `next !== null` → `phase = next`, event `phaseChanged {from, to,
  day}`. `next === null` → `day + 1`, `phase = dayStartPhase`, events `phaseChanged {from, to, day: new day}` then
  `dayStarted {day}`. Then `applyEffects(next, content, newPhase.onEnter, {})`, commit with all events.

## Invariants and limits

- Inventory and money never negative; a transaction that would break this changes nothing.
- A once-trigger fires at most once per save; a `once` dialogue plays at most once per save; a quest completes
  and an achievement unlocks at most once per save — across reloads, because all four live in `GameState`.
- An entity's state is always one of its def's states; an action is performable only from a state that lists it,
  so an entity moved to a state without the action can never yield its effects again.
- Saves happen only after commits; a reload restores exactly the last committed state, including the open
  dialogue line and pending notifications.
- No module under `src/core` or `src/systems` touches `window`, `document` or `localStorage` except
  `LocalSaveStorage`.

## Test fixture

`tests/fixtures/sample-content.ts` exports `sampleContent: Content` (all defaults written out, so it typechecks
and passes `validateContent` unchanged):

- resources `meat` initial 2, `bun` initial 5, `patty` initial 0; `startMoney 0`; `settings {salesTarget: 10}`;
  `strings {cancel: 'Cancel'}`.
- phases `morning` (next `day`, onEnter `[setFlag shift-closed false]`) → `day` (next `evening`, advanceWhen
  `[flag shift-closed true]`) → `evening` (next `night`) → `night` (next null); `dayStartPhase: 'morning'`.
- actions: `talk` (effects `[notify info 'Hello!']`); `attack` (requires `[phase evening]`, effects
  `[setEntityState $target defeated]`); `loot` (effects `[addMoney 3, setEntityState $target looted]`); `carry`
  (effects `[setEntityLocation $target truck, setEntityState $target carried]`); `process` (requires
  `[entityState $target carried]`, effects `[addResource meat 5, setEntityState $target processed]`); `grind`
  (requires `[resourceAtLeast meat 1]`, effects `[addResource meat -1, addResource patty 1]`).
- entities: `villager` (kind `npc`, initialState `alive`; states `alive [talk, attack]`, `defeated [loot, carry]`,
  `looted [carry]`, `carried [process]`, `processed []`); `grinder` (kind `equipment`, initialState `idle`; states
  `idle [grind]`).
- instances: `npc-1` and `npc-2` (villager, location `street`), `grinder-1` (grinder, location `truck`).
- dialogues: `boss-closing`, once true, lines `boss: 'Great job!'`, `player: 'Thanks'`, onEnd
  `[startQuest find-supplier]`.
- quests: `find-supplier` (title 'Find a supplier', goal 'Restock meat', completeWhen `[resourceAtLeast meat 5]`,
  onComplete `[notify quest 'Quest complete: Find a supplier']`).
- achievements: `initiative` ('Entrepreneurial Spirit', 'Show initiative').
- triggers: `first-meat` (on `resourceChanged`, when `[eventPayload resource 'meat', eventNumberAtLeast delta 1,
  phase evening]`, once true, effects `[unlockAchievement initiative, notify achievement 'Entrepreneurial
  Spirit']`).

## Acceptance tests

1. EventBus: handler order typed → `'*'`; an emit inside a handler is delivered after the current event; a
   throwing handler does not stop the next one and the error is rethrown after.
2. `validateContent(sampleContent)` deep-equals `sampleContent`; `validateContent(game.json)` passes; each of
   these fails with the given path: duplicate resource id; action `cancel`; `phase.next` unknown; phase cycle;
   `addResource` with unknown resource; `setEntityState npc-1 ghost`; `eventPayload` in an action's `requires`;
   `strings` without `cancel`.
3. Rules: from the initial fixture state, `addResource meat -3` throws and the state still has meat 2;
   `[addResource meat 5, addResource bun -6]` throws and meat stays 2; `unlockAchievement initiative` twice in one
   list → one event; `multiplySetting salesTarget 1.2` → 12.
4. World: `transact([addResource meat 5])` during `day` phase → meat 7, no achievement (trigger needs evening);
   the same in `evening` → `achievementUnlocked` once, `firedTriggers = ['first-meat']`, notification seq 1; a
   second `+5` → no second unlock. A trigger whose effects throw leaves `world.state` identical (`toBe`) and emits
   nothing. Two self-feeding triggers (custom fixture) → `TransactionError('trigger loop')`.
5. Save: round trip `deserializeState(serializeState(s))` deep-equals `s`; `{"format":"x"}`, bad JSON, an entity
   state `ghost` each → `SaveError`; a save without resource `patty` loads with `patty 0`.
6. Interactions: `getActions(npc-1)` at start → `talk` enabled, `attack` disabled (phase morning), `cancel`; in
   evening attack → loot (+3 money) → carry (location `truck`) → process → meat 7, npc-1 `processed`;
   `getActions(npc-1)` → only `cancel`; `performAction(npc-1, 'process')` → `InteractionError`, meat still 7.
7. Dialogue: start `boss-closing`, advance → line 1, advance → ended, `find-supplier` active, `seenDialogues`
   has it; starting it again → no event. Interactions during the dialogue throw.
8. Phases: morning → day blocked until flag `shift-closed`; four advances from morning (with the flag set) →
   `day 2`, `morning`, `dayStarted {day: 2}`, flag `shift-closed` false again.
9. Integration (`tests/integration/prologue-save.test.ts`, `MemoryStorage`, `createGame`): the full fixture story
   — close shift, boss dialogue, evening, attack/loot/carry npc-1 — then a new `createGame` on the same storage
   restores `npc-1` `carried`; process → meat 7, quest `find-supplier` completed, `initiative` unlocked; reload
   again → process unavailable, the achievement is not unlocked again when npc-2 is processed (meat 12, one
   `initiative` in `achievements`); a save taken mid-dialogue resumes at the same line; a corrupt save →
   `notice` set, `.broken` key holds the old text, new game at day 1.
