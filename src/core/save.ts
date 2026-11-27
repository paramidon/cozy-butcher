import { createInitialState } from './rules';
import type { Content, GameState, Id } from './types';

export const SAVE_KEY = 'cozy-butcher.save';

export interface SaveStorage {
  load(key: string): string | null;
  save(key: string, data: string): void;
  remove(key: string): void;
}

export class MemoryStorage implements SaveStorage {
  private data = new Map<string, string>();
  load(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  save(key: string, data: string): void {
    this.data.set(key, data);
  }
  remove(key: string): void {
    this.data.delete(key);
  }
}

export class LocalSaveStorage implements SaveStorage {
  load(key: string): string | null {
    return window.localStorage.getItem(key);
  }
  save(key: string, data: string): void {
    window.localStorage.setItem(key, data);
  }
  remove(key: string): void {
    window.localStorage.removeItem(key);
  }
}

export class SaveError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SaveError';
  }
}

export interface SaveFile {
  format: 'cozy-butcher-save';
  version: 1;
  savedAt: string;
  state: GameState;
}

export function serializeState(state: GameState, now: Date = new Date()): string {
  const file: SaveFile = { format: 'cozy-butcher-save', version: 1, savedAt: now.toISOString(), state };
  return JSON.stringify(file);
}

type Obj = Record<string, unknown>;

function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function fail(path: string, message: string): never {
  throw new SaveError(`${path}: ${message}`);
}

function obj(v: unknown, path: string): Obj {
  if (!isObj(v)) fail(path, 'must be an object');
  return v;
}

function int(v: unknown, path: string, min: number): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min) fail(path, `must be an integer >= ${min}`);
  return v;
}

function idList(v: unknown, path: string, known: Set<Id>, what: string): Id[] {
  if (!Array.isArray(v)) fail(path, 'must be an array');
  v.forEach((x, i) => {
    if (typeof x !== 'string' || !known.has(x)) fail(`${path}[${i}]`, `unknown ${what}`);
  });
  return [...(v as Id[])];
}

