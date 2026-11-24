import { describe, expect, it } from 'vitest';
import { ContentError, validateContent } from '../../src/core/content';
import gameJson from '../../src/content/game.json';
import { sampleContent } from '../fixtures/sample-content';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function clone(): any {
  return structuredClone(sampleContent);
}

function expectPath(raw: unknown, path: string): void {
  try {
    validateContent(raw);
  } catch (e) {
    expect(e).toBeInstanceOf(ContentError);
    expect((e as ContentError).path).toBe(path);
    expect((e as ContentError).message.startsWith(`${path}: `)).toBe(true);
    return;
  }
  throw new Error(`expected ContentError at ${path}`);
}

describe('validateContent', () => {
  it('accepts the fixture unchanged and does not mutate it', () => {
    const before = structuredClone(sampleContent);
    const out = validateContent(sampleContent);
    expect(out).toEqual(sampleContent);
    expect(out).not.toBe(sampleContent);
    expect(sampleContent).toEqual(before);
  });

  it('accepts game.json with 4 phases', () => {
    expect(validateContent(gameJson).phases).toHaveLength(4);
  });

  it('fills defaults', () => {
    const c = clone();
    delete c.instances;
    delete c.triggers[0].once;
    delete c.dialogues[0].once;
    const out = validateContent(c);
    expect(out.instances).toEqual([]);
    expect(out.triggers[0].once).toBe(true);
    expect(out.dialogues[0].once).toBe(false);
  });

  it('rejects a duplicate resource id', () => {
    const c = clone();
    c.resources[1].id = 'meat';
    expectPath(c, 'resources[1].id');
  });

  it('rejects the reserved action id', () => {
    const c = clone();
    c.actions[0].id = 'cancel';
    expectPath(c, 'actions[0].id');
  });

  it('rejects an unknown phase.next', () => {
    const c = clone();
    c.phases[0].next = 'noon';
    expectPath(c, 'phases[0].next');
  });

  it('rejects a phase cycle', () => {
    const c = clone();
    c.phases[3].next = 'morning';
    expectPath(c, 'phases');
  });

  it('rejects an unknown resource', () => {
    const c = clone();
    c.actions[5].effects[0].resource = 'gold';
    expectPath(c, 'actions[5].effects[0].resource');
  });

  it('rejects an unknown state of a concrete entity', () => {
    const c = clone();
    c.actions[0].effects.push({ type: 'setEntityState', entity: 'npc-1', state: 'ghost' });
    expectPath(c, 'actions[0].effects[1].state');
  });

  it('rejects event conditions outside trigger.when', () => {
    const c = clone();
    c.actions[0].requires = [{ type: 'eventPayload', key: 'a', equals: 1 }];
    expectPath(c, 'actions[0].requires[0]');
    const d = clone();
    d.actions[0].requires = [{ type: 'not', condition: { type: 'eventPayload', key: 'a', equals: 1 } }];
    expectPath(d, 'actions[0].requires[0].condition');
  });

  it('rejects strings without cancel', () => {
    const c = clone();
    c.strings = {};
    expectPath(c, 'strings.cancel');
  });

  it('rejects a non-integer amount', () => {
    const c = clone();
    c.actions[5].effects[0].amount = 1.5;
    expectPath(c, 'actions[5].effects[0].amount');
  });
});
