# Burger truck prologue — index

- Index: `plans/2026-11-24-burger-truck-prologue/index.md`
- Created 2026-11-24 · base `5e592cd` · triaged 2026-11-24 16:06 – 2026-11-24 16:08

## Overview

| P | Player or system outcome | Cluster |
|---|---|---|
| P1 | Learn every food station and serve paying customers | Playable prologue |
| P2 | Close the truck and receive the supplier quest | Playable prologue |
| P3 | Explore the location and interact with characters and equipment | Playable prologue |
| P4 | Discover a new resource source through experimentation | Playable prologue |
| P5 | See stock, quest and achievement feedback on first replenishment | Playable prologue |
| P6 | See the sunrise and return to trading with a higher target | Playable prologue |
| P7 | Repeat preparation, trade, exploration and overnight rollover | Shared systems |
| P8 | Restore progress and reuse configurable systems across days | Shared systems |

## Clusters

| Cluster | Scope | Problems |
|---|---|---|
| Playable prologue | Player-facing scenes, interactions and presentation | P1–P6 |
| Shared systems | Runtime, persistence and recurring simulation | P7–P8 |

## Problems


### P1. Teach the kitchen and complete the first service

**User's words:**

## 1. Первый игровой день

Первый день представляет собой обучение стандартным механикам симулятора бургерной.

Игрок должен освоить:

- Взаимодействие с оборудованием фургона.
- Использование мясорубки.
- Приготовление котлет.
- Нарезку ингредиентов.
- Сборку бургеров.
- Приём и выполнение заказов.
- Получение оплаты.
- Управление запасами ингредиентов.

В течение первого дня ничего не должно явно указывать на хоррор-составляющую игры. Игрок должен воспринимать происходящее как обычный уютный симулятор приготовления еды.

**Clarifications:** The tutorial ends at truck closure. Use ordinary ingredients, customers and cheerful presentation throughout.

**Where:** Kitchen stations, customer orders, wallet, stock and tutorial UI (new). **Reuse:** No existing project implementation.

**Likely gap:** No cooking or trading loop exists. A player must be able to grind, cook, slice, assemble, deliver and receive payment with consistent quantities.

**Difficulty:** medium · **Size:** 4+ tasks, approximately 4–6 modules

**Depends on:** Requires P8 for state, interactions and persistence. Supplies the closing event to P2 and reusable service to P7.

### P2. Close the truck and assign the supplier quest

**User's words:**

## 2. Завершение первого рабочего дня

После завершения торговли запускается обязательный диалог с начальником.

Пример диалога:

**Начальник:** Отличная работа! Для первого дня очень даже неплохо. Правда, есть небольшая проблема. Мясо закончилось.

**Игрок:** Нужно заказать ещё?

**Начальник:** Денег тоже нет.

**Игрок:** А где мне взять мясо?

**Начальник:** Где хочешь, там и бери. Поузнавай у людей. Прояви инициативу!

После диалога начальник покидает рабочую зону.

Игрок получает новое задание:

**Название:** Найти поставщика.

**Цель:** Пополнить запасы мяса к следующему рабочему дню.

Задание намеренно не содержит прямого указания на способ получения ресурса.

**Clarifications:** Play the boss conversation once on closure, then remove the boss and enable evening exploration.

**Where:** Dialogue content, quest definition and scene progression (new). **Reuse:** No existing project implementation.

**Likely gap:** The shift has no closing trigger, dialogue runner or active objective yet.

**Difficulty:** medium · **Size:** 2–3 tasks, approximately 3 modules

**Depends on:** Requires P1 closure and P8 services. Supplies evening access to P3 and the active quest to P5.

### P3. Explore and interact with the evening population

**User's words:**

## 3. Свободное исследование игровой локации

После разговора с начальником игрок получает возможность свободно перемещаться по доступной игровой территории и взаимодействовать с NPC.

Взаимодействие осуществляется через контекстное меню. Доступные действия зависят от типа и состояния игрового объекта.

Для живых NPC предусмотреть следующие действия:

- Поговорить.
- Спросить, где достать мясо.
- Атаковать.
- Отмена.

Атака реализуется как условная мультяшная игровая механика.

Примеры ответов NPC на вопрос о мясе:

- «Попробуйте в супермаркете».
- «Мясная лавка уже закрылась».
- «А у вас разве нет поставщика?»
- «Извините, я вегетарианец».
- «Это ваш фургончик? Завтра обязательно зайду!»

Ответы должны звучать естественно и не раскрывать скрытую концепцию игры напрямую.

Для поверженных NPC предусмотреть отдельное контекстное меню:

- Осмотреть.
- Забрать игровые ценности.
- Перенести в фургон.
- Отмена.

Внутри фургона предусмотреть абстрактное преобразование соответствующего игрового объекта в ресурс мяса посредством взаимодействия с оборудованием.

