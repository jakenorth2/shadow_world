import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { parseGameEvents } from './src/scenes/gameEvents.ts';

/** Stops the build, and so also the publishing, while the game does not understand a line of the game events. */
const checkGameEvents: Plugin = {
  name: 'check-game-events',
  apply: 'build',
  buildStart() {
    const file = new URL('./src/gameEvents.txt', import.meta.url);
    const { problems } = parseGameEvents(readFileSync(file, 'utf8'));
    if (problems.length > 0) {
      this.error(`Mistakes in the game events:\n${problems.join('\n')}`);
    }
  },
};

export default defineConfig({
  // Relative paths, so that the built game also works in a subfolder such as /shadow_world/.
  base: './',
  plugins: [checkGameEvents],
});
