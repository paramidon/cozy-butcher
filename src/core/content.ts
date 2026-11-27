import { CANCEL_ACTION, GAME_EVENT_TYPES, TARGET } from './types';
import type {
  AchievementDef,
  ActionDef,
  Condition,
  Content,
  DialogueDef,
  Effect,
  EntityDef,
  EntityInstanceDef,
  GameEventType,
  PhaseDef,
  QuestDef,
  ResourceDef,
  Scalar,
  TriggerDef,
} from './types';

export class ContentError extends Error {
  constructor(
    readonly path: string,
    message: string,
  ) {
    super(`${path}: ${message}`);
    this.name = 'ContentError';
  }
}

const ID_PATTERN = /^[a-z0-9][a-z0-9._-]*$/;
const NOTIFICATION_KINDS = ['info', 'success', 'quest', 'achievement', 'resource'];
const QUEST_STATUSES = ['inactive', 'active', 'completed'];

type Obj = Record<string, unknown>;

function fail(path: string, reason: string): never {
  throw new ContentError(path, reason);
}

function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function obj(v: unknown, path: string): Obj {
  if (!isObj(v)) fail(path, 'must be an object');
  return v;
}

function str(v: unknown, path: string): string {
  if (typeof v !== 'string') fail(path, 'must be a string');
  return v;
}

function bool(v: unknown, path: string): boolean {
  if (typeof v !== 'boolean') fail(path, 'must be a boolean');
  return v;
}

function int(v: unknown, path: string): number {
  if (typeof v !== 'number' || !Number.isInteger(v)) fail(path, 'must be an integer');
  return v;
}

function finite(v: unknown, path: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) fail(path, 'must be a finite number');
  return v;
}

function arr(v: unknown, path: string, optional: boolean): unknown[] {
  if (v === undefined && optional) return [];
  if (!Array.isArray(v)) fail(path, 'must be an array');
  return v;
}

function idOf(v: unknown, path: string): string {
  const s = str(v, path);
  if (!ID_PATTERN.test(s)) fail(path, `invalid id "${s}"`);
  return s;
}

function scalar(v: unknown, path: string): Scalar {
  if (typeof v === 'string' || typeof v === 'boolean') return v;
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  return fail(path, 'must be a string, boolean or finite number');
}

/** Checks pattern and uniqueness of the `id` of every item of an array-valued field. */
function collectIds(items: unknown[], field: string, reserved?: string): Set<string> {
  const seen = new Set<string>();
  items.forEach((item, i) => {
    const path = `${field}[${i}].id`;
    const id = idOf(obj(item, `${field}[${i}]`).id, path);
    if (reserved !== undefined && id === reserved) fail(path, `id "${id}" is reserved`);
    if (seen.has(id)) fail(path, `duplicate id "${id}"`);
    seen.add(id);
  });
  return seen;
}

interface Refs {
  resources: Set<string>;
  phases: Set<string>;
  actions: Set<string>;
  quests: Set<string>;
  achievements: Set<string>;
  dialogues: Set<string>;
  settings: Set<string>;
  /** instance id -> state ids of its def */
  instances: Map<string, Set<string>>;
  /** every state id of every entity def */
  allStates: Set<string>;
}

function ref(set: Set<string>, v: unknown, path: string, what: string): string {
  const id = str(v, path);
  if (!set.has(id)) fail(path, `unknown ${what} "${id}"`);
  return id;
}

function entityRef(refs: Refs, v: unknown, path: string): string {
  const id = str(v, path);
  if (id !== TARGET && !refs.instances.has(id)) fail(path, `unknown entity "${id}"`);
  return id;
}

function entityState(refs: Refs, entity: string, v: unknown, path: string): string {
  const state = str(v, path);
  const states = entity === TARGET ? refs.allStates : refs.instances.get(entity);
  if (!states || !states.has(state)) {
    fail(path, entity === TARGET ? `unknown state "${state}"` : `unknown state "${state}" for entity "${entity}"`);
  }
  return state;
}

