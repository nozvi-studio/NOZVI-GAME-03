import { defineConfig, type Plugin } from 'vite';
import { blueprintEditorPlugin } from './tools/blueprint-editor/savePlugin';

// ASSET-R5 the browser downloads and compiles the game chunk while the studio intro plays; src/boot.ts still decides when it runs.
const preloadGameChunk: Plugin = {
  name: 'preload-game-chunk',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: (_html, { bundle }) => Object.values(bundle ?? {})
      .filter(f => f.type === 'chunk' && f.facadeModuleId?.endsWith('/src/game/main.ts'))
      .map(f => ({ tag: 'link', attrs: { rel: 'modulepreload', href: `${base}${f.fileName}` }, injectTo: 'head' as const })),
  },
};

// Phaser alone is about 1.2 MB minified; raise the warning limit so the build log stays readable.
const PHASER_CHUNK_WARNING_KB = 2000;

const base = '/';

export default defineConfig({
  build: { target: 'es2022', chunkSizeWarningLimit: PHASER_CHUNK_WARNING_KB },
  base,
  plugins: [preloadGameChunk, blueprintEditorPlugin()], // BPE-R7 dev server only (apply: 'serve')
});
