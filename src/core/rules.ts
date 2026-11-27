import { TARGET } from './types';
import type { Condition, Content, Effect, EvalContext, GameEvent, GameState, Id } from './types';

export class TransactionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TransactionError';
  }
}

function resolveTarget(entity: Id, ctx: EvalContext): Id | undefined {
  return entity === TARGET ? ctx.target : entity;
}

export function evaluateCondition(state: GameState, content: Content, c: Condition, ctx: EvalContext): boolean {
  switch (c.type) {
    case 'any':
      return c.conditions.some((condition) => evaluateCondition(state, content, condition, ctx));
    case 'settingAtLeast':
      return state.settings[c.key] >= state.settings[c.minimumKey];
    case 'resourceAtLeast':
      return (state.inventory[c.resource] ?? 0) >= c.amount;
    case 'moneyAtLeast':
      return state.money >= c.amount;
    case 'flag':
      return (state.flags[c.flag] ?? false) === c.value;
    case 'phase':
      return state.phase === c.phase;
    case 'dayAtLeast':
      return state.day >= c.day;
    case 'questStatus':
      return state.quests[c.quest] === c.status;
    case 'entityState': {
      const id = resolveTarget(c.entity, ctx);
      if (id === undefined) return false;
      return state.entities[id]?.state === c.state;
    }
    case 'eventPayload':
      return ctx.event !== undefined && ctx.event.payload[c.key] === c.equals;
    case 'eventNumberAtLeast': {
      if (ctx.event === undefined) return false;
      const v = ctx.event.payload[c.key];
      return typeof v === 'number' && v >= c.min;
    }
    case 'not':
      return !evaluateCondition(state, content, c.condition, ctx);
    default:
      return false;
  }
}

export function evaluateAll(state: GameState, content: Content, cs: Condition[], ctx: EvalContext): boolean {
  return cs.every((c) => evaluateCondition(state, content, c, ctx));
}

export interface EffectResult { state: GameState; events: GameEvent[]; }

