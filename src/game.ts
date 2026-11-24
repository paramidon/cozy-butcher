import { createInitialState } from './core/rules';
import { loadGame, saveGame, SAVE_KEY, SaveError } from './core/save';
import type { SaveStorage } from './core/save';
import type { Content, GameState } from './core/types';
import { World } from './core/world';

export interface Game {
  world: World;
  storage: SaveStorage;
  notice: string | null;
  reset(): void;
}

export function createGame(content: Content, storage: SaveStorage): Game {
  let state: GameState | null = null;
  let notice: string | null = null;
  try {
    state = loadGame(storage, content);
  } catch (e) {
    if (!(e instanceof SaveError)) throw e;
    const raw = storage.load(SAVE_KEY);
    if (raw !== null) storage.save(SAVE_KEY + '.broken', raw);
    notice = `Save could not be loaded: ${e.message}. A new game was started.`;
  }
  const world = new World(content, state ?? createInitialState(content));
  // Autosave after every commit, never in between.
  world.onCommit((s) => saveGame(storage, s));
  // A new game announces itself so content can start the welcome.
  if (state === null) world.transact([{ type: 'emit', name: 'newGame' }]);
  const game: Game = {
    world,
    storage,
    notice,
    reset() {
      storage.remove(SAVE_KEY);
      world.commit(createInitialState(content), [{ type: 'custom', payload: { name: 'newGame' } }]);
    },
  };
  return game;
}
