import { describe, expect, it } from 'vitest';
import { sampleContent } from '../fixtures/sample-content';
import { MemoryStorage, SAVE_KEY, deserializeState } from '../../src/core/save';
import { createInitialState } from '../../src/core/rules';
import { createGame } from '../../src/game';
import { advanceDialogue, currentDialogue, startDialogue } from '../../src/systems/dialogue';
import { getActions, performAction } from '../../src/systems/interactions';
import { advancePhase } from '../../src/systems/phases';
import { questStatus } from '../../src/systems/progress';

describe('prologue save/restore', () => {
  it('survives reloads through the whole fixture story', () => {
    const storage = new MemoryStorage();
    let game = createGame(sampleContent, storage);
    expect(game.notice).toBeNull();

    advancePhase(game.world); // morning -> day
    expect(game.world.state.phase).toBe('day');
    game.world.transact([{ type: 'setFlag', flag: 'shift-closed', value: true }]);

    startDialogue(game.world, 'boss-closing');
    advanceDialogue(game.world);
    game = createGame(sampleContent, storage);
    expect(currentDialogue(game.world)).toMatchObject({ id: 'boss-closing', line: 1 });

    advanceDialogue(game.world);
    expect(currentDialogue(game.world)).toBeNull();
    expect(questStatus(game.world, 'find-supplier')).toBe('active');

    advancePhase(game.world); // day -> evening
    expect(game.world.state.phase).toBe('evening');
    performAction(game.world, 'npc-1', 'attack');
    performAction(game.world, 'npc-1', 'loot');
    performAction(game.world, 'npc-1', 'carry');

    game = createGame(sampleContent, storage);
    expect(game.world.state.entities['npc-1']).toMatchObject({ state: 'carried', location: 'truck' });
    expect(game.world.state.money).toBe(3);

    performAction(game.world, 'npc-1', 'process');
    expect(game.world.state.inventory.meat).toBe(7);
    expect(questStatus(game.world, 'find-supplier')).toBe('completed');
    expect(game.world.state.achievements).toEqual(['initiative']);

    game = createGame(sampleContent, storage);
    expect(getActions(game.world, 'npc-1').map((a) => a.id)).toEqual(['cancel']);

    const events: string[] = [];
    game.world.bus.on('*', (e) => events.push(e.type));
    performAction(game.world, 'npc-2', 'attack');
    performAction(game.world, 'npc-2', 'carry');
    performAction(game.world, 'npc-2', 'process');
    expect(game.world.state.inventory.meat).toBe(12);
    expect(game.world.state.achievements).toEqual(['initiative']);
    expect(events).not.toContain('achievementUnlocked');
  });

  it('recovers from a corrupt save and resets', () => {
    const storage = new MemoryStorage();
    storage.save(SAVE_KEY, 'not json');
    const game = createGame(sampleContent, storage);
    expect(game.notice).toContain('Save could not be loaded');
    expect(storage.load(SAVE_KEY + '.broken')).toBe('not json');
    expect(game.world.state.day).toBe(1);

    advancePhase(game.world);
    game.reset();
    expect(game.world.state.day).toBe(1);
    expect(game.world.state.phase).toBe('morning');
    const stored = storage.load(SAVE_KEY);
    expect(stored).not.toBeNull();
    expect(deserializeState(stored as string, sampleContent)).toEqual(createInitialState(sampleContent));
  });
});