function condition(refs: Refs, raw: unknown, path: string, allowEvent: boolean): Condition {
  const c = obj(raw, path);
  const type = str(c.type, `${path}.type`);
  const p = (k: string): string => `${path}.${k}`;
  switch (type) {
    case 'any':
      return { type, conditions: conditions(refs, c.conditions, p('conditions'), allowEvent) };
    case 'settingAtLeast':
      return { type, key: ref(refs.settings, c.key, p('key'), 'setting'),
        minimumKey: ref(refs.settings, c.minimumKey, p('minimumKey'), 'setting') };
    case 'resourceAtLeast':
      return {
        type,
        resource: ref(refs.resources, c.resource, p('resource'), 'resource'),
        amount: int(c.amount, p('amount')),
      };
    case 'moneyAtLeast':
      return { type, amount: int(c.amount, p('amount')) };
    case 'flag':
      return { type, flag: idOf(c.flag, p('flag')), value: bool(c.value, p('value')) };
    case 'phase':
      return { type, phase: ref(refs.phases, c.phase, p('phase'), 'phase') };
    case 'dayAtLeast':
      return { type, day: int(c.day, p('day')) };
    case 'questStatus': {
      const quest = ref(refs.quests, c.quest, p('quest'), 'quest');
      const status = str(c.status, p('status'));
      if (!QUEST_STATUSES.includes(status)) fail(p('status'), `unknown quest status "${status}"`);
      return { type, quest, status: status as 'inactive' | 'active' | 'completed' };
    }
    case 'entityState': {
      const entity = entityRef(refs, c.entity, p('entity'));
      return { type, entity, state: entityState(refs, entity, c.state, p('state')) };
    }
    case 'eventPayload':
      if (!allowEvent) fail(path, 'eventPayload is only allowed in trigger.when');
      return { type, key: str(c.key, p('key')), equals: scalar(c.equals, p('equals')) };
    case 'eventNumberAtLeast':
      if (!allowEvent) fail(path, 'eventNumberAtLeast is only allowed in trigger.when');
      return { type, key: str(c.key, p('key')), min: finite(c.min, p('min')) };
    case 'not':
      return { type, condition: condition(refs, c.condition, p('condition'), allowEvent) };
    default:
      return fail(`${path}.type`, `unknown condition type "${type}"`);
  }
}

function conditions(refs: Refs, raw: unknown, path: string, allowEvent = false): Condition[] {
  return arr(raw, path, true).map((c, i) => condition(refs, c, `${path}[${i}]`, allowEvent));
}

function effect(refs: Refs, raw: unknown, path: string): Effect {
  const e = obj(raw, path);
  const type = str(e.type, `${path}.type`);
  const p = (k: string): string => `${path}.${k}`;
  switch (type) {
    case 'incrementSetting':
      return { type, key: ref(refs.settings, e.key, p('key'), 'setting'), amount: int(e.amount, p('amount')) };
    case 'writeOff':
      return { type, resource: ref(refs.resources, e.resource, p('resource'), 'resource'),
        countKey: ref(refs.settings, e.countKey, p('countKey'), 'setting') };
    case 'addResource':
      return {
        type,
        resource: ref(refs.resources, e.resource, p('resource'), 'resource'),
        amount: int(e.amount, p('amount')),
      };
    case 'addMoney':
      return { type, amount: int(e.amount, p('amount')) };
    case 'setFlag':
      return { type, flag: idOf(e.flag, p('flag')), value: bool(e.value, p('value')) };
    case 'setEntityState': {
      const entity = entityRef(refs, e.entity, p('entity'));
      return { type, entity, state: entityState(refs, entity, e.state, p('state')) };
    }
    case 'setEntityLocation':
      return {
        type,
        entity: entityRef(refs, e.entity, p('entity')),
        location: idOf(e.location, p('location')),
      };
    case 'startQuest':
    case 'completeQuest':
      return { type, quest: ref(refs.quests, e.quest, p('quest'), 'quest') };
    case 'unlockAchievement':
      return { type, achievement: ref(refs.achievements, e.achievement, p('achievement'), 'achievement') };
    case 'startDialogue':
      return { type, dialogue: ref(refs.dialogues, e.dialogue, p('dialogue'), 'dialogue') };
    case 'notify': {
      const kind = str(e.kind, p('kind'));
      if (!NOTIFICATION_KINDS.includes(kind)) fail(p('kind'), `unknown notification kind "${kind}"`);
      return {
        type,
        kind: kind as 'info' | 'success' | 'quest' | 'achievement' | 'resource',
        text: str(e.text, p('text')),
      };
    }
    case 'setSetting':
      return {
        type,
        key: ref(refs.settings, e.key, p('key'), 'setting'),
        value: finite(e.value, p('value')),
      };
    case 'multiplySetting': {
      const key = ref(refs.settings, e.key, p('key'), 'setting');
      const factor = finite(e.factor, p('factor'));
      if (factor <= 0) fail(p('factor'), 'must be greater than 0');
      return { type, key, factor };
    }
    case 'emit': {
      const name = str(e.name, p('name'));
      if (e.payload === undefined) return { type, name };
      const payload: Record<string, Scalar> = {};
      for (const [k, v] of Object.entries(obj(e.payload, p('payload')))) {
        payload[k] = scalar(v, `${p('payload')}.${k}`);
      }
      return { type, name, payload };
    }
    default:
      return fail(`${path}.type`, `unknown effect type "${type}"`);
  }
}

