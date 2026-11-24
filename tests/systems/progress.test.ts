import { describe, expect, it } from 'vitest';
import { sampleContent } from '../fixtures/sample-content';
import { World } from '../../src/core/world';
import { advanceDialogue, startDialogue } from '../../src/systems/dialogue';
import {
  activeQuests,
  dismissNotification,
  listAchievements,
  pendingNotifications,
  questStatus,
} from '../../src/systems/progress';

describe('progress', () => {
  it('reports quests', () => {
    const world = new World(sampleContent);
    expect(activeQuests(world)).toEqual([]);
    expect(questStatus(world, 'find-supplier')).toBe('inactive');
    startDialogue(world, 'boss-closing');
    advanceDialogue(world);
    advanceDialogue(world);
    expect(activeQuests(world).map((q) => q.id)).toEqual(['find-supplier']);
    expect(questStatus(world, 'find-supplier')).toBe('active');
    world.transact([{ type: 'completeQuest', quest: 'find-supplier' }]);
    expect(questStatus(world, 'find-supplier')).toBe('completed');
  });

  it('lists achievements', () => {
    const world = new World(sampleContent);
    expect(listAchievements(world)).toEqual([{ def: sampleContent.achievements[0], unlocked: false }]);
    world.transact([{ type: 'unlockAchievement', achievement: 'initiative' }]);
    expect(listAchievements(world)[0]?.unlocked).toBe(true);
  });

  it('dismisses notifications', () => {
    const world = new World(sampleContent);
    world.transact([
      { type: 'notify', kind: 'info', text: 'a' },
      { type: 'notify', kind: 'info', text: 'b' },
    ]);
    expect(pendingNotifications(world).map((n) => n.seq)).toEqual([1, 2]);

    const events = dismissNotification(world, 1);
    expect(events).toEqual([{ type: 'notificationDismissed', payload: { seq: 1 } }]);
    expect(pendingNotifications(world).map((n) => n.seq)).toEqual([2]);

    const before = world.state;
    expect(dismissNotification(world, 99)).toEqual([]);
    expect(world.state).toBe(before);
  });
});
