import type { World } from '../core/world';
import { dismissNotification, pendingNotifications } from '../systems/progress';

export interface ToastsOptions {
  lifetimeMs?: number;
  setTimer?: (fn: () => void, ms: number) => unknown;
}

export class Toasts {
  private readonly shown = new Set<number>();
  private readonly lifetimeMs: number;
  private readonly setTimer: (fn: () => void, ms: number) => unknown;

  constructor(
    private readonly root: HTMLElement,
    private readonly world: World,
    opts: ToastsOptions = {},
  ) {
    this.lifetimeMs = opts.lifetimeMs ?? 4000;
    this.setTimer = opts.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
    root.classList.add('toasts');
  }

  sync(): void {
    for (const n of pendingNotifications(this.world)) {
      if (this.shown.has(n.seq)) continue;
      this.shown.add(n.seq);
      const node = this.create(n.kind, n.text);
      this.setTimer(() => {
        dismissNotification(this.world, n.seq);
        node.remove();
      }, this.lifetimeMs);
    }
  }

  flash(text: string): void {
    const node = this.create('info', text);
    this.setTimer(() => node.remove(), this.lifetimeMs);
  }

  private create(kind: string, text: string): HTMLElement {
    const node = document.createElement('div');
    node.className = `toast toast-${kind}`;
    node.textContent = text;
    this.root.append(node);
    return node;
  }
}
