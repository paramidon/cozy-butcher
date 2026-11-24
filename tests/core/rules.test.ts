import { describe, expect, it } from 'vitest';
import { sampleContent } from '../fixtures/sample-content';
import { TARGET } from '../../src/core/types';
import type { Condition, Content, GameState } from '../../src/core/types';
import {
  TransactionError,
  applyEffects,
  createInitialState,
  evaluateAll,
  evaluateCondition,
} from '../../src/core/rules';

const fresh = (): GameState => createInitialState(sampleContent);
const ev = (c: Condition, ctx = {}) => evaluateCondition(fresh(), sampleContent, c, ctx);

describe('createInitialState', () => {
  it('builds the starting state', () => {
    const s = fresh();
    expect(s.day).toBe(1);
    expect(s.phase).toBe('morning');
    expect(s.inventory).toEqual({ meat: 2, bun: 5, patty: 0 });
    expect(s.entities['npc-1']).toEqual({ def: 'villager', state: 'alive', location: 'street' });
    expect(s.quests['find-supplier']).toBe('inactive');
    expect(s.nextSeq).toBe(1);
  });
});

describe('evaluateCondition', () => {
  it('resourceAtLeast', () => {
    expect(ev({ type: 'resourceAtLeast', resource: 'meat', amount: 2 })).toBe(true);
    expect(ev({ type: 'resourceAtLeast', resource: 'meat', amount: 3 })).toBe(false);
  });
  it('moneyAtLeast', () => {
    expect(ev({ type: 'moneyAtLeast', amount: 0 })).toBe(true);
    expect(ev({ type: 'moneyAtLeast', amount: 1 })).toBe(false);
  });
  it('flag', () => {
    expect(ev({ type: 'flag', flag: 'x', value: false })).toBe(true);
    expect(ev({ type: 'flag', flag: 'x', value: true })).toBe(false);
  });
  it('phase', () => {
    expect(ev({ type: 'phase', phase: 'morning' })).toBe(true);
    expect(ev({ type: 'phase', phase: 'day' })).toBe(false);
  });
  it('dayAtLeast', () => {
    expect(ev({ type: 'dayAtLeast', day: 1 })).toBe(true);
    expect(ev({ type: 'dayAtLeast', day: 2 })).toBe(false);
  });
  it('questStatus', () => {
    expect(ev({ type: 'questStatus', quest: 'find-supplier', status: 'inactive' })).toBe(true);
    expect(ev({ type: 'questStatus', quest: 'find-supplier', status: 'active' })).toBe(false);
  });
  it('entityState, with and without TARGET', () => {
    expect(ev({ type: 'entityState', entity: 'npc-1', state: 'alive' })).toBe(true);
    expect(ev({ type: 'entityState', entity: 'npc-1', state: 'defeated' })).toBe(false);
    expect(ev({ type: 'entityState', entity: TARGET, state: 'alive' }, { target: 'npc-1' })).toBe(true);
    expect(ev({ type: 'entityState', entity: TARGET, state: 'defeated' }, { target: 'npc-1' })).toBe(false);
    expect(ev({ type: 'entityState', entity: TARGET, state: 'alive' })).toBe(false);
  });
  it('eventPayload', () => {
    const ctx = { event: { type: 'resourceChanged' as const, payload: { resource: 'meat' } } };
    expect(ev({ type: 'eventPayload', key: 'resource', equals: 'meat' }, ctx)).toBe(true);
    expect(ev({ type: 'eventPayload', key: 'resource', equals: 'bun' }, ctx)).toBe(false);
    expect(ev({ type: 'eventPayload', key: 'resource', equals: 'meat' })).toBe(false);
  });
  it('eventNumberAtLeast', () => {
    const ctx = { event: { type: 'resourceChanged' as const, payload: { delta: 3, s: 'x' } } };
    expect(ev({ type: 'eventNumberAtLeast', key: 'delta', min: 3 }, ctx)).toBe(true);
    expect(ev({ type: 'eventNumberAtLeast', key: 'delta', min: 4 }, ctx)).toBe(false);
    expect(ev({ type: 'eventNumberAtLeast', key: 's', min: 0 }, ctx)).toBe(false);
    expect(ev({ type: 'eventNumberAtLeast', key: 'delta', min: 0 })).toBe(false);
  });
  it('not and evaluateAll', () => {
    const t: Condition = { type: 'phase', phase: 'morning' };
    expect(ev({ type: 'not', condition: t })).toBe(false);
    expect(evaluateAll(fresh(), sampleContent, [], {})).toBe(true);
    expect(evaluateAll(fresh(), sampleContent, [t, { type: 'not', condition: t }], {})).toBe(false);
  });
});

