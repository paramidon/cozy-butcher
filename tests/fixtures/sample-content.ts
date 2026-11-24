import { TARGET } from '../../src/core/types';
import type { Content } from '../../src/core/types';

export const sampleContent: Content = {
  resources: [
    { id: 'meat', name: 'Meat', initial: 2 },
    { id: 'bun', name: 'Bun', initial: 5 },
    { id: 'patty', name: 'Patty', initial: 0 },
  ],
  phases: [
    {
      id: 'morning',
      name: 'Morning',
      next: 'day',
      advanceWhen: [],
      onEnter: [{ type: 'setFlag', flag: 'shift-closed', value: false }],
    },
    {
      id: 'day',
      name: 'Day',
      next: 'evening',
      advanceWhen: [{ type: 'flag', flag: 'shift-closed', value: true }],
      onEnter: [],
    },
    { id: 'evening', name: 'Evening', next: 'night', advanceWhen: [], onEnter: [] },
    { id: 'night', name: 'Night', next: null, advanceWhen: [], onEnter: [] },
  ],
  dayStartPhase: 'morning',
  startMoney: 0,
  settings: { salesTarget: 10 },
  strings: { cancel: 'Cancel' },
  actions: [
    {
      id: 'talk',
      label: 'Talk',
      requires: [],
      effects: [{ type: 'notify', kind: 'info', text: 'Hello!' }],
    },
    {
      id: 'attack',
      label: 'Attack',
      requires: [{ type: 'phase', phase: 'evening' }],
      effects: [{ type: 'setEntityState', entity: TARGET, state: 'defeated' }],
    },
    {
      id: 'loot',
      label: 'Loot',
      requires: [],
      effects: [
        { type: 'addMoney', amount: 3 },
        { type: 'setEntityState', entity: TARGET, state: 'looted' },
      ],
    },
    {
      id: 'carry',
      label: 'Carry',
      requires: [],
      effects: [
        { type: 'setEntityLocation', entity: TARGET, location: 'truck' },
        { type: 'setEntityState', entity: TARGET, state: 'carried' },
      ],
    },
    {
      id: 'process',
      label: 'Process',
      requires: [{ type: 'entityState', entity: TARGET, state: 'carried' }],
      effects: [
        { type: 'addResource', resource: 'meat', amount: 5 },
        { type: 'setEntityState', entity: TARGET, state: 'processed' },
      ],
    },
    {
      id: 'grind',
      label: 'Grind',
      requires: [{ type: 'resourceAtLeast', resource: 'meat', amount: 1 }],
      effects: [
        { type: 'addResource', resource: 'meat', amount: -1 },
        { type: 'addResource', resource: 'patty', amount: 1 },
      ],
    },
  ],
  entities: [
    {
      id: 'villager',
      name: 'Villager',
      kind: 'npc',
      initialState: 'alive',
      states: {
        alive: { actions: ['talk', 'attack'] },
        defeated: { actions: ['loot', 'carry'] },
        looted: { actions: ['carry'] },
        carried: { actions: ['process'] },
        processed: { actions: [] },
      },
    },
    {
      id: 'grinder',
      name: 'Grinder',
      kind: 'equipment',
      initialState: 'idle',
      states: { idle: { actions: ['grind'] } },
    },
  ],
  instances: [
    { id: 'npc-1', def: 'villager', location: 'street' },
    { id: 'npc-2', def: 'villager', location: 'street' },
    { id: 'grinder-1', def: 'grinder', location: 'truck' },
  ],
  dialogues: [
    {
      id: 'boss-closing',
      lines: [
        { speaker: 'boss', text: 'Great job!' },
        { speaker: 'player', text: 'Thanks' },
      ],
      once: true,
      onEnd: [{ type: 'startQuest', quest: 'find-supplier' }],
    },
  ],
  quests: [
    {
      id: 'find-supplier',
      title: 'Find a supplier',
      goal: 'Restock meat',
      completeWhen: [{ type: 'resourceAtLeast', resource: 'meat', amount: 5 }],
      onComplete: [{ type: 'notify', kind: 'quest', text: 'Quest complete: Find a supplier' }],
    },
  ],
  achievements: [
    { id: 'initiative', title: 'Entrepreneurial Spirit', description: 'Show initiative' },
  ],
  triggers: [
    {
      id: 'first-meat',
      on: 'resourceChanged',
      when: [
        { type: 'eventPayload', key: 'resource', equals: 'meat' },
        { type: 'eventNumberAtLeast', key: 'delta', min: 1 },
        { type: 'phase', phase: 'evening' },
      ],
      once: true,
      effects: [
        { type: 'unlockAchievement', achievement: 'initiative' },
        { type: 'notify', kind: 'achievement', text: 'Entrepreneurial Spirit' },
      ],
    },
  ],
};
