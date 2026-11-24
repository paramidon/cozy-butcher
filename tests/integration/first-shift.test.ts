import { describe, expect, it } from 'vitest';
import rawContent from '../../src/content/game.json';
import { validateContent } from '../../src/core/content';
import { MemoryStorage, loadGame } from '../../src/core/save';
import { createGame } from '../../src/game';
import { advanceDialogue, currentDialogue } from '../../src/systems/dialogue';
import { advancePhase, canAdvance } from '../../src/systems/phases';
import { pendingNotifications, questStatus } from '../../src/systems/progress';
import { playFirstShift, playToEvening } from '../helpers/play';

const content = validateContent(rawContent);

const closingLines = [
  ['Начальник', 'Отличная работа! Для первого дня очень даже неплохо. Правда, есть небольшая проблема. Мясо закончилось.'],
  ['Игрок', 'Нужно заказать ещё?'],
  ['Начальник', 'Денег тоже нет.'],
  ['Игрок', 'А где мне взять мясо?'],
  ['Начальник', 'Где хочешь, там и бери. Поузнавай у людей. Прояви инициативу!'],
];

describe('first shift', () => {
  it('starts with the welcome and blocks the morning until a slice exists', () => {
    const game = createGame(content, new MemoryStorage());
    expect(currentDialogue(game.world)?.id).toBe('boss_welcome');
    expect(canAdvance(game.world)).toBe(false);
    advanceDialogue(game.world);
    advanceDialogue(game.world);
    advanceDialogue(game.world);
    expect(currentDialogue(game.world)).toBeNull();
    expect(canAdvance(game.world)).toBe(false);
  });

  it('plays the whole day and persists it', () => {
    const storage = new MemoryStorage();
    const game = createGame(content, storage);
    playFirstShift(game);
    const s = game.world.state;
    expect(s.phase).toBe('day');
    expect(s.money).toBe(15);
    for (const r of ['meat', 'mince', 'patty', 'burger', 'bun']) expect(s.inventory[r]).toBe(0);
    for (const c of ['customer_1', 'customer_2', 'customer_3']) expect(s.entities[c]?.location).toBe('offstage');
    expect(loadGame(storage, content)).toEqual(s);
    const again = createGame(content, storage);
    expect(currentDialogue(again.world)).toBeNull();
    expect(again.world.state).toEqual(s);
  });

  it('plays the closing conversation once and starts the supplier quest', () => {
    const storage = new MemoryStorage();
    let game = createGame(content, storage);
    playFirstShift(game);
    advancePhase(game.world);
    expect(game.world.state.phase).toBe('evening');
    for (let i = 0; i < closingLines.length; i++) {
      const d = currentDialogue(game.world);
      expect(d?.id).toBe('boss_closing');
      expect([d?.speaker, d?.text]).toEqual(closingLines[i]);
      if (i === 2) {
        game = createGame(content, storage);
        expect(currentDialogue(game.world)).toMatchObject({ id: 'boss_closing', line: 2 });
      }
      advanceDialogue(game.world);
    }
    const s = game.world.state;
    expect(currentDialogue(game.world)).toBeNull();
    expect(s.entities.boss?.location).toBe('offstage');
    expect(questStatus(game.world, 'find_supplier')).toBe('active');
    expect(questStatus(game.world, 'tut_close')).toBe('completed');
    const notes = pendingNotifications(game.world).filter((n) => n.kind === 'quest');
    expect(notes).toHaveLength(1);
    expect(canAdvance(game.world)).toBe(false);

    const reloaded = createGame(content, storage);
    expect(currentDialogue(reloaded.world)).toBeNull();
    expect(reloaded.world.state.entities.boss?.location).toBe('offstage');
  });

  it('ends the helper chain in the evening with meat 0', () => {
    const game = createGame(content, new MemoryStorage());
    playToEvening(game);
    expect(game.world.state.inventory.meat).toBe(0);
    expect(canAdvance(game.world)).toBe(false);
  });
});
