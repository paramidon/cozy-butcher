import { describe, expect, it, vi } from 'vitest';
import { sampleContent } from '../fixtures/sample-content';
import { createInitialState, TransactionError } from '../../src/core/rules';
import { World } from '../../src/core/world';
import type { Content, GameEvent, GameState } from '../../src/core/types';

const plus5 = [{ type: 'addResource' as const, resource: 'meat', amount: 5 }];

function worldIn(phase: string, edit?: (s: GameState) => void, content: Content = sampleContent): World {
  const s = createInitialState(content);
  s.phase = phase;
  edit?.(s);
  return new World(content, s);
}

function types(events: GameEvent[]): string[] {
  return events.map((e) => e.type);
}

describe('World', () => {
  it('creates the initial state when none is given', () => {
    expect(new World(sampleContent).state).toEqual(createInitialState(sampleContent));
  });

  it('does not fire the evening trigger during the day', () => {
    const w = worldIn('day');
    const events = w.transact(plus5);
    expect(w.state.inventory.meat).toBe(7);
    expect(types(events)).not.toContain('achievementUnlocked');
  });

  it('fires the once-trigger in the evening and only once', () => {
    const w = worldIn('evening');
    const events = w.transact(plus5);
    expect(types(events).filter((t) => t === 'achievementUnlocked')).toHaveLength(1);
    expect(w.state.firedTriggers).toEqual(['first-meat']);
    expect(w.state.notifications[0]?.seq).toBe(1);
    const again = w.transact(plus5);
    expect(types(again)).not.toContain('achievementUnlocked');
    expect(w.state.achievements).toEqual(['initiative']);
  });

  it('completes an active quest once', () => {
    const w = worldIn('day', (s) => {
      s.quests['find-supplier'] = 'active';
    });
    const events = w.transact(plus5);
    expect(types(events)).toContain('questCompleted');
    expect(w.state.quests['find-supplier']).toBe('completed');
    expect(w.state.notifications.some((n) => n.text === 'Quest complete: Find a supplier')).toBe(true);
    const again = w.transact(plus5);
    expect(types(again)).not.toContain('questCompleted');
  });

  it('leaves state untouched and emits nothing when a trigger throws', () => {
    const content: Content = {
      ...sampleContent,
      triggers: [
        {
          id: 'bad',
          on: 'resourceChanged',
          when: [],
          once: true,
          effects: [{ type: 'addResource', resource: 'meat', amount: -100 }],
        },
      ],
    };
    const w = new World(content);
    const before = w.state;
    const seen: GameEvent[] = [];
    w.bus.on('*', (e) => seen.push(e));
    const onCommit = vi.fn();
    w.onCommit(onCommit);
    expect(() => w.transact(plus5)).toThrow(TransactionError);
    expect(w.state).toBe(before);
    expect(seen).toEqual([]);
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('detects a trigger loop', () => {
    const content: Content = {
      ...sampleContent,
      triggers: [
        {
          id: 'ping',
          on: 'custom',
          when: [{ type: 'eventPayload', key: 'name', equals: 'ping' }],
          once: false,
          effects: [{ type: 'emit', name: 'pong' }],
        },
        {
          id: 'pong',
          on: 'custom',
          when: [{ type: 'eventPayload', key: 'name', equals: 'pong' }],
          once: false,
          effects: [{ type: 'emit', name: 'ping' }],
        },
      ],
    };
    const w = new World(content);
    const before = w.state;
    expect(() => w.transact([{ type: 'emit', name: 'ping' }])).toThrow(/trigger loop/);
    expect(w.state).toBe(before);
  });

  it('emits on the bus in queue order after onCommit listeners', () => {
    const w = worldIn('evening');
    const log: string[] = [];
    w.onCommit(() => log.push('commit'));
    w.bus.on('*', (e) => log.push(e.type));
    const queue = w.transact(plus5);
    expect(log[0]).toBe('commit');
    expect(log.slice(1)).toEqual(types(queue));
  });
});
