export type Id = string;
export const TARGET = '$target';          // in effects/conditions: the entity the action is performed on
export const CANCEL_ACTION = 'cancel';    // reserved action id, never defined in content

export type QuestStatus = 'inactive' | 'active' | 'completed';
export type NotificationKind = 'info' | 'success' | 'quest' | 'achievement' | 'resource';
export type Scalar = string | number | boolean;

export const GAME_EVENT_TYPES = [
  'resourceChanged', 'moneyChanged', 'flagChanged', 'settingChanged',
  'entityStateChanged', 'entityLocationChanged',
  'questStarted', 'questCompleted', 'achievementUnlocked',
  'dialogueStarted', 'dialogueAdvanced', 'dialogueEnded',
  'notification', 'notificationDismissed',
  'phaseChanged', 'dayStarted', 'actionPerformed', 'custom',
] as const;
export type GameEventType = (typeof GAME_EVENT_TYPES)[number];
export interface GameEvent { type: GameEventType; payload: Record<string, Scalar>; }

export type Condition =
  | { type: 'any'; conditions: Condition[] }
  | { type: 'settingAtLeast'; key: Id; minimumKey: Id }
  | { type: 'resourceAtLeast'; resource: Id; amount: number }
  | { type: 'moneyAtLeast'; amount: number }
  | { type: 'flag'; flag: Id; value: boolean }
  | { type: 'phase'; phase: Id }
  | { type: 'dayAtLeast'; day: number }
  | { type: 'questStatus'; quest: Id; status: QuestStatus }
  | { type: 'entityState'; entity: Id; state: Id }            // entity may be TARGET
  | { type: 'eventPayload'; key: string; equals: Scalar }     // only with an event in the context
  | { type: 'eventNumberAtLeast'; key: string; min: number }  // only with an event in the context
  | { type: 'not'; condition: Condition };

export type Effect =
  | { type: 'incrementSetting'; key: Id; amount: number }
  | { type: 'writeOff'; resource: Id; countKey: Id }
  | { type: 'addResource'; resource: Id; amount: number }     // amount may be negative
  | { type: 'addMoney'; amount: number }
  | { type: 'setFlag'; flag: Id; value: boolean }
  | { type: 'setEntityState'; entity: Id; state: Id }         // entity may be TARGET
  | { type: 'setEntityLocation'; entity: Id; location: Id }   // entity may be TARGET
  | { type: 'startQuest'; quest: Id }
  | { type: 'completeQuest'; quest: Id }
  | { type: 'unlockAchievement'; achievement: Id }
  | { type: 'startDialogue'; dialogue: Id }
  | { type: 'notify'; kind: NotificationKind; text: string }
  | { type: 'setSetting'; key: string; value: number }
  | { type: 'multiplySetting'; key: string; factor: number }  // result rounded to the nearest integer
  | { type: 'emit'; name: string; payload?: Record<string, Scalar> };

export interface ResourceDef { id: Id; name: string; initial: number; }
export interface PhaseDef { id: Id; name: string; next: Id | null; advanceWhen: Condition[]; onEnter: Effect[]; }
export interface ActionDef { id: Id; label: string; requires: Condition[]; effects: Effect[]; }
export interface EntityStateDef { actions: Id[]; }
export interface EntityDef { id: Id; name: string; kind: string; initialState: Id; states: Record<Id, EntityStateDef>; }
export interface EntityInstanceDef { id: Id; def: Id; location: Id; }
export interface DialogueLine { speaker: string; text: string; }
export interface DialogueDef { id: Id; lines: DialogueLine[]; once: boolean; onEnd: Effect[]; }
export interface QuestDef { id: Id; title: string; goal: string; completeWhen: Condition[]; onComplete: Effect[]; }
export interface AchievementDef { id: Id; title: string; description: string; }
export interface TriggerDef { id: Id; on: GameEventType; when: Condition[]; effects: Effect[]; once: boolean; }

export interface Content {
  resources: ResourceDef[];
  phases: PhaseDef[];
  dayStartPhase: Id;
  startMoney: number;
  settings: Record<string, number>;
  strings: Record<string, string>;   // must contain 'cancel'
  actions: ActionDef[];
  entities: EntityDef[];
  instances: EntityInstanceDef[];
  dialogues: DialogueDef[];
  quests: QuestDef[];
  achievements: AchievementDef[];
  triggers: TriggerDef[];
}

export interface EntityState { def: Id; state: Id; location: Id; }
export interface Notification { seq: number; kind: NotificationKind; text: string; }

export interface GameState {
  version: 1;
  day: number;                         // 1-based
  phase: Id;
  money: number;
  inventory: Record<Id, number>;
  settings: Record<string, number>;
  entities: Record<Id, EntityState>;
  quests: Record<Id, QuestStatus>;
  achievements: Id[];                  // in unlock order
  flags: Record<Id, boolean>;
  firedTriggers: Id[];                 // once-triggers that already fired
  seenDialogues: Id[];                 // dialogues played to the end
  activeDialogue: { id: Id; line: number } | null;
  notifications: Notification[];       // pending, not yet dismissed
  nextSeq: number;                     // next notification seq, starts at 1
}

export interface EvalContext { target?: Id; event?: GameEvent; }
