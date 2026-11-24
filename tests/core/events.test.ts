import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/events';
import type { GameEvent } from '../../src/core/types';

const ev = (name: string): GameEvent => ({ type: 'custom', payload: { name } });

describe('EventBus', () => {
  it('runs typed handlers before wildcard handlers, each in subscription order', () => {
    const bus = new EventBus();
    const log: string[] = [];
    bus.on('*', () => log.push('any1'));
    bus.on('custom', () => log.push('typed1'));
    bus.on('custom', () => log.push('typed2'));
    bus.on('*', () => log.push('any2'));
    bus.on('moneyChanged', () => log.push('other'));
    bus.emit(ev('a'));
    expect(log).toEqual(['typed1', 'typed2', 'any1', 'any2']);
  });

  it('delivers an event emitted from a handler after the current event finished', () => {
    const bus = new EventBus();
    const log: string[] = [];
    bus.on('custom', (e) => {
      log.push(`h1:${e.payload.name}`);
      if (e.payload.name === 'a') bus.emit(ev('b'));
    });
    bus.on('*', (e) => log.push(`h2:${e.payload.name}`));
    bus.emit(ev('a'));
    expect(log).toEqual(['h1:a', 'h2:a', 'h1:b', 'h2:b']);
  });

  it('keeps running handlers after one throws and rethrows that error afterwards', () => {
    const bus = new EventBus();
    const log: string[] = [];
    const boom = new Error('boom');
    bus.on('custom', () => {
      throw boom;
    });
    bus.on('custom', () => log.push('second'));
    expect(() => bus.emit(ev('a'))).toThrow(boom);
    expect(log).toEqual(['second']);
    // The bus stays usable after an error.
    expect(() => bus.emit(ev('b'))).toThrow(boom);
    expect(log).toEqual(['second', 'second']);
  });

  it('throws an AggregateError when several handlers throw', () => {
    const bus = new EventBus();
    const e1 = new Error('one');
    const e2 = new Error('two');
    bus.on('custom', () => {
      throw e1;
    });
    bus.on('*', () => {
      throw e2;
    });
    let caught: unknown;
    try {
      bus.emit(ev('a'));
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(AggregateError);
    expect((caught as AggregateError).errors).toEqual([e1, e2]);
  });

  it('stops delivery after unsubscribe', () => {
    const bus = new EventBus();
    const log: string[] = [];
    const off = bus.on('custom', (e) => log.push(String(e.payload.name)));
    bus.emit(ev('a'));
    off();
    bus.emit(ev('b'));
    expect(log).toEqual(['a']);
  });
});
