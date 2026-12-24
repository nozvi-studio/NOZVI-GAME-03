import { defineConfig, loadEnv, type Plugin } from 'vite';
import { parseAppInfo } from './src/game/config/parseAppInfo';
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

export default defineConfig(({ mode }) => {
  parseAppInfo(loadEnv(mode, process.cwd())); // ENV-R2 a missing or wrong .env value stops the build here
  return {
    // DBG-R2 `--mode debug` (npm run build:debug) or VITE_DEBUG=1 puts src/debug into a production-like test build.
    define: { 'import.meta.env.VITE_DEBUG': JSON.stringify(mode === 'debug' ? '1' : process.env.VITE_DEBUG ?? '') },
    build: { target: 'es2022', chunkSizeWarningLimit: PHASER_CHUNK_WARNING_KB },
    plugins: [preloadGameChunk, blueprintEditorPlugin()], // BPE-R7 dev server only (apply: 'serve')
  };
});
