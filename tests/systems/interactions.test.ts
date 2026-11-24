import { describe, expect, it } from 'vitest';
import { sampleContent } from '../fixtures/sample-content';
import { createInitialState } from '../../src/core/rules';
import { World } from '../../src/core/world';
import type { GameState } from '../../src/core/types';
import { getActions, InteractionError, performAction } from '../../src/systems/interactions';

function worldWith(edit: (s: GameState) => void = () => {}): World {
  const s = createInitialState(sampleContent);
  edit(s);
  return new World(sampleContent, s);
}
const evening = () => worldWith((s) => { s.phase = 'evening'; });

describe('interactions', () => {
  it('lists actions of the current state with cancel last', () => {
    const w = new World(sampleContent);
    expect(getActions(w, 'npc-1')).toEqual([
      { id: 'talk', label: 'Talk', enabled: true },
      { id: 'attack', label: 'Attack', enabled: false },
      { id: 'cancel', label: 'Cancel', enabled: true },
    ]);
  });

  it('cancel returns no events and does not commit', () => {
    const w = new World(sampleContent);
    const before = w.state;
    expect(performAction(w, 'npc-1', 'cancel')).toEqual([]);
    expect(w.state).toBe(before);
  });

  it('attack, loot, carry, process follow the state', () => {
    const w = evening();
    const ev = performAction(w, 'npc-1', 'attack');
    expect(ev[0]).toEqual({ type: 'actionPerformed', payload: { entity: 'npc-1', action: 'attack' } });
    expect(w.state.entities['npc-1']?.state).toBe('defeated');
    expect(performAction(w, 'npc-1', 'loot')[0]?.type).toBe('actionPerformed');
    expect(w.state.money).toBe(3);
    expect(w.state.entities['npc-1']?.state).toBe('looted');

    const w2 = evening();
    performAction(w2, 'npc-1', 'attack');
    performAction(w2, 'npc-1', 'carry');
    expect(w2.state.entities['npc-1']).toMatchObject({ location: 'truck', state: 'carried' });
    const ev2 = performAction(w2, 'npc-1', 'process');
    expect(ev2[0]?.type).toBe('actionPerformed');
    expect(w2.state.inventory.meat).toBe(7);
    expect(w2.state.entities['npc-1']?.state).toBe('processed');

    expect(getActions(w2, 'npc-1')).toEqual([{ id: 'cancel', label: 'Cancel', enabled: true }]);
    expect(() => performAction(w2, 'npc-1', 'process')).toThrow(InteractionError);
    expect(w2.state.inventory.meat).toBe(7);
  });

  it('rejects disabled and unavailable actions without changing state', () => {
    const w = new World(sampleContent);
    const before = w.state;
    expect(() => performAction(w, 'npc-1', 'attack')).toThrow('action disabled');
    expect(() => performAction(w, 'npc-1', 'loot')).toThrow('action not available');
    expect(w.state).toBe(before);
  });

  it('equipment actions depend on resources', () => {
    const w0 = worldWith((s) => { s.inventory.meat = 0; });
    expect(() => performAction(w0, 'grinder-1', 'grind')).toThrow(new InteractionError('action disabled'));
    const w1 = worldWith((s) => { s.inventory.meat = 1; });
    performAction(w1, 'grinder-1', 'grind');
    expect(w1.state.inventory.meat).toBe(0);
    expect(w1.state.inventory.patty).toBe(1);
  });

  it('rejects unknown entities and active dialogue', () => {
    const w = new World(sampleContent);
    expect(() => getActions(w, 'nobody')).toThrow(InteractionError);
    expect(() => performAction(w, 'nobody', 'talk')).toThrow(InteractionError);
    const d = worldWith((s) => { s.activeDialogue = { id: 'boss-closing', line: 0 }; });
    const before = d.state;
    expect(() => performAction(d, 'npc-1', 'talk')).toThrow('dialogue active');
    expect(d.state).toBe(before);
  });
});
