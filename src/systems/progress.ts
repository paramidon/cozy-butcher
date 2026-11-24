import type { World } from '../core/world';
import type { AchievementDef, GameEvent, GameState, Id, Notification, QuestDef, QuestStatus } from '../core/types';

export function questStatus(world: World, id: Id): QuestStatus {
  return world.state.quests[id] ?? 'inactive';
}

export function activeQuests(world: World): QuestDef[] {
  return world.content.quests.filter((q) => questStatus(world, q.id) === 'active');
}

export function listAchievements(world: World): { def: AchievementDef; unlocked: boolean }[] {
  return world.content.achievements.map((def) => ({
    def,
    unlocked: world.state.achievements.includes(def.id),
  }));
}

export function pendingNotifications(world: World): Notification[] {
  return [...world.state.notifications].sort((a, b) => a.seq - b.seq);
}

export function dismissNotification(world: World, seq: number): GameEvent[] {
  if (!world.state.notifications.some((n) => n.seq === seq)) return [];
  const next = structuredClone(world.state) as GameState;
  next.notifications = next.notifications.filter((n) => n.seq !== seq);
  return world.commit(next, [{ type: 'notificationDismissed', payload: { seq } }]);
}
