import { describe, expect, it } from 'vitest';
import { sampleContent } from '../fixtures/sample-content';
import { createInitialState } from '../../src/core/rules';
import {
  MemoryStorage,
  SAVE_KEY,
  SaveError,
  deserializeState,
  loadGame,
  saveGame,
  serializeState,
} from '../../src/core/save';
import type { GameState } from '../../src/core/types';

function fileWith(edit: (s: GameState) => void): string {
  const s = createInitialState(sampleContent);
  edit(s);
  return serializeState(s);
}

describe('save', () => {
  it('round-trips a state with a dialogue and a notification', () => {
    const s = createInitialState(sampleContent);
    s.activeDialogue = { id: 'boss-closing', line: 1 };
    s.notifications.push({ seq: 1, kind: 'info', text: 'Hello!' });
    s.nextSeq = 2;
    s.flags['shift-closed'] = true;
    expect(deserializeState(serializeState(s), sampleContent)).toEqual(s);
  });

  it('rejects broken saves', () => {
    expect(() => deserializeState('{nope', sampleContent)).toThrow(SaveError);
    expect(() => deserializeState('{"format":"x"}', sampleContent)).toThrow(SaveError);
    const v2 = JSON.parse(fileWith(() => {}));
    v2.version = 2;
    expect(() => deserializeState(JSON.stringify(v2), sampleContent)).toThrow(SaveError);
    expect(() => deserializeState(fileWith((s) => { s.entities['npc-1']!.state = 'ghost'; }), sampleContent))
      .toThrow(/state\.entities\.npc-1\.state/);
    expect(() => deserializeState(fileWith((s) => { s.inventory.meat = -1; }), sampleContent)).toThrow(SaveError);
    expect(() => deserializeState(fileWith((s) => { s.quests['nope'] = 'active'; }), sampleContent))
      .toThrow(SaveError);
  });

  it('adds content missing from the save', () => {
    const f = JSON.parse(fileWith(() => {}));
    delete f.state.inventory.patty;
    delete f.state.entities['grinder-1'];
    const s = deserializeState(JSON.stringify(f), sampleContent);
    expect(s.inventory.patty).toBe(0);
    expect(s.entities['grinder-1']?.state).toBe('idle');
  });

  it('saves and loads through storage', () => {
    const storage = new MemoryStorage();
    expect(loadGame(storage, sampleContent)).toBeNull();
    const s = createInitialState(sampleContent);
    s.money = 7;
    saveGame(storage, s);
    expect(storage.load(SAVE_KEY)).not.toBeNull();
    expect(loadGame(storage, sampleContent)).toEqual(s);
  });
});