export function deserializeState(json: string, content: Content): GameState {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new SaveError('Save is not valid JSON');
  }
  if (!isObj(raw)) throw new SaveError('Save is not an object');
  if (raw.format !== 'cozy-butcher-save') throw new SaveError('format: unknown save format');
  if (raw.version !== 1) throw new SaveError('version: unsupported save version');
  const s = obj(raw.state, 'state');
  const base = createInitialState(content);

  if (s.version !== 1) fail('state.version', 'must be 1');
  const day = int(s.day, 'state.day', 1);
  if (typeof s.phase !== 'string' || !content.phases.some((p) => p.id === s.phase)) {
    fail('state.phase', 'unknown phase');
  }
  const phase = s.phase;
  const money = int(s.money, 'state.money', 0);

  const inventory = { ...base.inventory };
  for (const [k, v] of Object.entries(obj(s.inventory, 'state.inventory'))) {
    if (!(k in base.inventory)) fail(`state.inventory.${k}`, 'unknown resource');
    inventory[k] = int(v, `state.inventory.${k}`, 0);
  }

  const settings = { ...base.settings };
  for (const [k, v] of Object.entries(obj(s.settings, 'state.settings'))) {
    if (!(k in base.settings)) fail(`state.settings.${k}`, 'unknown setting');
    if (typeof v !== 'number' || !Number.isFinite(v)) fail(`state.settings.${k}`, 'must be a finite number');
    settings[k] = v;
  }

  const entities = { ...base.entities };
  for (const [id, v] of Object.entries(obj(s.entities, 'state.entities'))) {
    const p = `state.entities.${id}`;
    const e = obj(v, p);
    const inst = content.instances.find((i) => i.id === id);
    if (!inst) fail(p, 'unknown entity');
    const def = content.entities.find((d) => d.id === e.def);
    if (!def || e.def !== inst.def) fail(`${p}.def`, 'unknown entity def');
    if (typeof e.state !== 'string' || !(e.state in def.states)) fail(`${p}.state`, 'unknown state');
    if (typeof e.location !== 'string') fail(`${p}.location`, 'must be a string');
    entities[id] = { def: def.id, state: e.state, location: e.location };
  }

  const quests = { ...base.quests };
  // First-shift saves predate the till counters. Paid guests are the durable receipts.
  if (day === 1 && 'revenue' in base.settings && !('revenue' in obj(s.settings, 'state.settings'))) {
    const sold = Object.values(entities).filter((e) => e.def === 'customer' && e.state === 'paid').length;
    const payment = content.actions.find((a) => a.id === 'take_payment')?.effects.find((e) => e.type === 'addMoney');
    if (payment?.type === 'addMoney') {
      settings.revenue = sold * payment.amount;
      settings.sold = sold;
    }
  }
  for (const [k, v] of Object.entries(obj(s.quests, 'state.quests'))) {
    if (!(k in base.quests)) fail(`state.quests.${k}`, 'unknown quest');
    if (v !== 'inactive' && v !== 'active' && v !== 'completed') fail(`state.quests.${k}`, 'invalid status');
    quests[k] = v;
  }

  const achievements = idList(
    s.achievements, 'state.achievements', new Set(content.achievements.map((a) => a.id)), 'achievement');
  const firedTriggers = idList(
    s.firedTriggers, 'state.firedTriggers', new Set(content.triggers.map((t) => t.id)), 'trigger');
  const seenDialogues = idList(
    s.seenDialogues, 'state.seenDialogues', new Set(content.dialogues.map((d) => d.id)), 'dialogue');

  let activeDialogue: GameState['activeDialogue'] = null;
  if (s.activeDialogue !== null) {
    const a = obj(s.activeDialogue, 'state.activeDialogue');
    const def = content.dialogues.find((d) => d.id === a.id);
    if (!def) fail('state.activeDialogue.id', 'unknown dialogue');
    const line = int(a.line, 'state.activeDialogue.line', 0);
    if (line >= def.lines.length) fail('state.activeDialogue.line', 'out of range');
    activeDialogue = { id: def.id, line };
  }

  if (!Array.isArray(s.notifications)) fail('state.notifications', 'must be an array');
  const kinds = ['info', 'success', 'quest', 'achievement', 'resource'];
  const notifications = s.notifications.map((n: unknown, i: number) => {
    const p = `state.notifications[${i}]`;
    const o = obj(n, p);
    const seq = int(o.seq, `${p}.seq`, 1);
    if (typeof o.kind !== 'string' || !kinds.includes(o.kind)) fail(`${p}.kind`, 'invalid kind');
    if (typeof o.text !== 'string') fail(`${p}.text`, 'must be a string');
    return { seq, kind: o.kind as GameState['notifications'][number]['kind'], text: o.text };
  });
  const nextSeq = int(s.nextSeq, 'state.nextSeq', 1);
  if (notifications.some((n) => n.seq >= nextSeq)) fail('state.nextSeq', 'must exceed every notification seq');

  const flags: Record<Id, boolean> = {};
  for (const [k, v] of Object.entries(obj(s.flags, 'state.flags'))) {
    if (typeof v !== 'boolean') fail(`state.flags.${k}`, 'must be a boolean');
    flags[k] = v;
  }

  return {
    version: 1,
    day,
    phase,
    money,
    inventory,
    settings,
    entities,
    quests,
    achievements,
    flags,
    firedTriggers,
    seenDialogues,
    activeDialogue,
    notifications,
    nextSeq,
  };
}

export function saveGame(storage: SaveStorage, state: GameState): void {
  storage.save(SAVE_KEY, serializeState(state));
}

export function loadGame(storage: SaveStorage, content: Content): GameState | null {
  const data = storage.load(SAVE_KEY);
  if (data === null) return null;
  return deserializeState(data, content);
}
