import { applyEffects } from '../core/rules';
import type { World } from '../core/world';
import type { DialogueDef, GameEvent, GameState, Id } from '../core/types';

export class DialogueError extends Error {}

export interface DialogueView {
  id: Id;
  line: number;
  speaker: string;
  text: string;
  isLast: boolean;
}

function findDef(world: World, id: Id): DialogueDef {
  const def = world.content.dialogues.find((d) => d.id === id);
  if (!def) throw new DialogueError(`unknown dialogue: ${id}`);
  return def;
}

export function currentDialogue(world: World): DialogueView | null {
  const active = world.state.activeDialogue;
  if (!active) return null;
  const def = findDef(world, active.id);
  const line = def.lines[active.line];
  if (!line) throw new DialogueError(`dialogue ${active.id} has no line ${active.line}`);
  return {
    id: active.id,
    line: active.line,
    speaker: line.speaker,
    text: line.text,
    isLast: active.line === def.lines.length - 1,
  };
}

export function startDialogue(world: World, id: Id): GameEvent[] {
  return world.transact([{ type: 'startDialogue', dialogue: id }]);
}

export function advanceDialogue(world: World): GameEvent[] {
  const active = world.state.activeDialogue;
  if (!active) throw new DialogueError('no active dialogue');
  const def = findDef(world, active.id);
  const next = structuredClone(world.state) as GameState;
  const nextActive = next.activeDialogue;
  if (!nextActive) throw new DialogueError('no active dialogue');

  if (active.line < def.lines.length - 1) {
    nextActive.line += 1;
    return world.commit(next, [
      { type: 'dialogueAdvanced', payload: { dialogue: active.id, line: nextActive.line } },
    ]);
  }

  next.activeDialogue = null;
  if (!next.seenDialogues.includes(active.id)) next.seenDialogues.push(active.id);
  const ended: GameEvent = { type: 'dialogueEnded', payload: { dialogue: active.id } };
  const r = applyEffects(next, world.content, def.onEnd, {});
  return world.commit(r.state, [ended, ...r.events]);
}
