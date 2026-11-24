import { applyEffects, evaluateAll } from '../core/rules';
import type { GameEvent, GameState, PhaseDef } from '../core/types';
import type { World } from '../core/world';

export class PhaseError extends Error {}

export function currentPhase(world: World): PhaseDef {
  const phase = world.content.phases.find((p) => p.id === world.state.phase);
  if (!phase) throw new PhaseError(`unknown phase: ${world.state.phase}`);
  return phase;
}

export function canAdvance(world: World): boolean {
  if (world.state.activeDialogue !== null) return false;
  return evaluateAll(world.state, world.content, currentPhase(world).advanceWhen, {});
}

export function advancePhase(world: World): GameEvent[] {
  if (!canAdvance(world)) throw new PhaseError('cannot advance phase');
  const { content } = world;
  const from = currentPhase(world);
  const next: GameState = structuredClone(world.state);
  const events: GameEvent[] = [];
  let toId: string;
  if (from.next !== null) {
    toId = from.next;
    next.phase = toId;
    events.push({ type: 'phaseChanged', payload: { from: from.id, to: toId, day: next.day } });
  } else {
    toId = content.dayStartPhase;
    next.day += 1;
    next.phase = toId;
    events.push({ type: 'phaseChanged', payload: { from: from.id, to: toId, day: next.day } });
    events.push({ type: 'dayStarted', payload: { day: next.day } });
  }
  const entered = content.phases.find((p) => p.id === toId);
  if (!entered) throw new PhaseError(`unknown phase: ${toId}`);
  const r = applyEffects(next, content, entered.onEnter, {});
  return world.commit(r.state, [...events, ...r.events]);
}