Все действия должны использовать общую систему взаимодействия с игровыми сущностями, а не быть захардкоженными исключительно для пролога.

**Clarifications:** Allow free movement and cancellation. Keep the attack and conversion abstract. Character state governs which actions are available.

**Where:** Location, movement, NPC definitions and menus, cargo and truck equipment (new). **Reuse:** No existing project implementation.

**Likely gap:** No location or entity lifecycle exists. Loot and cargo must remain consistent through repeated interactions and reloads.

**Difficulty:** medium · **Size:** 4+ tasks, approximately 4–6 modules

**Depends on:** Requires P2 evening access and P8 entity/state services. Supplies discovery interactions to P4, replenishment to P5 and evening play to P7.

### P4. Let the player discover the resource connection

**User's words:**

## 4. Раскрытие концепции

Игрок должен самостоятельно обнаружить связь между ночными действиями и пополнением запасов.

Не использовать:

- Обязательную кат-сцену, раскрывающую секрет.
- Прямые указания начальника на совершение преступления.
- Принудительное выполнение конкретного действия.
- Внезапную смену художественного стиля.
- Зловещую музыку, предупреждающую о сюжетном повороте.

При необходимости предусмотреть систему постепенных подсказок, активируемых только при длительном отсутствии прогресса.

Главная цель — создать момент самостоятельного осознания игроком истинной концепции игры.

**Clarifications:** Keep exploration open-ended. Omit optional idle hints initially. Preserve the same visual and musical tone.

**Where:** NPC lines, action labels, quest text and evening scene presentation (new). **Reuse:** No existing project implementation.

**Likely gap:** Discovery depends on how the available choices read together. Verify the evening flow with a first-time player without explanation.

**Difficulty:** low · **Size:** 1 task, content and playthrough review

**Depends on:** Requires P3 playable context menus.

### P5. Celebrate the first replenishment exactly once

**User's words:**

## 5. Реакция игрового интерфейса

Интерфейс должен сохранять позитивную эстетику cozy game независимо от происходящего.

При первом успешном пополнении запасов показать:

- Уведомление об открытии нового источника ресурсов.
- Обновление количества мяса в инвентаре.
- Выполнение задания «Найти поставщика».
- Достижение Entrepreneurial Spirit — «Проявите инициативу».

Использовать стандартные позитивные звуки выполнения заданий, анимации и уведомления.

Не добавлять специальную моральную оценку действий игрока со стороны интерфейса.

**Clarifications:** Stock changes for every eligible conversion. The source unlock, first quest completion and achievement occur once per save.

**Where:** Resource events, quest conditions, achievements, notification UI and sound (new). **Reuse:** No existing project implementation.

**Likely gap:** No observer or saved completion flags exist. Reloading a completed interaction must preserve its result without issuing rewards again.

**Difficulty:** medium · **Size:** 2–3 tasks, approximately 3–4 modules

**Depends on:** Requires P2 quest, P3 conversion and P8 persistent events/state. Unlocks P6.

### P6. Introduce day two with Business as Usual

**User's words:**

## 6. Начало второго дня

После завершения вечерней фазы начинается следующий игровой день.

Показать переходный экран:

**DAY 2**

**Business as Usual**

*Another beautiful day!*

Фоновое оформление: восход солнца, приятная музыка, оптимистичная атмосфера.

Начальник возвращается и проверяет запасы.

Пример диалога:

**Начальник:** О, холодильник снова полный! Я знал, что могу на тебя положиться.

**Начальник:** Я всегда говорил, что нужно больше взаимодействовать с местным населением.

**Начальник:** Кстати, сегодня повышаем план продаж на 20%.

После диалога начинается стандартный игровой цикл.

**Clarifications:** Preserve the three English transition lines. Return the boss for the stock check and increase the sales target by 20 percent.

**Where:** Sunrise transition, dialogue data, day-two sales configuration (new). **Reuse:** No existing project implementation.

**Likely gap:** The presentation and stock-gated transition have no implementation. A reload must resume at the appropriate point.

**Difficulty:** medium · **Size:** 2–3 tasks, approximately 3 modules

**Depends on:** Requires P5 quest completion and P8 phase persistence. Hands control to P7.

### P7. Repeat the four-phase business day

**User's words:**

## 7. Основной игровой цикл

После пролога игра переходит к повторяющемуся циклу:

- Утро — подготовка ингредиентов и оборудования.
- День — приготовление бургеров, выполнение заказов и торговля.
- Вечер — свободное исследование мира и пополнение ресурсов.
- Ночь — завершение дня и переход к следующему.

**Clarifications:** Verify a complete additional cycle after day two. Keep the one-time tutorial, dialogue and achievement from replaying.

**Where:** Recurring phase progression, morning setup, service, evening location and overnight rollover (new). **Reuse:** No existing project implementation.

**Likely gap:** No repeatable schedule exists. Each new day needs eligible supplies, customers and a reachable close condition.