export function applyEffects(state: GameState, content: Content, effects: Effect[], ctx: EvalContext): EffectResult {
  const s = structuredClone(state);
  const events: GameEvent[] = [];
  const emit = (type: GameEvent['type'], payload: GameEvent['payload']): void => {
    events.push({ type, payload });
  };
  const entityOf = (entity: Id) => {
    const id = resolveTarget(entity, ctx);
    if (id === undefined) throw new TransactionError('TARGET used without ctx.target');
    const e = s.entities[id];
    if (!e) throw new TransactionError(`Unknown entity: ${id}`);
    return { id, e };
  };

  for (const fx of effects) {
    switch (fx.type) {
      case 'incrementSetting': {
        s.settings[fx.key] += fx.amount;
        emit('settingChanged', { key: fx.key, value: s.settings[fx.key] });
        break;
      }
      case 'writeOff': {
        const quantity = s.inventory[fx.resource];
        s.inventory[fx.resource] = 0;
        s.settings[fx.countKey] = quantity;
        emit('settingChanged', { key: fx.countKey, value: quantity });
        if (quantity > 0) emit('resourceChanged', { resource: fx.resource, delta: -quantity, total: 0 });
        break;
      }
      case 'addResource': {
        const cur = s.inventory[fx.resource];
        if (cur === undefined) throw new TransactionError(`Unknown resource: ${fx.resource}`);
        const total = cur + fx.amount;
        if (total < 0) throw new TransactionError(`Resource ${fx.resource} would become negative`);
        if (fx.amount === 0) break;
        s.inventory[fx.resource] = total;
        emit('resourceChanged', { resource: fx.resource, delta: fx.amount, total });
        break;
      }
      case 'addMoney': {
        const total = s.money + fx.amount;
        if (total < 0) throw new TransactionError('Money would become negative');
        if (fx.amount === 0) break;
        s.money = total;
        emit('moneyChanged', { delta: fx.amount, total });
        break;
      }
      case 'setFlag': {
        const prev = s.flags[fx.flag] ?? false;
        s.flags[fx.flag] = fx.value;
        if (prev !== fx.value) emit('flagChanged', { flag: fx.flag, value: fx.value });
        break;
      }
      case 'setEntityState': {
        const { id, e } = entityOf(fx.entity);
        const def = content.entities.find((d) => d.id === e.def);
        if (!def || !(fx.state in def.states)) {
          throw new TransactionError(`State ${fx.state} is not defined for entity ${id}`);
        }
        if (e.state === fx.state) break;
        const from = e.state;
        e.state = fx.state;
        emit('entityStateChanged', { entity: id, from, to: fx.state });
        break;
      }
      case 'setEntityLocation': {
        const { id, e } = entityOf(fx.entity);
        if (e.location === fx.location) break;
        const from = e.location;
        e.location = fx.location;
        emit('entityLocationChanged', { entity: id, from, to: fx.location });
        break;
      }
      case 'startQuest': {
        const st = s.quests[fx.quest];
        if (st === undefined) throw new TransactionError(`Unknown quest: ${fx.quest}`);
        if (st !== 'inactive') break;
        s.quests[fx.quest] = 'active';
        emit('questStarted', { quest: fx.quest });
        break;
      }
      case 'completeQuest': {
        const st = s.quests[fx.quest];
        if (st === undefined) throw new TransactionError(`Unknown quest: ${fx.quest}`);
        if (st === 'completed') break;
        s.quests[fx.quest] = 'completed';
        emit('questCompleted', { quest: fx.quest });
        break;
      }
      case 'unlockAchievement': {
        if (!content.achievements.some((a) => a.id === fx.achievement)) {
          throw new TransactionError(`Unknown achievement: ${fx.achievement}`);
        }
        if (s.achievements.includes(fx.achievement)) break;
        s.achievements.push(fx.achievement);
        emit('achievementUnlocked', { achievement: fx.achievement });
        break;
      }
      case 'startDialogue': {
        const def = content.dialogues.find((d) => d.id === fx.dialogue);
        if (!def) throw new TransactionError(`Unknown dialogue: ${fx.dialogue}`);
        if (def.once && s.seenDialogues.includes(def.id)) break;
        if (s.activeDialogue) {
          if (s.activeDialogue.id === def.id) break;
          throw new TransactionError(`Dialogue ${s.activeDialogue.id} is already active`);
        }
        s.activeDialogue = { id: def.id, line: 0 };
        emit('dialogueStarted', { dialogue: def.id });
        break;
      }
      case 'notify': {
        const seq = s.nextSeq;
        s.notifications.push({ seq, kind: fx.kind, text: fx.text });
        s.nextSeq = seq + 1;
        emit('notification', { seq, kind: fx.kind, text: fx.text });
        break;
      }
      case 'setSetting': {
        if (s.settings[fx.key] === fx.value) break;
        s.settings[fx.key] = fx.value;
        emit('settingChanged', { key: fx.key, value: fx.value });
        break;
      }
      case 'multiplySetting': {
        const cur = s.settings[fx.key];
        if (cur === undefined) throw new TransactionError(`Unknown setting: ${fx.key}`);
        const value = Math.round(cur * fx.factor);
        if (value === cur) break;
        s.settings[fx.key] = value;
        emit('settingChanged', { key: fx.key, value });
        break;
      }
      case 'emit':
        emit('custom', { name: fx.name, ...(fx.payload ?? {}) });
        break;
      default:
        throw new TransactionError('Unknown effect type');
    }
  }
  return { state: s, events };
}

export function createInitialState(content: Content): GameState {
  const inventory: Record<Id, number> = {};
  for (const r of content.resources) inventory[r.id] = r.initial;
  const entities: GameState['entities'] = {};
  for (const inst of content.instances) {
    const def = content.entities.find((d) => d.id === inst.def);
    if (!def) throw new TransactionError(`Unknown entity def: ${inst.def}`);
    entities[inst.id] = { def: inst.def, state: def.initialState, location: inst.location };
  }
  const quests: GameState['quests'] = {};
  for (const q of content.quests) quests[q.id] = 'inactive';
  return {
    version: 1,
    day: 1,
    phase: content.dayStartPhase,
    money: content.startMoney,
    inventory,
    settings: { ...content.settings },
    entities,
    quests,
    achievements: [],
    flags: {},
    firedTriggers: [],
    seenDialogues: [],
    activeDialogue: null,
    notifications: [],
    nextSeq: 1,
  };
}
