import type { Content, Effect, GameState } from '../core/types';

export const OFFSTAGE = 'offstage';

export interface Point { x: number; y: number }
export interface AreaLayout { id: string; label: string; x: number; y: number; w: number; h: number }
export interface InstanceLayout {
  x: number; y: number; icon: string;
  stateIcons?: Record<string, string>;
  visibleIn?: string[];
  walk?: { seconds: number; points: Point[] };
}
export interface SceneLayout {
  size: { w: number; h: number };
  reach: number;
  playerStart: Point;
  playerSpeed: number;
  areas: AreaLayout[];
  drops: Record<string, Point>;
  instances: Record<string, InstanceLayout>;
}

export class LayoutError extends Error {}

type Obj = Record<string, unknown>;

function fail(path: string, msg: string): never {
  throw new LayoutError(`${path}: ${msg}`);
}

function obj(v: unknown, path: string): Obj {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) fail(path, 'must be an object');
  return v as Obj;
}

function num(v: unknown, path: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) fail(path, 'must be a finite number');
  return v;
}

function posNum(v: unknown, path: string): number {
  const n = num(v, path);
  if (n <= 0) fail(path, 'must be greater than 0');
  return n;
}

function str(v: unknown, path: string): string {
  if (typeof v !== 'string') fail(path, 'must be a string');
  return v;
}

function point(v: unknown, path: string): Point {
  const o = obj(v, path);
  return { x: num(o.x, `${path}.x`), y: num(o.y, `${path}.y`) };
}

function locationsOf(effects: Effect[]): string[] {
  const out: string[] = [];
  for (const e of effects) if (e.type === 'setEntityLocation') out.push(e.location);
  return out;
}

function requiredDropLocations(content: Content): string[] {
  const all: string[] = [];
  for (const a of content.actions) all.push(...locationsOf(a.effects));
  for (const d of content.dialogues) all.push(...locationsOf(d.onEnd));
  for (const t of content.triggers) all.push(...locationsOf(t.effects));
  for (const q of content.quests) all.push(...locationsOf(q.onComplete));
  for (const p of content.phases) all.push(...locationsOf(p.onEnter));
  return all.filter((l) => l !== OFFSTAGE);
}

export function validateLayout(raw: unknown, content: Content): SceneLayout {
  const root = obj(raw, '$');
  const sizeRaw = obj(root.size, 'size');
  const size = { w: num(sizeRaw.w, 'size.w'), h: num(sizeRaw.h, 'size.h') };
  const reach = posNum(root.reach, 'reach');
  const playerStart = point(root.playerStart, 'playerStart');
  const playerSpeed = posNum(root.playerSpeed, 'playerSpeed');

  if (!Array.isArray(root.areas)) fail('areas', 'must be an array');
  const areas: AreaLayout[] = root.areas.map((a: unknown, i: number) => {
    const p = `areas.${i}`;
    const o = obj(a, p);
    return {
      id: str(o.id, `${p}.id`),
      label: str(o.label, `${p}.label`),
      x: num(o.x, `${p}.x`),
      y: num(o.y, `${p}.y`),
      w: num(o.w, `${p}.w`),
      h: num(o.h, `${p}.h`),
    };
  });

  const dropsRaw = obj(root.drops, 'drops');
  const drops: Record<string, Point> = {};
  for (const [k, v] of Object.entries(dropsRaw)) drops[k] = point(v, `drops.${k}`);

  const instRaw = obj(root.instances, 'instances');
  const known = new Set(content.instances.map((i) => i.id));
  for (const key of Object.keys(instRaw)) {
    if (!known.has(key)) fail(`instances.${key}`, 'is not an instance in the content');
  }
  const instances: Record<string, InstanceLayout> = {};
  for (const inst of content.instances) {
    const p = `instances.${inst.id}`;
    if (!(inst.id in instRaw)) fail(p, 'missing layout entry for a content instance');
    const o = obj(instRaw[inst.id], p);
    const layout: InstanceLayout = {
      x: num(o.x, `${p}.x`),
      y: num(o.y, `${p}.y`),
      icon: str(o.icon, `${p}.icon`),
    };
    if (o.stateIcons !== undefined) {
      const si = obj(o.stateIcons, `${p}.stateIcons`);
      layout.stateIcons = {};
      for (const [s, ic] of Object.entries(si)) layout.stateIcons[s] = str(ic, `${p}.stateIcons.${s}`);
    }
    if (o.visibleIn !== undefined) {
      if (!Array.isArray(o.visibleIn)) fail(`${p}.visibleIn`, 'must be an array');
      layout.visibleIn = o.visibleIn.map((v: unknown, i: number) => str(v, `${p}.visibleIn.${i}`));
    }
    if (o.walk !== undefined) {
      const walk = obj(o.walk, p + '.walk');
      if (!Array.isArray(walk.points) || walk.points.length < 2) fail(p + '.walk.points', 'expected a route');
      layout.walk = { seconds: posNum(walk.seconds, p + '.walk.seconds'),
        points: walk.points.map((v, i) => point(v, p + '.walk.points.' + i)) };
    }
    instances[inst.id] = layout;
  }

  for (const loc of requiredDropLocations(content)) {
    if (!(loc in drops)) fail(`drops.${loc}`, 'missing drop point for a location used by setEntityLocation');
  }

  return { size, reach, playerStart, playerSpeed, areas, drops, instances };
}

