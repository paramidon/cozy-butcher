import { evaluateAll } from '../core/rules';
import { CANCEL_ACTION } from '../core/types';
import type { GameEvent, Id } from '../core/types';
import type { World } from '../core/world';

export class InteractionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InteractionError';
  }
}

export interface AvailableAction {
  id: Id;
  label: string;
  enabled: boolean;
}

function stateActionIds(world: World, entityId: Id): Id[] {
  const entity = world.state.entities[entityId];
  if (!entity) throw new InteractionError('unknown entity');
  const def = world.content.entities.find((e) => e.id === entity.def);
  const stateDef = def?.states[entity.state];
  if (!stateDef) throw new InteractionError('unknown entity state');
  return stateDef.actions;
}

export function getActions(world: World, entityId: Id): AvailableAction[] {
  const { content, state } = world;
  const result: AvailableAction[] = [];
  for (const id of stateActionIds(world, entityId)) {
    const action = content.actions.find((a) => a.id === id);
    if (!action) continue;
    result.push({
      id,
      label: action.label,
      enabled: evaluateAll(state, content, action.requires, { target: entityId }),
    });
  }
  result.push({ id: CANCEL_ACTION, label: content.strings.cancel ?? '', enabled: true });
  return result;
}

export function performAction(world: World, entityId: Id, actionId: Id): GameEvent[] {
  if (actionId === CANCEL_ACTION) return [];
  if (world.state.activeDialogue !== null) throw new InteractionError('dialogue active');
  const ids = stateActionIds(world, entityId);
  const action = ids.includes(actionId) ? world.content.actions.find((a) => a.id === actionId) : undefined;
  if (!action) throw new InteractionError('action not available');
  if (!evaluateAll(world.state, world.content, action.requires, { target: entityId })) {
    throw new InteractionError('action disabled');
  }
  return world.transact(action.effects, { target: entityId }, [
    { type: 'actionPerformed', payload: { entity: entityId, action: actionId } },
  ]);
}
