import type { World } from '../core/world';
import { canAdvance, currentPhase } from '../systems/phases';
import { activeQuests } from '../systems/progress';

function el(tag: string, className: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function renderHud(root: HTMLElement, world: World, onAdvance: () => void, onTicket?: (id: string) => void): void {
  const { content, state } = world;
  const strings = content.strings;
  const phase = currentPhase(world);
  root.replaceChildren();
  root.classList.add('hud');

  root.append(el('div', 'hud-day', `${strings['hud.day'] ?? ''} ${state.day} · ${phase.name}`));
  root.append(el('div', 'hud-money', `₽ ${state.money}`));
  root.append(el('small', 'controls', 'Ходьба — WASD или стрелки. Действие рядом — E или щелчок.'));
  if (state.settings.revenue !== undefined) {
    const { revenue, salesTarget, sold, writeOffs } = state.settings;
    if (state.phase === 'evening' || state.phase === 'night') {
      const receipt = el('section', 'receipt');
      receipt.append(el('strong', '', `Чек за смену № ${state.day}`),
        el('div', '', `Бургеров продано · ${sold}`), el('div', '', `Списания · ${writeOffs}`),
        el('div', '', `Выручка · ${revenue} ₽`),
        el('strong', '', revenue >= salesTarget ? 'План выполнен' : 'План не выполнен'));
      root.append(receipt);
    } else {
      root.append(el('div', 'quota', `Выручка / план · ${revenue} / ${salesTarget} ₽`));
    }
    if (state.day >= 2 && state.phase === 'day') {
      const tickets = el('section', 'tickets');
      for (const [id, guest] of Object.entries(state.entities)) {
        if (!['counter', 'runner_window'].includes(guest.location)) continue;
        const extra = guest.state.endsWith('_extra');
        const order = extra ? 'Двойной помидор · 7 ₽' : 'Классический · 5 ₽';
        const status = guest.state.startsWith('served') ? 'К оплате' :
          guest.state.startsWith('ordered') ? 'Принят' : 'В очереди';
        const ticket = el('button', 'ticket') as HTMLButtonElement;
        ticket.type = 'button';
        const number = guest.location === 'runner_window' ? '3 · Бегунья' : id.split('_').at(-1);
        ticket.append(el('small', '', `Талон № ${number} · ${status}`), el('strong', '', order));
        ticket.onclick = () => onTicket?.(id);
        tickets.append(ticket);
      }
      root.append(tickets);
    }
  }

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
  if (state.day >= 2 && state.phase === 'morning') {
    objectives.append(el('p', '', 'Подготовьте котлеты к открытию фургона.'));
  }
  if (state.day >= 2 && state.phase === 'evening' && state.inventory.meat < 3) {
    objectives.append(el('p', '', 'На завтра нужно три порции мяса. Поставку можно принять у холодильника.'));
  }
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
