import './game.css';
import type { Game } from '../game';
import { advanceDialogue } from '../systems/dialogue';
import { getActions, performAction } from '../systems/interactions';
import { advancePhase } from '../systems/phases';
import { renderDialogue } from './dialogue-box';
import { renderHud } from './hud';
import { buttonChime, showCrank } from './grinder';
import { inReach, movePlayer, nearestInReach, visibleEntities, walkPosition } from './scene-model';
import type { Point, SceneEntity, SceneLayout } from './scene-model';
import { Toasts } from './toasts';

export interface GameView {
  step(dt: number): void;
  openMenu(entityId: string): void;
  destroy(): void;
}

const DIR_KEYS: Record<string, 'up' | 'down' | 'left' | 'right'> = {
  ArrowUp: 'up', w: 'up', W: 'up',
  ArrowDown: 'down', s: 'down', S: 'down',
  ArrowLeft: 'left', a: 'left', A: 'left',
  ArrowRight: 'right', d: 'right', D: 'right',
};

function div(className: string): HTMLElement {
  const node = document.createElement('div');
  node.className = className;
  return node;
}

export function mountGameView(root: HTMLElement, game: Game, layout: SceneLayout): GameView {
  const world = game.world;
  const { content } = world;
  const strings = content.strings;

  const wrap = div('game');
  const scene = div('scene');
  scene.style.width = `${layout.size.w}px`;
  scene.style.height = `${layout.size.h}px`;
  for (const a of layout.areas) {
    const area = div(`area area-${a.id}`);
    area.dataset.area = a.id;
    area.textContent = a.label;
    area.style.left = `${a.x}px`;
    area.style.top = `${a.y}px`;
    area.style.width = `${a.w}px`;
    area.style.height = `${a.h}px`;
    scene.append(area);
  }
  const entitiesLayer = div('entities');
  scene.append(entitiesLayer);
  const player = div('player');
  player.textContent = '🧑‍🍳';
  scene.append(player);

  const side = div('side');
  const hudRoot = div('hud');
  const dialogueRoot = div('dialogue');
  const toastRoot = div('toasts');
  const menu = div('menu');
  menu.hidden = true;
  side.append(hudRoot, dialogueRoot);
  wrap.append(scene, side, menu, toastRoot);
  root.replaceChildren(wrap);

  const toasts = new Toasts(toastRoot, world);
  let pos: Point = { ...layout.playerStart };
  let menuFor: string | null = null;
  const held = { up: false, down: false, left: false, right: false };
  let frame: number | null = null;
  let last: number | null = null;
  let walkTime = 0;
  let drawn: SceneEntity[] = [];
  const walking = new Map<SceneEntity, HTMLElement>();
  let menuPhase = world.state.phase;

  const dialogueActive = (): boolean => world.state.activeDialogue !== null;

  const attempt = (fn: () => unknown): void => {
    try {
      fn();
    } catch (e) {
      toasts.flash(e instanceof Error ? e.message : String(e));
    }
  };

  const closeMenu = (): void => {
    menuFor = null;
    menu.hidden = true;
    menu.replaceChildren();
  };

  const placePlayer = (): void => {
    player.style.left = `${pos.x}px`;
    player.style.top = `${pos.y}px`;
  };

  const renderEntities = (): void => {
    entitiesLayer.replaceChildren();
    walking.clear();
    const previous = drawn;
    drawn = visibleEntities(world.state, content, layout);
    for (const e of drawn) {
      const st = world.state.entities[e.id];
      const route = layout.instances[e.id].walk;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'entity';
      btn.textContent = e.icon;
      btn.title = e.name;
      btn.setAttribute('aria-label', e.name);
      btn.dataset.entity = e.id;
      if (route && st.state === 'alive') {
        e.pos = walkPosition(route, walkTime);
        walking.set(e, btn);
      } else if (route && (st.state === 'down' || st.state === 'looted')) {
        e.pos = previous.find((p) => p.id === e.id)?.pos ?? e.pos;
      }
      btn.style.left = `${e.pos.x}px`;
      btn.style.top = `${e.pos.y}px`;
      btn.addEventListener('click', () => openMenu(e.id));
      entitiesLayer.append(btn);
    }
  };

  const render = (): void => {
    scene.className = `scene phase-${world.state.phase}`;
    renderHud(hudRoot, world, () => attempt(() => advancePhase(world)), openMenu);
    renderEntities();
    renderDialogue(dialogueRoot, world, () => attempt(() => advanceDialogue(world)));
    toasts.sync();
    if (menuFor !== null && (dialogueActive() || menuPhase !== world.state.phase)) closeMenu();
  };

  function openMenu(entityId: string): void {
    if (dialogueActive()) return;
    const ent = drawn.find((e) => e.id === entityId);
    if (!ent) return;
    if (!inReach(pos, ent.pos, layout.reach)) {
      toasts.flash(strings['hint.tooFar'] ?? '');
      return;
    }
    menuFor = entityId;
    menuPhase = world.state.phase;
    menu.replaceChildren();
    for (const a of getActions(world, entityId)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = a.label;
      b.disabled = !a.enabled;
      b.dataset.action = a.id;
      b.addEventListener('click', () => {
        if (a.id === 'grind_meat') {
          showCrank(menu, () => {
            closeMenu();
            attempt(() => {
              performAction(world, entityId, a.id);
              if (world.state.entities[entityId].state === 'inspection') {
                buttonChime();
                openMenu(entityId);
              }
            });
          }, closeMenu);
          return;
        }
        closeMenu();
        attempt(() => performAction(world, entityId, a.id));
      });
      menu.append(b);
    }
    menu.hidden = false;
  }

  const step = (dt: number): void => {
    if (dialogueActive() || menuFor !== null) return;
    walkTime += Math.min(dt, 0.1);
    for (const [entity, button] of walking) {
      entity.pos = walkPosition(layout.instances[entity.id].walk!, walkTime);
      button.style.left = `${entity.pos.x}px`;
      button.style.top = `${entity.pos.y}px`;
    }
    const dir = {
      x: (held.right ? 1 : 0) - (held.left ? 1 : 0),
      y: (held.down ? 1 : 0) - (held.up ? 1 : 0),
    };
    pos = movePlayer(pos, dir, dt, layout);
    placePlayer();
  };

  const onKeyDown = (ev: KeyboardEvent): void => {
    const d = DIR_KEYS[ev.key];
    if (d) {
      held[d] = true;
      ev.preventDefault();
      return;
    }
    if (ev.key === ' ' || ev.key === 'Spacebar' || ev.key === 'Enter') {
      if (dialogueActive()) {
        ev.preventDefault();
        attempt(() => advanceDialogue(world));
      }
    } else if (ev.key === 'e' || ev.key === 'E') {
      if (menuFor !== null) return;
      const near = nearestInReach(pos, drawn, layout.reach);
      if (near) openMenu(near.id);
    } else if (ev.key === 'Escape') {
      closeMenu();
    }
  };
  const onKeyUp = (ev: KeyboardEvent): void => {
    const d = DIR_KEYS[ev.key];
    if (d) held[d] = false;
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  const unsubscribe = world.onCommit(render);

  const tick = (t: number): void => {
    if (last !== null) step((t - last) / 1000);
    last = t;
    frame = requestAnimationFrame(tick);
  };
  if (typeof requestAnimationFrame === 'function') frame = requestAnimationFrame(tick);

  placePlayer();
  render();

  return {
    step,
    openMenu,
    destroy(): void {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      unsubscribe();
      if (frame !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame);
      frame = null;
      root.replaceChildren();
    },
  };
}
