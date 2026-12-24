#!/usr/bin/env node
// SKA-W1-R6 import (or --check) one skin package from the animation lab into public/skins/<id>/; the atlas picture goes to assets/raw/png/ (ASSET-R14). Never writes to the lab, config/ or locales.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DEFAULT_LAB = resolve(REPO, '..', 'rigby-animal-kit', 'animation-lab');
const STILLS = ['idle', 'eat', 'dead'];
const ID_PATTERN = /^[a-z][a-z0-9]*$/; // same rule as src/core/skinProfiles.ts SKIN_ID_PATTERN (destination ids)
const LAB_ID_PATTERN = /^[a-z][a-z0-9_]*$/; // lab folder names may carry a version suffix, e.g. ginger_v2

/** SKA-W1-R5 largest keyframe time of one animation, in ms (copy of tests/support/rigJson.ts clipLengthMs). */
export function clipLengthMs(json, clip) {
  let max = 0;
  const walk = (n) => {
    if (Array.isArray(n)) {
      for (const item of n) {
        if (item && typeof item === 'object' && typeof item.time === 'number') max = Math.max(max, item.time);
        walk(item);
      }
    } else if (n && typeof n === 'object') for (const v of Object.values(n)) walk(v);
  };
  walk(json.animations?.[clip]);
  return Math.round(1000 * max);
}

function parseArgs(argv) {
  const o = { id: null, from: DEFAULT_LAB, check: false, rigOnly: false, as: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--check') o.check = true;
    else if (a === '--rig-only') o.rigOnly = true;
    else if (a === '--from' || a === '--as') {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) throw new Error(`${a} needs a value`);
      if (a === '--from') o.from = resolve(v); else o.as = v;
    }
    else if (a.startsWith('--')) throw new Error(`unknown option ${a}`);
    else if (!o.id) o.id = a;
    else throw new Error(`unexpected argument ${a}`);
  }
  if (!o.id) throw new Error('usage: npm run skins:import -- <id> [--from <labDir>] [--check] [--rig-only] [--as <id>]');
  for (const [label, v, pattern] of [['skin id', o.id, o.as ? LAB_ID_PATTERN : ID_PATTERN], ['--as id', o.as, ID_PATTERN]]) {
    if (v !== null && !pattern.test(v)) throw new Error(`invalid ${label} "${v}": use lowercase letters and digits, starting with a letter`);
  }
  return o;
}

const sha = (buf) => createHash('sha256').update(buf).digest('hex');

function plan(o) {
  const dest = o.as ?? o.id; // destination skin id
  const out = join(REPO, 'public', 'skins', dest);
  const master = join(REPO, 'assets', 'raw', 'png', 'skins', dest);
  const rigDir = join(o.from, 'public', 'rigs', o.id);
  const files = [];
  for (const ext of ['json', 'atlas', 'png']) files.push({ src: join(rigDir, `${o.id}.${ext}`), dst: join(ext === 'png' ? master : out, `${dest}.${ext}`), atlas: ext === 'atlas' });
  if (!o.rigOnly) {
    files.push({ src: join(o.from, 'public', 'skins', `${o.id}.webp`), dst: join(out, 'portrait.webp') });
    for (const s of STILLS) {
      // Lab ships the head renders as public/rigs/<id>/<id>-head-<s>.webp; qa/ska/rigs/<id>/stills/<s>.webp is the fallback.
      const primary = join(rigDir, `${o.id}-head-${s}.webp`);
      const fallback = join(o.from, 'qa', 'ska', 'rigs', o.id, 'stills', `${s}.webp`);
      files.push({ src: existsSync(primary) || !existsSync(fallback) ? primary : fallback, dst: join(out, `still-${s}.webp`) });
    }
  }
  return { dest, out, master, files };
}

/** Bytes that would be written: the atlas page line names the shipped WebP, under the destination id. */
function content(f, o) {
  let buf = readFileSync(f.src);
  if (f.atlas) {
    // Rewrite only the page-name line, keeping each line ending as it is (string compare, no RegExp from the id).
    const page = `${o.id}.png`;
    buf = Buffer.from(buf.toString('utf8').split('\n').map(line => {
      const body = line.endsWith('\r') ? line.slice(0, -1) : line;
      return body.trim() === page ? `${o.as ?? o.id}.webp${line.endsWith('\r') ? '\r' : ''}` : line;
    }).join('\n'));
  }
  return buf;
}

function main() {
  const o = parseArgs(process.argv.slice(2));
  const { dest, out, master, files } = plan(o);
  if (!o.check) for (const dir of [out, master]) mkdirSync(dir, { recursive: true });
  let rigJson = null;
  for (const f of files) {
    const name = basename(f.dst);
    if (!existsSync(f.src)) { console.log(`MISSING  ${name}  (lab: ${f.src})`); continue; }
    const buf = content(f, o);
    if (name === `${dest}.json`) rigJson = JSON.parse(buf.toString('utf8'));
    if (o.check) {
      const state = !existsSync(f.dst) ? 'MISSING' : sha(readFileSync(f.dst)) === sha(buf) ? 'SYNCED' : 'CHANGED';
      console.log(`${state.padEnd(8)} ${name}  ${sha(buf)}`);
    } else {
      if (f.atlas) writeFileSync(f.dst, buf); else copyFileSync(f.src, f.dst);
      console.log(`COPIED   ${name}  ${sha(buf)}`);
    }
  }
  if (o.check) return;
  console.log(`\nNow make the picture the app ships: python tools/art/shipPng.py skins/${dest}`);
  const clips = {};
  if (rigJson) {
    const map = { idle: 'idleMs', eat: 'eatMs', dead: 'deadMs', poke: 'pokeMs', celebrate: 'celebrateMs', denied: 'deniedMs', fidget_1: 'fidget1Ms', fidget_2: 'fidget2Ms', fidget_3: 'fidget3Ms' };
    for (const [clip, field] of Object.entries(map)) if (rigJson.animations?.[clip]) clips[field] = clipLengthMs(rigJson, clip);
  }
  const skeleton = { id: dest, rig: { clips }, head: { kind: o.rigOnly ? 'svg' : 'stills' } };
  console.log('\nskins.list entry skeleton (add tier, marking, fx, sfx, fidgets, body, halo by hand):');
  console.log(JSON.stringify(skeleton, null, 2));
}

try { main(); } catch (e) { console.error(e.message); process.exit(1); }