function effects(refs: Refs, raw: unknown, path: string): Effect[] {
  return arr(raw, path, true).map((e, i) => effect(refs, e, `${path}[${i}]`));
}

export function validateContent(raw: unknown): Content {
  const root = obj(raw, 'content');

  // Step 1: required fields and defaults of the top level.
  const resourcesRaw = arr(root.resources, 'resources', false);
  const phasesRaw = arr(root.phases, 'phases', false);
  if (root.dayStartPhase === undefined) fail('dayStartPhase', 'is required');
  const dayStartPhase = str(root.dayStartPhase, 'dayStartPhase');
  const actionsRaw = arr(root.actions, 'actions', true);
  const entitiesRaw = arr(root.entities, 'entities', true);
  const instancesRaw = arr(root.instances, 'instances', true);
  const dialoguesRaw = arr(root.dialogues, 'dialogues', true);
  const questsRaw = arr(root.quests, 'quests', true);
  const achievementsRaw = arr(root.achievements, 'achievements', true);
  const triggersRaw = arr(root.triggers, 'triggers', true);

  const startMoney = root.startMoney === undefined ? 0 : int(root.startMoney, 'startMoney');
  if (startMoney < 0) fail('startMoney', 'must be >= 0');

  const settings: Record<string, number> = {};
  if (root.settings !== undefined) {
    for (const [k, v] of Object.entries(obj(root.settings, 'settings'))) {
      settings[k] = finite(v, `settings.${k}`);
    }
  }

  if (root.strings === undefined) fail('strings', 'is required');
  const strings: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj(root.strings, 'strings'))) strings[k] = str(v, `strings.${k}`);
  if (!(CANCEL_ACTION in strings)) fail('strings.cancel', 'is required');

  // Step 3: ids and uniqueness per kind.
  const resourceIds = collectIds(resourcesRaw, 'resources');
  const phaseIds = collectIds(phasesRaw, 'phases');
  const actionIds = collectIds(actionsRaw, 'actions', CANCEL_ACTION);
  const entityIds = collectIds(entitiesRaw, 'entities');
  collectIds(instancesRaw, 'instances');
  const dialogueIds = collectIds(dialoguesRaw, 'dialogues');
  const questIds = collectIds(questsRaw, 'quests');
  const achievementIds = collectIds(achievementsRaw, 'achievements');
  collectIds(triggersRaw, 'triggers');

  // Step 5 (part): entity defs and instances, needed to resolve entity references.
  const entityStates = new Map<string, Set<string>>();
  const entities: EntityDef[] = entitiesRaw.map((item, i) => {
    const path = `entities[${i}]`;
    const e = obj(item, path);
    const states: EntityDef['states'] = {};
    for (const [sid, sraw] of Object.entries(obj(e.states, `${path}.states`))) {
      const sp = `${path}.states.${sid}`;
      if (!ID_PATTERN.test(sid)) fail(sp, `invalid id "${sid}"`);
      const acts = arr(obj(sraw, sp).actions, `${sp}.actions`, true);
      states[sid] = {
        actions: acts.map((a, j) => ref(actionIds, a, `${sp}.actions[${j}]`, 'action')),
      };
    }
    const id = e.id as string;
    entityStates.set(id, new Set(Object.keys(states)));
    const initialState = str(e.initialState, `${path}.initialState`);
    if (!(initialState in states)) fail(`${path}.initialState`, `unknown state "${initialState}"`);
    return { id, name: str(e.name, `${path}.name`), kind: str(e.kind, `${path}.kind`), initialState, states };
  });

  const instanceStates = new Map<string, Set<string>>();
  const instances: EntityInstanceDef[] = instancesRaw.map((item, i) => {
    const path = `instances[${i}]`;
    const o = obj(item, path);
    const def = ref(entityIds, o.def, `${path}.def`, 'entity def');
    instanceStates.set(o.id as string, entityStates.get(def) as Set<string>);
    return { id: o.id as string, def, location: idOf(o.location, `${path}.location`) };
  });
  const allStates = new Set<string>();
  for (const s of entityStates.values()) for (const x of s) allStates.add(x);

  const refs: Refs = {
    resources: resourceIds,
    phases: phaseIds,
    actions: actionIds,
    quests: questIds,
    achievements: achievementIds,
    dialogues: dialogueIds,
    settings: new Set(Object.keys(settings)),
    instances: instanceStates,
    allStates,
  };

  // Steps 2, 4, 5: defaults, numbers and references of every remaining kind.
  const resources: ResourceDef[] = resourcesRaw.map((item, i) => {
    const path = `resources[${i}]`;
    const r = obj(item, path);
    const initial = int(r.initial, `${path}.initial`);
    if (initial < 0) fail(`${path}.initial`, 'must be >= 0');
    return { id: r.id as string, name: str(r.name, `${path}.name`), initial };
  });

  const phases: PhaseDef[] = phasesRaw.map((item, i) => {
    const path = `phases[${i}]`;
    const ph = obj(item, path);
    const next = ph.next === null ? null : ref(phaseIds, ph.next, `${path}.next`, 'phase');
    return {
      id: ph.id as string,
      name: str(ph.name, `${path}.name`),
      next,
      advanceWhen: conditions(refs, ph.advanceWhen, `${path}.advanceWhen`),
      onEnter: effects(refs, ph.onEnter, `${path}.onEnter`),
    };
  });
  if (!phaseIds.has(dayStartPhase)) fail('dayStartPhase', `unknown phase "${dayStartPhase}"`);

  const actions: ActionDef[] = actionsRaw.map((item, i) => {
    const path = `actions[${i}]`;
    const a = obj(item, path);
    return {
      id: a.id as string,
      label: str(a.label, `${path}.label`),
      requires: conditions(refs, a.requires, `${path}.requires`),
      effects: effects(refs, a.effects, `${path}.effects`),
    };
  });

  const dialogues: DialogueDef[] = dialoguesRaw.map((item, i) => {
    const path = `dialogues[${i}]`;
    const d = obj(item, path);
    const linesRaw = arr(d.lines, `${path}.lines`, false);
    if (linesRaw.length < 1) fail(`${path}.lines`, 'must have at least one line');
    return {
      id: d.id as string,
      lines: linesRaw.map((l, j) => {
        const lo = obj(l, `${path}.lines[${j}]`);
        return {
          speaker: str(lo.speaker, `${path}.lines[${j}].speaker`),
          text: str(lo.text, `${path}.lines[${j}].text`),
        };
      }),
      once: d.once === undefined ? false : bool(d.once, `${path}.once`),
      onEnd: effects(refs, d.onEnd, `${path}.onEnd`),
    };
  });

  const quests: QuestDef[] = questsRaw.map((item, i) => {
    const path = `quests[${i}]`;
    const q = obj(item, path);
    return {
      id: q.id as string,
      title: str(q.title, `${path}.title`),
      goal: str(q.goal, `${path}.goal`),
      completeWhen: conditions(refs, q.completeWhen, `${path}.completeWhen`),
      onComplete: effects(refs, q.onComplete, `${path}.onComplete`),
    };
  });

  const achievements: AchievementDef[] = achievementsRaw.map((item, i) => {
    const path = `achievements[${i}]`;
    const a = obj(item, path);
    return {
      id: a.id as string,
      title: str(a.title, `${path}.title`),
      description: str(a.description, `${path}.description`),
    };
  });

  const triggers: TriggerDef[] = triggersRaw.map((item, i) => {
    const path = `triggers[${i}]`;
    const t = obj(item, path);
    const on = str(t.on, `${path}.on`);
    if (!(GAME_EVENT_TYPES as readonly string[]).includes(on)) fail(`${path}.on`, `unknown event type "${on}"`);
    return {
      id: t.id as string,
      on: on as GameEventType,
      when: conditions(refs, t.when, `${path}.when`, true),
      effects: effects(refs, t.effects, `${path}.effects`),
      once: t.once === undefined ? true : bool(t.once, `${path}.once`),
    };
  });

  // Step 6: the chain from dayStartPhase visits every phase once and ends at next: null.
  const byId = new Map(phases.map((p) => [p.id, p]));
  const visited = new Set<string>();
  let cursor: string | null = dayStartPhase;
  while (cursor !== null) {
    if (visited.has(cursor)) fail('phases', `phase cycle at "${cursor}"`);
    visited.add(cursor);
    cursor = (byId.get(cursor) as PhaseDef).next;
  }
  for (const p of phases) {
    if (!visited.has(p.id)) fail('phases', `phase "${p.id}" is not reachable from dayStartPhase`);
  }

  return {
    resources,
    phases,
    dayStartPhase,
    startMoney,
    settings,
    strings,
    actions,
    entities,
    instances,
    dialogues,
    quests,
    achievements,
    triggers,
  };
}
