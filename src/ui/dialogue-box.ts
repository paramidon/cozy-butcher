import type { World } from '../core/world';
import { currentDialogue } from '../systems/dialogue';

export function renderDialogue(root: HTMLElement, world: World, onNext: () => void): void {
  root.replaceChildren();
  root.classList.add('dialogue');
  const view = currentDialogue(world);
  const sunrise = view?.id === 'sunrise' && view.line === 0;
  root.classList.toggle('sunrise', sunrise);
  if (!view) {
    root.hidden = true;
    return;
  }
  root.hidden = false;
  const speaker = document.createElement('div');
  speaker.className = 'dialogue-speaker';
  speaker.textContent = view.speaker;
  const text = document.createElement('div');
  text.className = 'dialogue-text';
  text.textContent = view.text;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'dialogue-next';
  btn.textContent = world.content.strings[view.isLast ? 'dialogue.end' : 'dialogue.next'] ?? '';
  btn.addEventListener('click', onNext);
  root.append(speaker, text);
  if (sunrise) {
    const subtitle = document.createElement('p');
    subtitle.textContent = world.content.strings['sunrise.subtitle'];
    root.append(subtitle);
  }
  root.append(btn);
}
