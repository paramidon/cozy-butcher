import { describe, expect, it } from 'vitest';
import { TARGET } from '../../src/core/types';
import type { Content, GameState } from '../../src/core/types';
import {
  LayoutError, inReach, movePlayer, nearestInReach, validateLayout, visibleEntities,
} from '../../src/ui/scene-model';
import type { SceneLayout } from '../../src/ui/scene-model';

const content = {
  resources: [],
  phases: [],
  dayStartPhase: 'morning',
  startMoney: 0,
  settings: {},
  strings: { cancel: 'Cancel' },
  actions: [{
    id: 'carry', label: 'Carry', requires: [],
    effects: [{ type: 'setEntityLocation', entity: TARGET, location: 'truck' }],
  }],
  entities: [{ id: 'thing', name: 'Thing', kind: 'x', initialState: 'a', states: { a: { actions: [] } } }],
  instances: ['a', 'b', 'c', 'd'].map((id) => ({ id, def: 'thing', location: 'home' })),
  dialogues: [],
  quests: [],
  achievements: [],
  triggers: [],
} as unknown as Content;

const layout: SceneLayout = {
  size: { w: 960, h: 540 }, reach: 90, playerStart: { x: 250, y: 300 }, playerSpeed: 220,
  areas: [], drops: { truck: { x: 200, y: 260 } },
  instances: {
    a: { x: 10, y: 10, icon: 'A', stateIcons: { hot: 'H' } },
    b: { x: 20, y: 20, icon: 'B', visibleIn: ['day'] },
    c: { x: 30, y: 30, icon: 'C' },
    d: { x: 40, y: 40, icon: 'D' },
  },
};

function stateOf(phase: string, ents: Record<string, [string, string]>): GameState {
  const entities: GameState['entities'] = {};
  for (const [id, [location, state]] of Object.entries(ents)) entities[id] = { def: 'thing', state, location };
  return { phase, entities } as unknown as GameState;
}

describe('movePlayer', () => {
  it('moves diagonally at normalised speed', () => {
    const p = movePlayer({ x: 100, y: 100 }, { x: 1, y: 1 }, 0.05, layout);
    expect(p.x).toBeCloseTo(107.78, 1);
    expect(p.y).toBeCloseTo(107.78, 1);
  });
  it('clamps dt to 0.1 s', () => {
    const p = movePlayer({ x: 100, y: 100 }, { x: 1, y: 1 }, 1, layout);
    expect(p.x).toBeCloseTo(115.56, 1);
    expect(p.y).toBeCloseTo(115.56, 1);
  });
  it('clamps to the scene border', () => {
    expect(movePlayer({ x: 959, y: 539 }, { x: 1, y: 1 }, 0.1, layout)).toEqual({ x: 960, y: 540 });
    expect(movePlayer({ x: 1, y: 1 }, { x: -1, y: -1 }, 0.1, layout)).toEqual({ x: 0, y: 0 });
  });
  it('does not move without direction', () => {
    const pos = { x: 5, y: 5 };
    expect(movePlayer(pos, { x: 0, y: 0 }, 0.1, layout)).toBe(pos);
  });
});

describe('reach', () => {
  it('inReach is inclusive at the limit', () => {
    expect(inReach({ x: 0, y: 0 }, { x: 90, y: 0 }, 90)).toBe(true);
    expect(inReach({ x: 0, y: 0 }, { x: 90.01, y: 0 }, 90)).toBe(false);
  });
  it('nearestInReach picks the closest or null', () => {
    const es = [
      { id: 'far', name: 'f', icon: '', pos: { x: 80, y: 0 } },
      { id: 'near', name: 'n', icon: '', pos: { x: 20, y: 0 } },
    ];
    expect(nearestInReach({ x: 0, y: 0 }, es, 90)?.id).toBe('near');
    expect(nearestInReach({ x: 500, y: 500 }, es, 90)).toBeNull();
  });
});

describe('visibleEntities', () => {
  it('hides offstage and out-of-phase home entities, applies stateIcons', () => {
    const st = stateOf('morning', {
      a: ['home', 'hot'], b: ['home', 'a'], c: ['offstage', 'a'], d: ['home', 'a'],
    });
    const list = visibleEntities(st, content, layout);
    expect(list.map((e) => e.id)).toEqual(['a', 'd']);
    expect(list[0].icon).toBe('H');
    expect(list[1].icon).toBe('D');
    expect(list[0].name).toBe('Thing');
  });
  it('shows phase-restricted entities in their phase', () => {
    const st = stateOf('day', { a: ['home', 'a'], b: ['home', 'a'], c: ['home', 'a'], d: ['home', 'a'] });
    expect(visibleEntities(st, content, layout).map((e) => e.id)).toContain('b');
  });
  it('stacks moved entities at the drop, ignoring visibleIn', () => {
    const st = stateOf('morning', {
      a: ['home', 'a'], b: ['truck', 'a'], c: ['truck', 'a'], d: ['offstage', 'a'],
    });
    const list = visibleEntities(st, content, layout);
    expect(list.find((e) => e.id === 'b')?.pos).toEqual({ x: 200, y: 260 });
    expect(list.find((e) => e.id === 'c')?.pos).toEqual({ x: 244, y: 260 });
  });
});

describe('validateLayout', () => {
  it('accepts a valid layout', () => {
    expect(validateLayout(structuredClone(layout), content).reach).toBe(90);
  });
  it('rejects a missing instance with an instances. path', () => {
    const raw = structuredClone(layout);
    delete (raw.instances as Record<string, unknown>).c;
    expect(() => validateLayout(raw, content)).toThrow(LayoutError);
    expect(() => validateLayout(raw, content)).toThrow(/^instances\./);
  });
  it('rejects unknown instances, bad numbers and missing drops', () => {
    const extra = structuredClone(layout) as unknown as { instances: Record<string, unknown> };
    extra.instances.zzz = { x: 0, y: 0, icon: 'Z' };
    expect(() => validateLayout(extra, content)).toThrow(/^instances\.zzz/);
    const bad = structuredClone(layout) as unknown as { instances: { a: { x: unknown } } };
    bad.instances.a.x = 'no';
    expect(() => validateLayout(bad, content)).toThrow(/^instances\.a\.x:/);
    const noDrop = structuredClone(layout);
    noDrop.drops = {};
    expect(() => validateLayout(noDrop, content)).toThrow(/^drops\.truck/);
    expect(() => validateLayout({ ...structuredClone(layout), reach: 0 }, content)).toThrow(/^reach/);
  });
});
