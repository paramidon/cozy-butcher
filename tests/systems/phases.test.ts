import { describe, expect, it } from 'vitest';
import { advancePhase, canAdvance, currentPhase, PhaseError } from '../../src/systems/phases';
import { World } from '../../src/core/world';
import type { GameEvent } from '../../src/core/types';
import { sampleContent } from '../fixtures/sample-content';

function toDay(world: World): void {
  advancePhase(world);
}

describe('phases', () => {
  it('advances morning to day', () => {
    const world = new World(sampleContent);
    expect(currentPhase(world).id).toBe('morning');
    const events = advancePhase(world);
    expect(events).toContainEqual({ type: 'phaseChanged', payload: { from: 'morning', to: 'day', day: 1 } });
    expect(world.state.phase).toBe('day');
  });

  it('blocks day until shift-closed is set', () => {
    const world = new World(sampleContent);
    toDay(world);
    const before = world.state;
    expect(canAdvance(world)).toBe(false);
    expect(() => advancePhase(world)).toThrow(PhaseError);
    expect(world.state).toBe(before);
    world.transact([{ type: 'setFlag', flag: 'shift-closed', value: true }]);
    expect(canAdvance(world)).toBe(true);
    advancePhase(world);
    expect(world.state.phase).toBe('evening');
  });

  it('rolls over to the next day', () => {
    const world = new World(sampleContent);
    toDay(world);
    world.transact([{ type: 'setFlag', flag: 'shift-closed', value: true }]);
    advancePhase(world);
    advancePhase(world);
    expect(world.state.phase).toBe('night');
    const seen: GameEvent[] = [];
    world.bus.on('*', (e) => seen.push(e));
    const events = advancePhase(world);
    expect(events.slice(0, 2)).toEqual([
      { type: 'phaseChanged', payload: { from: 'night', to: 'morning', day: 2 } },
      { type: 'dayStarted', payload: { day: 2 } },
    ]);
    expect(seen.slice(0, 2)).toEqual(events.slice(0, 2));
    expect(world.state.day).toBe(2);
    expect(world.state.phase).toBe('morning');
    expect(world.state.flags['shift-closed']).toBe(false);
  });

  it('blocks while a dialogue is active', () => {
    const world = new World(sampleContent);
    world.transact([{ type: 'startDialogue', dialogue: 'boss-closing' }]);
    expect(canAdvance(world)).toBe(false);
    expect(() => advancePhase(world)).toThrow(PhaseError);
  });
});
