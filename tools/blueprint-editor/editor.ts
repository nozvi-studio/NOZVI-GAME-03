// BPE-R1..R9 blueprint editor page (dev server only): stamps, stage/level preview, live BP checks, save, play link. DOM only, no Phaser.
import balanceJson from '../../config/balance.json';
import type { BlueprintKind, BlueprintIssue } from '../../src/core';
import { parseBalance, startLane } from '../../src/core';
import { canPlace, eraseAt, gridFromRows, issuesFor, place, rawFromJson, rowsFromGrid, stampAt, type Grid, type Pos, type RawBlueprint } from './model';
import { rotate, STAMPS, type Offsets } from './stamps';

type Tool = { type: 'stamp'; id: string; kind: BlueprintKind; cells: Offsets } | { type: 'single'; kind: BlueprintKind } | { type: 'erase' };
const KIND_NAME: Record<BlueprintKind, string> = { R: 'Rock', F: 'Fence', I: 'Ice', M: 'Mud' };
const DRAFT_KEY = 'bpe.drafts.v1';

const b = parseBalance(structuredClone(balanceJson));
const perBiome = b.level.perBiome;
const runStarts = new Set([1, ...b.checkpoints.milestones.map(m => m.start)]); // BP-R12 (owner 2026-12-03)
const $ = (id: string): HTMLElement => document.getElementById(id)!;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e;
};

let list: RawBlueprint[] = [];
const grids = new Map<number, Grid>();
const names = new Map<number, string>();
const dirty = new Set<number>();
let biomeNo = 1, stage = 1, level = perBiome, hover: Pos | null = null, status = '', statusErr = false, lan: string[] = [];
let tool: Tool = { type: 'stamp', id: STAMPS[0]!.id, kind: STAMPS[0]!.kind, cells: STAMPS[0]!.cells };

const grid = (): Grid => grids.get(biomeNo)!;
const issuesOf = (bi: number): BlueprintIssue[] => issuesFor(list.find(r => r.biome === bi)!, names.get(bi)!, grids.get(bi)!, b);
const toolCells = (at: Pos): Pos[] => (tool.type === 'stamp' ? stampAt(tool.cells, at.x, at.y) : [at]);
const firstLevel = (bi: number): number => (bi - 1) * perBiome + 1;

function saveDrafts(): void {
  const out: Record<number, { name: string; rows: string[] }> = {};
  for (const bi of dirty) out[bi] = { name: names.get(bi)!, rows: rowsFromGrid(grids.get(bi)!) };
  try { if (dirty.size) localStorage.setItem(DRAFT_KEY, JSON.stringify(out)); else localStorage.removeItem(DRAFT_KEY); } catch { /* storage blocked */ }
}
function edit(next: Grid): void { grids.set(biomeNo, next); dirty.add(biomeNo); saveDrafts(); status = ''; render(); }

function apply(at: Pos, erase = false): void {
  if (erase || tool.type === 'erase') { if (grid().cells[at.y * grid().size + at.x]) edit(eraseAt(grid(), at.x, at.y)); return; }
  const cells = toolCells(at);
  if (!canPlace(grid(), cells)) return; // BPE-R4
  edit(place(grid(), cells, tool.kind, stage));
}

/** BPE-R9 reset the shown biome: back to the saved file (revert) or to an empty grid (clear). */
function resetBiome(clearAll: boolean): void {
  const saved = list.find(r => r.biome === biomeNo)!, n = saved.rows.length;
  if (clearAll) edit(gridFromRows([], n));
  else { grids.set(biomeNo, gridFromRows(saved.rows, n)); names.set(biomeNo, saved.name); dirty.delete(biomeNo); saveDrafts(); status = ''; render(); }
}

async function save(): Promise<void> {
  const body = { blueprints: list.map(r => ({ biome: r.biome, name: names.get(r.biome)!, rows: rowsFromGrid(grids.get(r.biome)!),
    ...(r.pieces ? { pieces: r.pieces } : {}) })) };
  try {
    const res = await fetch('/__blueprints', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) throw new Error(await res.text());
    list = body.blueprints; dirty.clear(); saveDrafts(); status = 'Saved to config/terrain.json'; statusErr = false;
  } catch (e) { status = `Save failed: ${e instanceof Error ? e.message : String(e)}`; statusErr = true; }
  render();
}

function segment(values: number[], current: number, onPick: (v: number) => void, label: (v: number) => string): HTMLElement {
  const s = el('span', 'seg');
  for (const v of values) { const btn = el('button', v === current ? 'on' : '', label(v)); btn.onclick = () => onPick(v); s.append(btn); }
  return s;
}