**Difficulty:** medium · **Size:** 2–3 tasks, approximately 3–4 modules

**Depends on:** Requires P1 service, P3 evening interactions, P6 handoff and P8 phase model.

### P8. Establish reusable state, configuration and save recovery

**User's words:**

## 8. Архитектурные требования

Перед реализацией изучить существующую архитектуру проекта и переиспользовать имеющиеся системы.

Предусмотреть расширяемые системы:

- Контекстных взаимодействий.
- Состояний NPC.
- Диалогов.
- Заданий.
- Инвентаря и ресурсов.
- Взаимодействия с оборудованием.
- Смены фаз игрового дня.
- Игровых событий.
- Уведомлений и достижений.

Диалоги, параметры заданий, количество ресурсов и условия переходов должны быть вынесены в конфигурацию, где это соответствует архитектуре проекта.

Не связывать общие игровые механики напрямую с логикой конкретного сюжетного задания.

Предусмотреть сохранение и восстановление прогресса пролога.

**Clarifications:** Assume a local single-player desktop-browser game for the empty workspace. Keep dialogue, quantities, transition rules and quests configurable.

**Where:** Repository root at 5e592cd (empty tree). New runtime, content definitions, persistent state and restoration checks. **Reuse:** No existing project implementation.

**Likely gap:** No engine, assets, data model or tests exist. Durable identities and progression invariants affect all scenes, especially interrupted conversions and one-time events.

**Difficulty:** high · **Size:** 4+ tasks (estimated 5–7), approximately 5–7 modules

**Depends on:** Foundation for P1, P2, P3, P5, P6 and P7. No prerequisite.

## Parts

| Part | Problems | Points | Plan slug | Plan when | Command |
|---|---|---|---|---|---|
| 1 | P8 | 5 | `burger-truck-prologue-p1` | now | `/wave-plan plans/2026-11-24-burger-truck-prologue/index.md part 1`<br>`$wave-plan plans/2026-11-24-burger-truck-prologue/index.md part 1` |
| 2 | P1, P2, P3, P4, P5 | 9 | `burger-truck-prologue-p2` | after part 1 is merged | `/wave-plan plans/2026-11-24-burger-truck-prologue/index.md part 2`<br>`$wave-plan plans/2026-11-24-burger-truck-prologue/index.md part 2` |
| 3 | P6, P7 | 4 | `burger-truck-prologue-p3` | after part 2 is merged | `/wave-plan plans/2026-11-24-burger-truck-prologue/index.md part 3`<br>`$wave-plan plans/2026-11-24-burger-truck-prologue/index.md part 3` |

Part 1 establishes the shared state and save invariants. Part 2 exercises them in the first shift and evening. Part 3 starts at the completed quest and verifies that the same systems work on subsequent days. Part 2 groups cooking/closing, exploration/discovery and reward feedback into three expected features, around twelve tasks when shared checks are combined.

A part is planned when its plan folder exists and complete when every feature is merged.

## Assumptions

- Russian player-facing copy except the specified English title card and achievement name.
- Desktop browser and local saves are provisional platform decisions. No engine or existing conventions were found.
- Preserve the concept, acceptance criteria and execution constraints quoted below across all parts.

## Open questions

None blocking triage.

## Cross-cutting source requirements

# Реализация пролога и раскрытие основной концепции игры

## Концепция

Игра представляет собой провокационный симулятор управления фургончиком с бургерами, выполненный в эстетике cozy games. Основной художественный референс — Happy Tree Friends: контраст между милой визуальной стилистикой, жизнерадостной атмосферой и жестоким абсурдом происходящего.

Игровой мир должен воспринимать происходящее с абсолютной невозмутимостью. Основные источники юмора — абсурд, корпоративная культура, предпринимательство и контраст между действиями игрока и реакцией игрового интерфейса.

## 9. Критерии приёмки

- Первый день полностью проходим от обучения до закрытия фургона.
- Вечерний диалог с начальником запускается корректно.
- После диалога игрок получает свободу действий.
- Контекстные меню корректно учитывают состояние игровых сущностей.
- Получение мяса обновляет инвентарь и прогресс задания.
- Игрок не может получить ресурсы повторно из уже обработанного объекта.
- Завершение задания позволяет перейти ко второму дню.
- Второй день начинается экраном Business as Usual.
- Сохранение и загрузка не нарушают последовательность пролога.
- Игровые механики пролога доступны для повторного использования в основном игровом цикле.

## 10. Порядок выполнения

Сначала проанализировать текущий проект, определить существующие и недостающие системы, зависимости и архитектурные ограничения.

Подготовить план реализации, разбить функциональность на небольшие независимые задачи с критериями приёмки.

Не переписывать существующие рабочие системы без обоснованной необходимости.

Не расширять объём задачи за счёт дополнительных механик, не предусмотренных данным описанием.
