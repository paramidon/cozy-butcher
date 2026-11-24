# P5. Celebrate the first replenishment exactly once
User problem: P5 — the first conversion shows a new-source notice, the meat count update, the completed quest and the achievement Entrepreneurial Spirit, with cheerful sounds and animations, once per save → feature F3

## Cause

`find_supplier` completes silently (`solutions/P2-closing-boss-quest.md`), no achievement is defined, toasts look
alike and make no sound (`src/ui/toasts.ts` from F1), the HUD does not animate changes.

## Approach

Content gives the once-only logic, the engine already persists it: a once-trigger on the custom event `meatProcessed`
(`firedTriggers`), the quest's `onComplete` (runs once: a completed quest is never re-checked,
`src/core/world.ts:48`), `unlockAchievement` (idempotent). The UI adds a generic feedback layer driven by bus events:
a chime per notification kind and a pulse on the HUD chip of a resource that grew. No moral judgement anywhere.

## Content (exact, `src/content/game.json`)

- Achievement: `{ "id": "entrepreneurial_spirit", "title": "Entrepreneurial Spirit", "description": "Проявите инициативу" }`.
- Trigger `new_source_unlocked`: on `custom`, when [eventPayload `name` = `meatProcessed`], once true, effects:
  setFlag `localSupplierUnlocked` true; notify resource "Открыт новый источник ресурсов: местные поставщики!".
- `find_supplier.onComplete`: notify quest "Задание выполнено: Найти поставщика"; unlockAchievement
  `entrepreneurial_spirit`; notify achievement "Достижение получено: Entrepreneurial Spirit — Проявите инициативу".

Order in the first conversion's commit: triggers run before quest checks (`src/core/world.ts:31`–`60`), so the
notifications are resource → quest → achievement, with consecutive seqs.

## API (`src/ui/feedback.ts`)

```ts
import type { NotificationKind } from '../core/types';
import type { World } from '../core/world';
export interface ChimePlayer { play(notes: number[]): void }
export const CHIMES: Record<NotificationKind, number[]>;
export function createWebAudioChimes(): ChimePlayer;
export function attachFeedback(world: World, hudRoot: HTMLElement, chimes: ChimePlayer,
  opts?: { pulseMs?: number; setTimer?: (fn: () => void, ms: number) => unknown }): () => void; // returns detach
```

## Algorithm

`CHIMES`: `info` [] (silent) · `success` [659.25, 783.99] · `resource` [783.99, 1046.5] · `quest` [523.25, 659.25,
783.99] · `achievement` [523.25, 659.25, 783.99, 1046.5] (Hz).

`attachFeedback` subscribes `world.bus` (`src/core/events.ts:9`):
- `notification` → `chimes.play(CHIMES[payload.kind])` when the list is not empty;
- `resourceChanged` with `delta > 0` → add class `pulse` to `hudRoot.querySelector('[data-resource="<id>"]')` and
  remove it after `pulseMs` (default 900); a missing chip is ignored. The HUD re-renders on every commit, so the class
  must be added after the re-render: schedule it with `setTimer(fn, 0)` and then the removal.

`createWebAudioChimes`: one `AudioContext`, created lazily on the first `play` (browsers allow it after the player's
first key or click, which always precedes a conversion); each note a sine `OscillatorNode` through a `GainNode`,
start `t0 + 0.12 * i`, gain 0.15 → 0.001 exponential over 0.25 s. Without `AudioContext` (jsdom) `play` does nothing.

CSS (`src/ui/game.css`): `.pulse` scale 1 → 1.25 → 1 with a `#ffe08a` glow over 0.9 s; `.toast` slides in from the
right over 0.3 s; `.toast-quest` mint `#c8f7dc`, `.toast-achievement` gold `#ffe08a` with a ⭐ before the text,
`.toast-resource` peach `#ffd6a5`.

`mountGameView` calls `attachFeedback(game.world, <hud root>, createWebAudioChimes())` once and detaches in
`destroy()`.

## Limits

- Stock changes with every conversion (+5 meat each); the notice, quest completion and achievement come once per
  save, also after reloads (all three are saved state).
- No sound assets; no music.

## Acceptance tests

1. `tests/ui/feedback.test.ts` (jsdom): a fake `ChimePlayer` records notes; a `notify` commit of kind `achievement`
   plays [523.25, 659.25, 783.99, 1046.5]; `info` plays nothing; `addResource meat +5` with a chip
   `[data-resource="meat"]` gets `pulse` after the 0 ms timer and loses it after 900 ms (fake timer); a negative
   delta adds no class.
2. `tests/integration/first-replenishment.test.ts` (from `tests/helpers/play.ts`): first `process` → meat 5,
   `find_supplier` completed, `entrepreneurial_spirit` unlocked, flag `localSupplierUnlocked`, new notifications of
   kinds exactly [resource, quest, achievement] in seq order; `canAdvance` true in the evening; second `process` →
   meat 10 and no new notification of those three kinds; reload from storage after the first conversion, process the
   second NPC → still one achievement, no repeated notices; `achievements` = ["entrepreneurial_spirit"].