function renderTop(allOk: boolean): void {
  const top = $('top'); top.replaceChildren();
  const biomes = list.map(r => r.biome);
  const pick = el('label', '', 'Biome'); pick.append(segment(biomes, biomeNo, v => { biomeNo = v; hover = null; render(); }, v => String(v)));
  const name = el('label', '', 'Name'); const input = el('input'); input.type = 'text'; input.value = names.get(biomeNo)!;
  input.onchange = () => { if (input.value.trim()) { names.set(biomeNo, input.value.trim()); dirty.add(biomeNo); saveDrafts(); render(); } };
  name.append(input);
  const st = el('label', '', 'Place stage'); st.append(segment([1, 2, 3, 4, 5].slice(0, perBiome), stage, v => { stage = v; render(); }, v => String(v)));
  const lv = el('label', '', 'Show level'); lv.append(segment([1, 2, 3, 4, 5].slice(0, perBiome), level, v => { level = v; render(); }, v => `L${firstLevel(biomeNo) + v - 1}${runStarts.has(firstLevel(biomeNo) + v - 1) ? ' ★' : ''}`));
  const saveBtn = el('button', 'primary', dirty.size ? `Save (${dirty.size} changed)` : 'Save');
  saveBtn.disabled = !allOk || !dirty.size; saveBtn.title = allOk ? '' : 'Fix every check first (a broken terrain.json stops the game)';
  saveBtn.onclick = () => { void save(); };
  const gameLevel = firstLevel(biomeNo) + level - 1, path = `/?debug=1&level=${gameLevel}`;
  const play = el('button', 'ghost', `Play L${gameLevel}`); play.onclick = () => window.open(path, '_blank');
  const revert = el('button', 'ghost', 'Revert biome'); revert.title = 'Drop unsaved changes of this biome (back to config/terrain.json)';
  revert.disabled = !dirty.has(biomeNo);
  revert.onclick = () => { if (confirm(`Drop unsaved changes of biome ${biomeNo}?`)) resetBiome(false); };
  const clear = el('button', 'ghost', 'Clear biome'); clear.title = 'Remove every tile of this biome';
  clear.onclick = () => { if (confirm(`Remove every tile of biome ${biomeNo}?`)) resetBiome(true); };
  const st2 = el('span', statusErr ? 'err' : '', status); st2.id = 'status';
  top.append(pick, name, st, lv, saveBtn, revert, clear, play, st2);
  if (lan.length) { const phone = el('span', '', 'Phone: '); phone.append(el('code', '', `http://${lan[0]}:${location.port}${path}`)); top.append(phone); }
}

function mini(cells: Offsets, kind: BlueprintKind): HTMLElement {
  const w = Math.max(...cells.map(c => c[0])) + 1, h = Math.max(...cells.map(c => c[1])) + 1;
  const m = el('span', 'mini'); m.style.gridTemplateColumns = `repeat(${w}, 9px)`;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) m.append(el('i', cells.some(c => c[0] === x && c[1] === y) ? `k-${kind}` : ''));
  return m;
}

function renderPalette(): void {
  const p = $('palette'); p.replaceChildren();
  const how = el('div', 'how');
  how.innerHTML = '<b>How to</b><br>1. Pick a piece below<br>2. Pick <b>Place stage</b> (top)<br>3. <b>Left-click</b> the grid to place<br><b>Right-click</b> a cell to remove it<br><b>R</b> rotate, <b>1-5</b> stage, <b>E</b> eraser';
  p.append(how);
  for (const kind of ['R', 'F', 'I', 'M'] as const) {
    p.append(el('h3', '', KIND_NAME[kind]));
    for (const s of STAMPS.filter(x => x.kind === kind)) {
      const on = tool.type === 'stamp' && tool.id === s.id;
      const btn = el('button', `tool${on ? ' on' : ''}`); btn.append(mini(on && tool.type === 'stamp' ? tool.cells : s.cells, kind), el('span', '', s.label));
      btn.onclick = () => { tool = { type: 'stamp', id: s.id, kind, cells: s.cells }; render(); };
      p.append(btn);
    }
    const single = el('button', `tool${tool.type === 'single' && tool.kind === kind ? ' on' : ''}`);
    single.append(mini([[0, 0]], kind), el('span', '', `${KIND_NAME[kind]} single cell`));
    single.onclick = () => { tool = { type: 'single', kind }; render(); };
    p.append(single);
  }
  p.append(el('h3', '', 'Tools'));
  const erase = el('button', `tool${tool.type === 'erase' ? ' on' : ''}`, 'Eraser (E)'); erase.onclick = () => { tool = { type: 'erase' }; render(); };
  const rot = el('button', 'tool', 'Rotate stamp (R)'); rot.onclick = () => rotateTool();
  p.append(erase, rot);
}

function renderGrid(issues: BlueprintIssue[]): void {
  const g = grid(), n = g.size, box = $('grid'); box.replaceChildren();
  box.style.gridTemplateColumns = `repeat(${n}, var(--cell))`;
  const lane = new Set(runStarts.has(firstLevel(biomeNo) + level - 1) ? startLane(b, n).map(c => `${c.x},${c.y}`) : []);
  const bad = new Set(issues.filter(i => i.level === level).flatMap(i => i.cells.map(c => `${c.x},${c.y}`)));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const c = g.cells[y * n + x], k = `${x},${y}`, cls = ['c'];
    if (x === 0 || y === 0 || x === n - 1 || y === n - 1) cls.push('ring');
    else if (lane.has(k)) cls.push('lane');
    if (c) { cls.push(`k-${c.kind}`); if (c.stage > level) cls.push('future'); if (c.stage === level) cls.push('newest'); }
    if (bad.has(k)) cls.push('bad');
    const cell = el('div', cls.join(' '), c ? `${c.kind}${c.stage}` : '');
    cell.dataset.x = String(x); cell.dataset.y = String(y);
    box.append(cell);
  }
  paintGhost();
}