describe('applyEffects', () => {
  it('rejects negative resource and leaves input untouched', () => {
    const s = fresh();
    expect(() =>
      applyEffects(s, sampleContent, [{ type: 'addResource', resource: 'meat', amount: -3 }], {}),
    ).toThrow(TransactionError);
    expect(s.inventory.meat).toBe(2);
  });
  it('is all-or-nothing', () => {
    const s = fresh();
    expect(() =>
      applyEffects(
        s,
        sampleContent,
        [
          { type: 'addResource', resource: 'meat', amount: 5 },
          { type: 'addResource', resource: 'bun', amount: -6 },
        ],
        {},
      ),
    ).toThrow(TransactionError);
    expect(s).toEqual(fresh());
  });
  it('adds resource with event; zero is a no-op', () => {
    const s = fresh();
    const r = applyEffects(s, sampleContent, [{ type: 'addResource', resource: 'meat', amount: 5 }], {});
    expect(r.state.inventory.meat).toBe(7);
    expect(s.inventory.meat).toBe(2);
    expect(r.events).toEqual([{ type: 'resourceChanged', payload: { resource: 'meat', delta: 5, total: 7 } }]);
    const z = applyEffects(s, sampleContent, [{ type: 'addResource', resource: 'meat', amount: 0 }], {});
    expect(z.events).toEqual([]);
  });
  it('unlockAchievement twice gives one event', () => {
    const e = { type: 'unlockAchievement' as const, achievement: 'initiative' };
    const r = applyEffects(fresh(), sampleContent, [e, e], {});
    expect(r.events.filter((x) => x.type === 'achievementUnlocked')).toHaveLength(1);
    expect(r.state.achievements).toEqual(['initiative']);
  });
  it('startDialogue', () => {
    const start = [{ type: 'startDialogue' as const, dialogue: 'boss-closing' }];
    const r = applyEffects(fresh(), sampleContent, start, {});
    expect(r.state.activeDialogue).toEqual({ id: 'boss-closing', line: 0 });
    expect(r.events).toEqual([{ type: 'dialogueStarted', payload: { dialogue: 'boss-closing' } }]);

    const seen = { ...fresh(), seenDialogues: ['boss-closing'] };
    const r2 = applyEffects(seen, sampleContent, start, {});
    expect(r2.state.activeDialogue).toBeNull();
    expect(r2.events).toEqual([]);

    const content: Content = {
      ...sampleContent,
      dialogues: [
        ...sampleContent.dialogues,
        { id: 'other', lines: [{ speaker: 'a', text: 'b' }], once: false, onEnd: [] },
      ],
    };
    const busy = { ...fresh(), activeDialogue: { id: 'other', line: 0 } };
    expect(() => applyEffects(busy, content, start, {})).toThrow(TransactionError);
  });
  it('notify and settings', () => {
    const r = applyEffects(
      fresh(),
      sampleContent,
      [
        { type: 'notify', kind: 'info', text: 'a' },
        { type: 'notify', kind: 'info', text: 'b' },
      ],
      {},
    );
    expect(r.state.notifications.map((n) => n.seq)).toEqual([1, 2]);
    expect(r.state.nextSeq).toBe(3);
    const m = applyEffects(fresh(), sampleContent, [{ type: 'multiplySetting', key: 'salesTarget', factor: 1.2 }], {});
    expect(m.state.settings.salesTarget).toBe(12);
    expect(m.events).toEqual([{ type: 'settingChanged', payload: { key: 'salesTarget', value: 12 } }]);
  });
  it('setEntityState with TARGET, invalid state, emit', () => {
    const r = applyEffects(
      fresh(),
      sampleContent,
      [{ type: 'setEntityState', entity: TARGET, state: 'processed' }],
      { target: 'npc-1' },
    );
    expect(r.events).toEqual([
      { type: 'entityStateChanged', payload: { entity: 'npc-1', from: 'alive', to: 'processed' } },
    ]);
    expect(() =>
      applyEffects(fresh(), sampleContent, [{ type: 'setEntityState', entity: 'npc-1', state: 'ghost' }], {}),
    ).toThrow(TransactionError);
    const e = applyEffects(fresh(), sampleContent, [{ type: 'emit', name: 'ping', payload: { a: 1 } }], {});
    expect(e.events).toEqual([{ type: 'custom', payload: { name: 'ping', a: 1 } }]);
  });
});
