// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { World } from '../../src/core/world';
import type { Content } from '../../src/core/types';
import { renderHud } from '../../src/ui/hud';
import { renderDialogue } from '../../src/ui/dialogue-box';
import { Toasts } from '../../src/ui/toasts';
import { advanceDialogue, startDialogue } from '../../src/systems/dialogue';

const content: Content = {
  resources: [{ id: 'meat', name: 'Мясо', initial: 3 }],
  phases: [
    {
      id: 'morning',
      name: 'Утро',
      next: 'day',
      advanceWhen: [{ type: 'flag', flag: 'ready', value: true }],
      onEnter: [],
    },
    { id: 'day', name: 'День', next: null, advanceWhen: [], onEnter: [] },
  ],
  dayStartPhase: 'morning',
  startMoney: 0,
  settings: {},
  strings: {
    cancel: 'Отмена',
    'hud.day': 'День',
    'hud.objectives': 'Задания',
    'phase.advance.morning': 'Открыть фургон',
    'dialogue.next': 'Далее',
    'dialogue.end': 'Закончить',
  },
  actions: [],
  entities: [],
  instances: [],
  dialogues: [
    {
      id: 'hello',
      once: false,
      onEnd: [],
      lines: [
        { speaker: 'Начальник', text: 'Первая строка' },
        { speaker: 'Начальник', text: 'Вторая строка' },
      ],
    },
  ],
  quests: [{ id: 'q1', title: 'Обучение', goal: 'Сделайте дело.', completeWhen: [], onComplete: [] }],
  achievements: [],
  triggers: [],
};

describe('hud', () => {
  it('renders day, money, chips, objectives and the advance button', () => {
    const world = new World(content);
    world.transact([{ type: 'startQuest', quest: 'q1' }]);
    const root = document.createElement('div');
    const onAdvance = vi.fn();
    renderHud(root, world, onAdvance);
    expect(root.textContent).toContain('День 1 · Утро');
    expect(root.textContent).toContain('₽ 0');
    expect(root.querySelector('[data-resource="meat"]')?.textContent).toBe('Мясо: 3');
    expect(root.textContent).toContain('Задания');
    expect(root.textContent).toContain('Обучение: Сделайте дело.');
    const btn = root.querySelector('button') as HTMLButtonElement;
    expect(btn.textContent).toBe('Открыть фургон');
    expect(btn.disabled).toBe(true);

    world.transact([{ type: 'setFlag', flag: 'ready', value: true }]);
    renderHud(root, world, onAdvance);
    expect(root.querySelectorAll('button')).toHaveLength(1);
    const btn2 = root.querySelector('button') as HTMLButtonElement;
    expect(btn2.disabled).toBe(false);
    btn2.click();
    expect(onAdvance).toHaveBeenCalledTimes(1);
  });

  it('omits the advance button when its string is missing', () => {
    const world = new World({ ...content, strings: { cancel: 'Отмена' } });
    const root = document.createElement('div');
    renderHud(root, world, () => {});
    expect(root.querySelector('button')).toBeNull();
  });
});

describe('dialogue box', () => {
  it('is hidden without a dialogue and walks through the lines', () => {
    const world = new World(content);
    const root = document.createElement('div');
    const onNext = vi.fn();
    renderDialogue(root, world, onNext);
    expect(root.hidden).toBe(true);
    expect(root.children).toHaveLength(0);

    startDialogue(world, 'hello');
    renderDialogue(root, world, onNext);
    expect(root.hidden).toBe(false);
    expect(root.textContent).toContain('Начальник');
    expect(root.textContent).toContain('Первая строка');
    const btn = root.querySelector('button') as HTMLButtonElement;
    expect(btn.textContent).toBe('Далее');
    btn.click();
    expect(onNext).toHaveBeenCalledTimes(1);

    advanceDialogue(world);
    renderDialogue(root, world, onNext);
    expect(root.textContent).toContain('Вторая строка');
    expect(root.querySelector('button')?.textContent).toBe('Закончить');
  });
});

describe('toasts', () => {
  function setup() {
    const world = new World(content);
    const root = document.createElement('div');
    const timers: Array<() => void> = [];
    const toasts = new Toasts(root, world, { setTimer: (fn) => timers.push(fn) });
    return { world, root, timers, toasts };
  }

  it('shows a notification once and dismisses it when the timer fires', () => {
    const { world, root, timers, toasts } = setup();
    world.transact([{ type: 'notify', kind: 'info', text: 'Привет' }]);
    toasts.sync();
    toasts.sync();
    expect(root.querySelectorAll('.toast-info')).toHaveLength(1);
    expect(root.querySelector('.toast')?.textContent).toBe('Привет');
    expect(timers).toHaveLength(1);
    timers[0]?.();
    expect(world.state.notifications).toHaveLength(0);
    expect(root.querySelectorAll('.toast')).toHaveLength(0);
  });

  it('flash never commits', () => {
    const { world, root, timers, toasts } = setup();
    toasts.flash('Подойдите ближе');
    expect(root.querySelectorAll('.toast.toast-info')).toHaveLength(1);
    expect(world.state.notifications).toHaveLength(0);
    timers[0]?.();
    expect(root.querySelectorAll('.toast')).toHaveLength(0);
  });
});
