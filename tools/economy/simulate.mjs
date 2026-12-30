// Economy v2 simulation (ECO-R1..R16): how many days a player needs for the skins, played on the real rules (play.ts -> src/meta).
// Run from anywhere: node tools/economy/simulate.mjs [players per row, default 1200]
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const PLAYERS = Number(process.argv[2] ?? 1200);
// Vite only reads the TypeScript here: no port, no dependency scan, and its cache stays out of node_modules.
const vite = await createServer({
  root: fileURLToPath(new URL('../..', import.meta.url)), configFile: false, envFile: false, appType: 'custom', logLevel: 'error',
  cacheDir: join(tmpdir(), 'mango-snake-economy-simulation'), optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
});
try {
  const { PEOPLE, playMany, quantile, skinsWith } = await vite.ssrLoadModule('/tools/economy/play.ts');
  for (const epics of [0, 3]) {
    const skins = skinsWith(epics), count = tier => skins.list.filter(s => s.tier === tier).length;
    const title = `${count('common') - 1} Common, ${count('rare')} Rare, ${epics} Epic`; // the starter skin is a Common nobody has to win
    console.log(`\n${title} (median of ${PLAYERS} players; d = day)`);
    for (const person of PEOPLE) {
      const rows = playMany(person, skins, PLAYERS), m = (key, q) => quantile(rows, key, q);
      const cells = [
        `first skin run ${m('firstRun')} (p90 ${m('firstRun', 0.9)})`, `Commons d${m('commons')}`, `first Rare d${m('firstRare')}`,
        `Rares d${m('rares')}`, ...(epics ? [`first Epic d${m('firstEpic')}`] : []), `all d${m('all')} (${m('all', 0.1)}-${m('all', 0.9)})`,
        `longest wait ${m('longestWait')} runs`, `left: ${m('coins')} coins, ${m('wild')} "?"`,
      ];
      console.log(`  ${person.name.padEnd(8)} ${cells.join(' | ')}`);
    }
  }
} finally { await vite.close(); }
