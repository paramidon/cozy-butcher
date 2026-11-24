import { describe, expect, it } from 'vitest';
import { sampleContent } from '../fixtures/sample-content';
import { World } from '../../src/core/world';
import { advanceDialogue, currentDialogue, DialogueError, startDialogue } from '../../src/systems/dialogue';
import { questStatus } from '../../src/systems/progress';

describe('dialogue', () => {
  it('runs a once dialogue from start to end', () => {
    const world = new World(sampleContent);
    expect(currentDialogue(world)).toBeNull();

    startDialogue(world, 'boss-closing');
    expect(currentDialogue(world)).toEqual({
      id: 'boss-closing',
      line: 0,
      speaker: 'boss',
      text: 'Great job!',
      isLast: false,
    });

    const e1 = advanceDialogue(world);
    expect(e1.map((e) => e.type)).toEqual(['dialogueAdvanced']);
    expect(currentDialogue(world)).toMatchObject({ line: 1, isLast: true });

    const e2 = advanceDialogue(world);
    expect(e2.map((e) => e.type)).toEqual(['dialogueEnded', 'questStarted']);
    expect(currentDialogue(world)).toBeNull();
    expect(questStatus(world, 'find-supplier')).toBe('active');
    expect(world.state.seenDialogues).toEqual(['boss-closing']);
  });

  it('does not replay a once dialogue', () => {
    const world = new World(sampleContent);
    startDialogue(world, 'boss-closing');
    advanceDialogue(world);
    advanceDialogue(world);
    expect(startDialogue(world, 'boss-closing')).toEqual([]);
    expect(currentDialogue(world)).toBeNull();
  });

  it('throws when advancing with no active dialogue', () => {
    expect(() => advanceDialogue(new World(sampleContent))).toThrow(DialogueError);
  });
});