export interface SceneEntity { id: string; name: string; icon: string; pos: Point }

export function walkPosition(walk: NonNullable<InstanceLayout['walk']>, time: number): Point {
  const t = (time % walk.seconds) * walk.points.length / walk.seconds;
  const i = Math.floor(t);
  const a = walk.points[i], b = walk.points[(i + 1) % walk.points.length];
  return { x: a.x + (b.x - a.x) * (t - i), y: a.y + (b.y - a.y) * (t - i) };
}

export function visibleEntities(state: GameState, content: Content, layout: SceneLayout): SceneEntity[] {
  const names = new Map(content.entities.map((e) => [e.id, e.name]));
  const movedCount: Record<string, number> = {};
  const out: SceneEntity[] = [];
  for (const inst of content.instances) {
    const st = state.entities[inst.id];
    if (!st || st.location === OFFSTAGE) continue;
    const L = layout.instances[inst.id];
    if (!L) continue;
    let pos: Point;
    if (st.location === inst.location) {
      if (L.visibleIn && !L.visibleIn.includes(state.phase)) continue;
      pos = { x: L.x, y: L.y };
    } else {
      const drop = layout.drops[st.location];
      if (!drop) continue;
      const k = movedCount[st.location] ?? 0;
      movedCount[st.location] = k + 1;
      pos = { x: drop.x + 44 * k, y: drop.y };
    }
    out.push({
      id: inst.id,
      name: names.get(st.def) ?? names.get(inst.def) ?? inst.id,
      icon: L.stateIcons?.[st.state] ?? L.icon,
      pos,
    });
  }
  return out;
}

export function movePlayer(pos: Point, dir: Point, dt: number, layout: SceneLayout): Point {
  const len = Math.hypot(dir.x, dir.y);
  if (len === 0) return pos;
  const step = layout.playerSpeed * Math.min(dt, 0.1);
  const x = pos.x + (dir.x / len) * step;
  const y = pos.y + (dir.y / len) * step;
  return {
    x: Math.min(Math.max(x, 0), layout.size.w),
    y: Math.min(Math.max(y, 0), layout.size.h),
  };
}

export function inReach(a: Point, b: Point, reach: number): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y) <= reach;
}

export function nearestInReach(player: Point, entities: SceneEntity[], reach: number): SceneEntity | null {
  let best: SceneEntity | null = null;
  let bestD = Infinity;
  for (const e of entities) {
    const d = Math.hypot(player.x - e.pos.x, player.y - e.pos.y);
    if (d <= reach && d < bestD) { best = e; bestD = d; }
  }
  return best;
}
