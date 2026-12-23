// Median (min-max) per variant from measure.mjs output. Usage: node summary.mjs DIR [labelRegex]
import fs from 'node:fs';
const dir = process.argv[2] + '/', re = new RegExp(process.argv[3] ?? '.'), g = {};
for (const f of fs.readdirSync(dir)) if (/-\d+\.json$/.test(f) && re.test(f)) (g[f.replace(/-\d+\.json$/, '')] ??= []).push(JSON.parse(fs.readFileSync(dir + f)));
const med = a => { a = a.filter(v => v != null && !Number.isNaN(v)).sort((p, q) => p - q); return a.length ? `${a[a.length >> 1]} (${a[0]}-${a.at(-1)})` : '-'; };
const gaps = (j, a, b) => j.frames.filter(f => f[0] >= a && f[0] < b && f[1] > 100).length;
const F = { 'tap->loading': j => j.marks.loadingShown - j.marks['boot:loading'], 'real load ms': j => j.marks.realLoadDone - j.marks.loadingShown, 'real load fps': j => j.realLoadFrames?.fps, 'worst loading': j => j.worstLoading,
  'loading ms': j => j.marks.loadingLeft - j.marks.loadingShown, 'gaps>100': j => gaps(j, j.marks.loadingShown, j.marks.loadingLeft), 'exit->live': j => j.marks.heroRig - j.marks.loadingLeft, 'worst Home': j => j.worstHome, 'worst live+3s': j => Math.max(...j.frames.filter(f => f[0] > j.marks.heroRig + 60 && f[0] < j.marks.heroRig + 3000 && !(j.marks['scene:Game'])).map(f => f[1])), 'tap->live': j => j.marks.heroRig - j.marks['boot:loading'], 'frozen tap->live': j => j.frozenToHomeLiveMs };
console.log('| variant | n | ' + Object.keys(F).join(' | ') + ' |\n|' + '---|'.repeat(Object.keys(F).length + 2));
for (const [k, v] of Object.entries(g)) console.log(`| ${k} | ${v.length} | ${Object.values(F).map(f => med(v.map(f))).join(' | ')} |`);
for (const [k, v] of Object.entries(g)) { const b = [...new Set(v.map(j => j.build ?? 'unknown'))]; console.log(`build of ${k}: ${b.join(' AND ')}${b.length > 1 ? '  <-- MIXED BUILDS' : ''}`); }
const bad = Object.values(g).flat().filter(j => !j.heroOk || j.exc.length); console.log('runs with errors:', bad.length, bad.map(j => j.label + ' ' + j.exc).join('; '));
