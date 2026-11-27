// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { validateContent } from '../../src/core/content';
import { MemoryStorage } from '../../src/core/save';
import rawContent from '../../src/content/game.json';
import rawScene from '../../src/content/scene.json';
import { createGame } from '../../src/game';
import { mountGameView } from '../../src/ui/game-view';
import type { GameView } from '../../src/ui/game-view';
import { validateLayout } from '../../src/ui/scene-model';

const content = validateContent(rawContent);
let view: GameView | null = null;

afterEach(() => {
  view?.destroy();
  view = null;
});

function key(type: 'keydown' | 'keyup', k: string): void {
  window.dispatchEvent(new KeyboardEvent(type, { key: k }));
}

function setup() {
  const layout = validateLayout(rawScene, content);
  const game = createGame(content, new MemoryStorage());
  const root = document.createElement('div');
  document.body.append(root);
  view = mountGameView(root, game, layout);
  return { root, game, layout };
}

describe('game view', () => {
  it('plays the first steps of the shift', () => {
    const { root, game } = setup();
    expect(game.world.state.activeDialogue).not.toBeNull();
    for (let i = 0; i < 3; i++) key('keydown', ' ');
    expect(game.world.state.activeDialogue).toBeNull();

    // grill is too far from the start position
    view!.openMenu('grill');
    expect(root.textContent).toContain('Подойдите ближе');
    expect(root.querySelector('.menu')!.hasChildNodes()).toBe(false);

    // walk up and left to the fridge (80, 170)
    key('keydown', 'ArrowLeft');
    for (let i = 0; i < 8; i++) view!.step(0.1);
    key('keyup', 'ArrowLeft');
    key('keydown', 'ArrowUp');
    for (let i = 0; i < 4; i++) view!.step(0.1);
    key('keyup', 'ArrowUp');
    view!.openMenu('fridge');
    const buttons = [...root.querySelectorAll('.menu button')];
    const labels = buttons.map((b) => b.textContent);
    expect(labels).toContain('Проверить запасы');
    expect(labels).toContain('Отмена');
    (buttons.find((b) => b.textContent === 'Проверить запасы') as HTMLButtonElement).click();
    expect(root.querySelector('.hud-objectives')!.textContent).toContain('Перемелите мясо в мясорубке.');

    expect(root.querySelector('[data-entity="customer_1"]')).toBeNull();
  });

  it('destroy empties the root', () => {
    const { root } = setup();
    view!.destroy();
    expect(root.childNodes.length).toBe(0);
  });

  it('cancels a partial turn and applies exactly one grind for one circular drag', () => {
    const { game, root } = setup();
    for (let i = 0; i < 3; i++) key('keydown', ' ');
    key('keydown', 'ArrowUp');
    key('keydown', 'ArrowLeft');
    for (let i = 0; i < 6; i++) view!.step(0.1);
    key('keyup', 'ArrowUp');
    key('keyup', 'ArrowLeft');
    const open = () => {
      view!.openMenu('grinder');
      root.querySelector<HTMLButtonElement>('[data-action="grind_meat"]')!.click();
      return root.querySelector<HTMLButtonElement>('.crank')!;
    };
    const first = open();
    first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    key('keydown', 'Escape');
    expect(game.world.state.inventory.meat).toBe(3);
    const dial = open();
    dial.setPointerCapture = () => {};
    dial.getBoundingClientRect = () => new DOMRect(0, 0, 100, 100);
    for (let i = 0; i <= 16; i++) {
      const angle = i * Math.PI / 8;
      dial.dispatchEvent(new PointerEvent(i === 0 ? 'pointerdown' : 'pointermove', {
        pointerId: 1, clientX: 50 + 44 * Math.cos(angle), clientY: 50 + 44 * Math.sin(angle),
      }));
    }
    expect(game.world.state.inventory).toMatchObject({ meat: 2, mince: 1 });
    expect(root.querySelector('.crank')).toBeNull();
  });
});
