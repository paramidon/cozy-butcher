import type { World } from '../core/world';
import { currentDialogue } from '../systems/dialogue';

export function renderDialogue(root: HTMLElement, world: World, onNext: () => void): void {
  root.replaceChildren();
  root.classList.add('dialogue');
  const view = currentDialogue(world);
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
  root.append(speaker, text, btn);
}
