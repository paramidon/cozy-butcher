import { EventBus } from './events';
import { applyEffects, createInitialState, evaluateAll, TransactionError } from './rules';
import type { Content, Effect, EvalContext, GameEvent, GameState } from './types';

const MAX_PROCESSED_EVENTS = 1000;

export class World {
  readonly content: Content;
  readonly bus = new EventBus();
  private current: GameState;
  private listeners: Array<(state: Readonly<GameState>) => void> = [];

  constructor(content: Content, state?: GameState) {
    this.content = content;
    this.current = state ?? createInitialState(content);
  }

  get state(): Readonly<GameState> {
    return this.current;
  }

  transact(effects: Effect[], ctx: EvalContext = {}, extraEvents: GameEvent[] = []): GameEvent[] {
    const r = applyEffects(this.current, this.content, effects, ctx);
    return this.commit(r.state, [...extraEvents, ...r.events]);
  }

  commit(next: GameState, events: GameEvent[]): GameEvent[] {
    const content = this.content;
    let current = next;
    const queue: GameEvent[] = [...events];
    let i = 0;
    let processed = 0;

    for (;;) {
      while (i < queue.length) {
        const e = queue[i++] as GameEvent;
        processed++;
        if (processed > MAX_PROCESSED_EVENTS) throw new TransactionError('trigger loop');
        for (const trigger of content.triggers) {
          if (trigger.on !== e.type) continue;
          if (trigger.once && current.firedTriggers.includes(trigger.id)) continue;
          if (!evaluateAll(current, content, trigger.when, { event: e })) continue;
          const r = applyEffects(current, content, trigger.effects, { event: e });
          current = r.state;
          if (trigger.once) current.firedTriggers.push(trigger.id);
          queue.push(...r.events);
        }
      }

      let completedQuest = false;
      for (const quest of content.quests) {
        if (current.quests[quest.id] !== 'active') continue;
        if (quest.completeWhen.length === 0) continue;
        if (!evaluateAll(current, content, quest.completeWhen, {})) continue;
        const r = applyEffects(
          current,
          content,
          [{ type: 'completeQuest', quest: quest.id }, ...quest.onComplete],
          {},
        );
        current = r.state;
        queue.push(...r.events);
        completedQuest = true;
        break;
      }

      if (!completedQuest && i === queue.length) break;
    }

    this.current = current;
    for (const listener of [...this.listeners]) listener(this.current);
    for (const e of queue) this.bus.emit(e);
    return queue;
  }

  onCommit(listener: (state: Readonly<GameState>) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }
}
