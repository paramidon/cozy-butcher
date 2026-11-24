/// <reference types="vite/client" />
import './debug-panel.css';
import type { Game } from '../game';
import { advanceDialogue, currentDialogue } from '../systems/dialogue';
import { getActions, performAction } from '../systems/interactions';
import { canAdvance, advancePhase, currentPhase } from '../systems/phases';
import { activeQuests, dismissNotification, listAchievements, pendingNotifications } from '../systems/progress';

export function mountDebugPanel(root: HTMLElement, game: Game): void {
  let error: string | null = null;

  const attempt = (fn: () => unknown): void => {
    error = null;
    try {
      fn();
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
    render();
  };

  const el = <K extends keyof HTMLElementTagNameMap>(
    tag: K,
    text?: string,
    className?: string,
  ): HTMLElementTagNameMap[K] => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  };

  const button = (label: string, onClick: () => void, enabled = true): HTMLButtonElement => {
    const b = el('button', label);
    b.type = 'button';
    b.disabled = !enabled;
    b.addEventListener('click', onClick);
    return b;
  };

  const list = (parent: HTMLElement, title: string, items: Array<string | HTMLElement>): void => {
    parent.append(el('h2', title));
    const ul = el('ul');
    if (items.length === 0) ul.append(el('li', '(none)'));
    for (const item of items) {
      const li = el('li');
      li.append(item);
      ul.append(li);
    }
    parent.append(ul);
  };

  function render(): void {
    const world = game.world;
    const { content, state } = world;
    const panel = el('div', undefined, 'debug-panel');

    if (game.notice) panel.append(el('div', game.notice, 'debug-notice'));
    panel.append(el('h2', `Day ${state.day} · ${currentPhase(world).name}`));
    panel.append(el('div', `Money: ${state.money}`));
    if (error) panel.append(el('div', error, 'debug-error'));

    const controls = el('div');
    controls.append(
      button('Next phase', () => attempt(() => advancePhase(world)), canAdvance(world)),
      button('Reset save', () => attempt(() => game.reset())),
    );
    panel.append(controls);

    const names = new Map(content.resources.map((r) => [r.id, r.name]));
    list(
      panel,
      'Inventory',
      Object.entries(state.inventory).map(([id, n]) => `${names.get(id) ?? id}: ${n}`),
    );
    list(panel, 'Active quests', activeQuests(world).map((q) => `${q.title} — ${q.goal}`));
    list(
      panel,
      'Achievements',
      listAchievements(world).map((a) => `${a.def.title} (${a.unlocked ? 'unlocked' : 'locked'})`),
    );
    list(
      panel,
      'Notifications',
      pendingNotifications(world).map((n) => {
        const row = el('span', `[${n.kind}] ${n.text} `);
        row.append(button('Dismiss', () => attempt(() => dismissNotification(world, n.seq))));
        return row;
      }),
    );
    list(
      panel,
      'Flags',
      Object.entries(state.flags).map(([k, v]) => `${k}: ${v}`),
    );

    const dialogue = currentDialogue(world);
    if (dialogue) {
      panel.append(el('h2', 'Dialogue'));
      panel.append(el('div', `${dialogue.speaker}: ${dialogue.text}`));
      panel.append(button('Next', () => attempt(() => advanceDialogue(world))));
    }

    const entities = Object.entries(state.entities).map(([id, ent]) => {
      const row = el('span', `${id} (${content.entities.find((d) => d.id === ent.def)?.name ?? ent.def}, ${ent.state}, ${ent.location}) `);
      for (const a of getActions(world, id)) {
        row.append(button(a.label, () => attempt(() => performAction(world, id, a.id)), a.enabled));
      }
      return row;
    });
    list(panel, 'Entities', entities);

    root.replaceChildren(panel);
  }

  game.world.onCommit(() => render());
  render();
}
