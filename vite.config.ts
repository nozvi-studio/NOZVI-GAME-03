import { defineConfig, type Plugin } from 'vite';
import { blueprintEditorPlugin } from './tools/blueprint-editor/savePlugin';

// ASSET-R5 the browser downloads and compiles the game chunk while the studio intro plays; src/boot.ts still decides when it runs.
let base = '/';
const preloadGameChunk: Plugin = {
  name: 'preload-game-chunk',
  apply: 'build',
  configResolved(config) { base = config.base; },
  transformIndexHtml: {
    order: 'post',
    handler(_html, { bundle }) {
      const game = Object.values(bundle ?? {}).find(f => f.type === 'chunk' && f.facadeModuleId?.endsWith('/src/game/main.ts'));
      if (!game) throw new Error('preload-game-chunk: no chunk starts at src/game/main.ts');
      return [{ tag: 'link', attrs: { rel: 'modulepreload', href: base + game.fileName }, injectTo: 'head' }];
    },
  },
};

// Phaser alone is about 1.2 MB minified; raise the warning limit so the build log stays readable.
const PHASER_CHUNK_WARNING_KB = 2000;

export default defineConfig({
  build: { target: 'es2022', chunkSizeWarningLimit: PHASER_CHUNK_WARNING_KB },
  plugins: [preloadGameChunk, blueprintEditorPlugin()], // BPE-R7 dev server only (apply: 'serve')
});