// BPE-R4 the ghost only toggles classes on the existing cells: rebuilding the grid under the pointer would swallow clicks.
function paintGhost(): void {
  const g = grid(), box = $('grid');
  const ghost = hover ? toolCells(hover) : [], ok = !hover || tool.type === 'erase' || canPlace(g, ghost);
  const set = new Set(ghost.map(c => `${c.x},${c.y}`));
  for (const cell of Array.from(box.children) as HTMLElement[]) {
    const on = set.has(`${cell.dataset.x},${cell.dataset.y}`);
    cell.classList.toggle('ghost', on && ok); cell.classList.toggle('ghost-bad', on && !ok);
  }
}
const cellOf = (e: MouseEvent): Pos | null => {
  const t = (e.target as HTMLElement).closest<HTMLElement>('.c');
  return t?.dataset.x ? { x: Number(t.dataset.x), y: Number(t.dataset.y) } : null;
};
function bindGrid(): void {
  const box = $('grid');
  box.addEventListener('mousemove', e => { const p = cellOf(e); if (p && (p.x !== hover?.x || p.y !== hover?.y)) { hover = p; paintGhost(); } });
  box.addEventListener('mouseleave', () => { hover = null; paintGhost(); });
  box.addEventListener('mousedown', e => { const p = cellOf(e); if (!p || (e.button !== 0 && e.button !== 2)) return; e.preventDefault(); apply(p, e.button === 2); });
  box.addEventListener('contextmenu', e => e.preventDefault());
}

function renderIssues(issues: BlueprintIssue[], others: number[]): void {
  const p = $('issues'); p.replaceChildren(el('h3', '', `Checks - biome ${biomeNo}`));
  const ul = el('ul');
  if (!issues.length) ul.append(el('li', 'ok', 'All 5 levels pass BP-R7, R10..R14.'));
  for (const i of issues) {
    const li = el('li', '', `L${firstLevel(biomeNo) + i.level - 1} (stage ${i.level}) ${i.rule}: ${i.text}`);
    li.onclick = () => { level = i.level; render(); };
    ul.append(li);
  }
  p.append(ul);
  if (others.length) p.append(el('p', 'other', `Other biomes with failures: ${others.join(', ')} (Save stays off).`));
}

function render(): void {
  const issues = issuesOf(biomeNo);
  const others = list.map(r => r.biome).filter(bi => bi !== biomeNo && issuesOf(bi).length > 0);
  renderTop(issues.length === 0 && others.length === 0);
  renderPalette(); renderGrid(issues); renderIssues(issues, others);
  $('hint').textContent = 'Click: place the stamp with the current stage. Right-click: erase a cell. R: rotate. 1-5: stage. E: eraser. '
    + 'Yellow = snake start lane, shown only on run-start levels (L1 and checkpoint starts L' + [...runStarts].filter(l => l > 1).join(', L') + '); keep it free there. Faint tiles appear at a later level; outlined tiles are new at the shown level.';
}

function rotateTool(): void { if (tool.type === 'stamp') { tool = { ...tool, cells: rotate(tool.cells) }; render(); } }

addEventListener('keydown', e => {
  if (e.target instanceof HTMLInputElement) return;
  if (e.key === 'r' || e.key === 'R') rotateTool();
  else if (e.key === 'e' || e.key === 'E') { tool = { type: 'erase' }; render(); }
  else if (/^[1-5]$/.test(e.key) && Number(e.key) <= perBiome) { stage = Number(e.key); render(); }
});
addEventListener('beforeunload', e => { if (dirty.size) e.preventDefault(); }); // BPE-R9

async function boot(): Promise<void> {
  const json: unknown = await (await fetch('/config/terrain.json', { cache: 'no-store' })).json();
  list = rawFromJson(json);
  for (const r of list) { grids.set(r.biome, gridFromRows(r.rows, r.rows.length)); names.set(r.biome, r.name); }
  try { // BPE-R9 restore unsaved drafts
    const drafts = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null') as Record<string, { name: string; rows: string[] }> | null;
    if (drafts && Object.keys(drafts).length && confirm('Restore unsaved blueprint editor changes?')) {
      for (const [bi, d] of Object.entries(drafts)) if (grids.has(Number(bi))) {
        grids.set(Number(bi), gridFromRows(d.rows, d.rows.length)); names.set(Number(bi), d.name); dirty.add(Number(bi));
      }
    } else localStorage.removeItem(DRAFT_KEY);
  } catch { /* storage blocked or bad draft */ }
  try { lan = await (await fetch('/__lan')).json() as string[]; } catch { lan = []; }
  bindGrid(); render();
}
void boot();
