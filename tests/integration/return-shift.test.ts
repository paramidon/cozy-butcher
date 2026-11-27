// @vitest-environment jsdom
import { expect, it } from 'vitest';
import raw from '../../src/content/game.json';
import { validateContent } from '../../src/core/content';
import { MemoryStorage, SAVE_KEY } from '../../src/core/save';
import { createGame } from '../../src/game';
import { performAction } from '../../src/systems/interactions';
import { advancePhase, canAdvance } from '../../src/systems/phases';
import { renderHud } from '../../src/ui/hud';
import { finishDialogue, playToEvening } from '../helpers/play';

const content = validateContent(raw);

it.each(['granny', 'jogger'])('keeps the choices of the first evening when %s leaves the park', (guest) => {
  const storage = new MemoryStorage();
  let game = createGame(content, storage);
  const act = (id: string, action: string) => performAction(game.world, id, action);
  playToEvening(game);
  act('jogger', 'ask_jogger');
  finishDialogue(game);
  act(guest, 'attack');
  act(guest, 'carry');
  game = createGame(content, storage);
  act(guest, 'process');
  expect(() => act(guest, 'process')).toThrow();
  expect(game.world.state.achievements).toEqual(['entrepreneurial_spirit']);
  advancePhase(game.world);
  advancePhase(game.world);
  expect(game.world.state.activeDialogue?.id).toBe('sunrise');
  finishDialogue(game);
  expect(game.world.state.settings.salesTarget).toBe(12);

  act('grinder', 'grind_meat');
  game = createGame(content, storage);
  expect(game.world.state.entities.grinder.state).toBe('inspection');
  expect(() => act('grinder', 'grind_meat')).toThrow();
  act('grinder', 'remove_button');
  expect(() => act('grinder', 'remove_button')).toThrow();
  for (let i = 0; i < 2; i++) act('grinder', 'grind_meat');
  for (let i = 0; i < 3; i++) {
    act('grill', 'grill_patty');
    act('cutting_board', 'slice_tomato');
    act('assembly_table', 'assemble_burger');
  }
  advancePhase(game.world);
  const returning = guest === 'jogger' ? 'customer_3' : 'jogger';
  expect(game.world.state.entities[guest].location).toBe('offstage');
  expect(game.world.state.entities[returning].state).toBe('ticket_extra');
  const hud = document.createElement('div');
  const render = () => renderHud(hud, game.world, () => {});
  render();
  expect(hud.querySelectorAll('.ticket')).toHaveLength(3);
  expect(hud.textContent?.includes('Бегунья')).toBe(guest !== 'jogger');
  act(returning, 'take_extra');
  act(returning, 'serve_extra');
  act(returning, 'pay_extra');
  expect(canAdvance(game.world)).toBe(false);
  act('customer_1', 'take_order');
  act('customer_1', 'serve_order');
  act('customer_1', 'take_payment');
  expect(canAdvance(game.world)).toBe(true);
  advancePhase(game.world);
  render();
  expect(hud.querySelector('.receipt')?.textContent).toContain('Списания · 1');
  expect(game.world.state.settings).toMatchObject({ revenue: 12, sold: 2 });
  expect(game.world.state.inventory.burger).toBe(0);
  act('fridge', 'receive_delivery');
  expect(() => act('fridge', 'receive_delivery')).toThrow();
  advancePhase(game.world);
  advancePhase(game.world);
  expect(game.world.state.day).toBe(3);
  expect(game.world.state.settings).toMatchObject({ salesTarget: 12, revenue: 0, sold: 0 });
  act('grinder', 'grind_meat');
  expect(game.world.state.entities.grinder.state).toBe('idle');
});

it('restores the till and adds park visitors to a pre-transfer evening save', () => {
  const storage = new MemoryStorage();
  playToEvening(createGame(content, storage));
  const save = JSON.parse(storage.load(SAVE_KEY)!);
  for (const key of ['sold', 'revenue', 'writeOffs']) delete save.state.settings[key];
  for (const visitor of ['jogger','granny','passerby','student','clerk']) delete save.state.entities[visitor];
  storage.save(SAVE_KEY, JSON.stringify(save));
  const { world, notice } = createGame(content, storage);
  expect(notice).toBeNull();
  expect(world.state.settings).toMatchObject({sold: 3, revenue: 15});
  expect(world.state.entities.jogger.state).toBe('alive');
  expect(world.state.quests.find_supplier).toBe('active');
});

