import type { World } from '../core/world';
import { canAdvance, currentPhase } from '../systems/phases';
import { activeQuests } from '../systems/progress';

function el(tag: string, className: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function renderHud(root: HTMLElement, world: World, onAdvance: () => void): void {
  const { content, state } = world;
  const strings = content.strings;
  const phase = currentPhase(world);
  root.replaceChildren();
  root.classList.add('hud');

  root.append(el('div', 'hud-day', `${strings['hud.day'] ?? ''} ${state.day} · ${phase.name}`));
  root.append(el('div', 'hud-money', `₽ ${state.money}`));

  const chips = el('div', 'hud-resources');
  for (const r of content.resources) {
    const chip = el('span', 'chip', `${r.name}: ${state.inventory[r.id] ?? 0}`);
    chip.dataset.resource = r.id;
    chips.append(chip);
  }
  root.append(chips);

  const objectives = el('div', 'hud-objectives');
  objectives.append(el('h3', 'hud-objectives-title', strings['hud.objectives'] ?? ''));
  const list = el('ul', 'hud-quests');
  for (const q of activeQuests(world)) list.append(el('li', 'hud-quest', `${q.title}: ${q.goal}`));
  objectives.append(list);
  root.append(objectives);

  const label = strings[`phase.advance.${state.phase}`];
  if (label !== undefined) {
    const btn = el('button', 'hud-advance', label) as HTMLButtonElement;
    btn.type = 'button';
    btn.disabled = !canAdvance(world);
    btn.addEventListener('click', onAdvance);
    root.append(btn);
  }
}
