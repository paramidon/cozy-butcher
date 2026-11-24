# P2. Close the truck and assign the supplier quest
User problem: P2 — closing the truck plays the boss conversation once, the boss leaves, the quest "Найти поставщика" starts → feature F1

## Cause

No closing trigger, dialogue content or quest exists (`src/content/game.json`). The engine has everything needed:
`phaseChanged` events (`src/systems/phases.ts:18`), once-triggers (`src/core/world.ts:36`), dialogue `onEnd` effects
(`src/systems/dialogue.ts:42`).

## Approach

Closing is the phase advance `day → evening` ("Закрыть фургон", allowed when all three customers paid, see
`solutions/P1-first-shift-kitchen.md`, "Content"). A once-trigger on that `phaseChanged` starts the boss dialogue;
its `onEnd` removes the boss and starts the quest. The quest text never says how to get meat. Why a trigger and not
phase `onEnter`: `onEnter` runs every evening; the conversation must play once per save.

## Content (exact, `src/content/game.json`)

Dialogue `boss_closing`, once true, lines (speaker: text), the user's words verbatim:

1. Начальник: Отличная работа! Для первого дня очень даже неплохо. Правда, есть небольшая проблема. Мясо закончилось.
2. Игрок: Нужно заказать ещё?
3. Начальник: Денег тоже нет.
4. Игрок: А где мне взять мясо?
5. Начальник: Где хочешь, там и бери. Поузнавай у людей. Прояви инициативу!

`onEnd`: setEntityLocation `boss` `offstage`; startQuest `find_supplier`; notify quest "Новое задание: Найти поставщика".

Trigger `day1_closing`: on `phaseChanged`, when [eventPayload `to` = `evening`], effects [startDialogue
`boss_closing`], once true.

Quest `find_supplier`: title "Найти поставщика", goal "Пополнить запасы мяса к следующему рабочему дню.",
completeWhen [resourceAtLeast `meat` 1], onComplete [] (F3 adds the rewards).

## Algorithm

`advancePhase` from `day` commits `phaseChanged {to: evening}` → the trigger starts `boss_closing` in the same commit
(`tut_close` completes in it too). While it is active `canAdvance` is false and `performAction` refuses, so nothing
else happens. The last `advanceDialogue` applies `onEnd`. Meat is 0 then (3 units, 3 burgers), so the quest cannot
complete until a new source adds meat (F2).

## Limits

- Evening cannot advance until `find_supplier` is completed (`evening.advanceWhen`); with F1 alone the evening is a
  dead end by design — F2 adds the source.
- A save made during the conversation resumes at the same line (`activeDialogue` is saved); a save after it never
  replays it (trigger in `firedTriggers`, dialogue in `seenDialogues`).

## Acceptance tests

In `tests/integration/first-shift.test.ts`: after `playFirstShift` and `advancePhase`: phase `evening`, active
dialogue `boss_closing` line 0; five `advanceDialogue` calls show the five lines above in order (speaker and text
equal); afterwards `boss` location `offstage`, `find_supplier` active, `tut_close` completed, one pending notification
of kind `quest`; a reload (via `loadGame` from the same storage) taken at line 2 resumes at line 2; a reload after the
end has no active dialogue and the boss stays offstage.
