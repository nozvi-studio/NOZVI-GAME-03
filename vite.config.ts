import { defineConfig } from 'vite';
import { blueprintEditorPlugin } from './tools/blueprint-editor/savePlugin';

// Phaser alone is about 1.2 MB minified; raise the warning limit so the build log stays readable.
const PHASER_CHUNK_WARNING_KB = 2000;

export default defineConfig({
  build: { target: 'es2022', chunkSizeWarningLimit: PHASER_CHUNK_WARNING_KB },
  plugins: [{ name: 'spike-main-chunk', transformIndexHtml: { order: 'post', handler: (html, ctx) => { const c = Object.values(ctx.bundle ?? {}).find(f => f.type === 'chunk' && f.name === 'main'); return c ? html.replace('</head>', `<meta name="lab-main" content="/${c.fileName}"></head>`) : html; } } }, blueprintEditorPlugin()], // BPE-R7 dev server only (apply: 'serve')
});
