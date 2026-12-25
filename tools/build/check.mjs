// DBG-R2 DBG-R7 builds production and fails when the bundle holds debug code: `npm run build:check`.
// The test build is made too and must hold every marker, so a renamed marker cannot pass in silence.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Text that only the debug build may hold. */
const MARKERS = [
  'debug-bubble', 'debug-panel', 'debug-fps', 'debug-weight', 'dbg-', 'Marble machine odds', 'mango-snake.debug',
  '__game', '__audio', '__summarize', 'ArtPreview', 'preview-skin', 'Unlock all skins',
];
/** Names that are gone for good: in neither build. */
const GONE = ['debugGrant', 'debugMarbles', 'debugSkipTo', 'debugAddMarbles', 'debugForceNext',
  'marble-debug', 'home-export', 'mm-debug', 'd4-debug-pill'];

const root = mkdtempSync(join(tmpdir(), 'build-check-'));

function bundle(mode) {
  const out = join(root, mode);
  const vite = spawnSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--mode', mode, '--outDir', out, '--emptyOutDir',
    '--logLevel', 'warn'], { stdio: 'inherit', env: { ...process.env, VITE_DEBUG: '' } });
  if (vite.status !== 0) throw new Error(`vite build --mode ${mode} failed`);
  const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);
  const code = walk(out).filter(f => /\.(js|css|html)$/.test(f));
  return { files: code.map(f => [f.slice(out.length + 1), readFileSync(f, 'utf8')]), bytes: code.reduce((n, f) => n + statSync(f).size, 0) };
}

try {
  const production = bundle('production');
  const test = bundle('debug');
  const leaks = production.files.flatMap(([name, text]) => [...MARKERS, ...GONE].filter(m => text.includes(m)).map(m => `${name}: ${m}`));
  const stale = MARKERS.filter(m => !test.files.some(([, text]) => text.includes(m)));
  const back = GONE.filter(m => test.files.some(([, text]) => text.includes(m)));
  console.log(`production code: ${production.bytes} bytes; test build: ${test.bytes} bytes (js, css, html)`);
  for (const [title, list] of [['debug code in the production bundle', leaks], ['markers the test build no longer holds', stale],
    ['removed names back in the test build', back]]) {
    if (list.length === 0) continue;
    console.error(`${title}:\n  ${list.join('\n  ')}`);
    process.exitCode = 1;
  }
  if (!process.exitCode) console.log(`build:check OK (${MARKERS.length} markers absent from production)`);
} finally {
  rmSync(root, { recursive: true, force: true });
}
