import { validateContent } from './core/content';
import { LocalSaveStorage } from './core/save';
import rawContent from './content/game.json';
import { createGame } from './game';
import { mountDebugPanel } from './ui/debug-panel';

const content = validateContent(rawContent);
const game = createGame(content, new LocalSaveStorage());
const app = document.getElementById('app');
if (app) mountDebugPanel(app, game);
