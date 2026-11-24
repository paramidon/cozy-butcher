import { validateContent } from './core/content';
import { LocalSaveStorage } from './core/save';
import rawContent from './content/game.json';
import rawScene from './content/scene.json';
import { createGame } from './game';
import { mountDebugPanel } from './ui/debug-panel';
import { mountGameView } from './ui/game-view';
import { validateLayout } from './ui/scene-model';

const content = validateContent(rawContent);
const layout = validateLayout(rawScene, content);
const game = createGame(content, new LocalSaveStorage());
const app = document.getElementById('app');
if (app) {
  mountGameView(app, game, layout);
  if (location.search.includes('debug')) {
    const panel = document.createElement('div');
    app.after(panel);
    mountDebugPanel(panel, game);
  }
}
