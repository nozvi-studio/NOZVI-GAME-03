import { expect, it } from 'vitest';

const sources = import.meta.glob('../../../src/game/{dom,hud,juice,scenes,ui,flow}/**/*.ts', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;

// I18N-R10 Exceptions are exact strings at exact files, never whole directories.
const DEBUG_LABELS: Record<string, readonly string[]> = {
  'dom/screens/charactersScreen.ts': ['Add debug coins'], // Only rendered behind ?debug=1.
  'dom/screens/marbleScreen.ts': ['Add debug marbles'], // Only rendered behind ?debug=1.
};
const sinks = /\.(?:textContent|innerText|ariaLabel|title|placeholder)\s*=(?!=)|\[\s*['"](?:textContent|innerText|aria-label|title|placeholder)['"]\s*\]\s*=(?!=)|['"](?:aria-label|title|placeholder)['"]\s*:|\b(?:ariaLabel|title|placeholder)\s*:|\.setAttribute\(\s*['"](?:aria-label|title|placeholder)['"]\s*,|\.add\.text\(|\.setText\(|\b(?:mysticPageTitleSvg|mysticWordmarkSvg|hudLabel|roundIconBtn|ctaButton)\(|\.innerHTML\s*=/g;

// Read one expression/argument, respecting strings, nested calls and template interpolation.
function expressionEnd(source: string, start: number, stop: RegExp): number {
  for (let i = start; i < source.length; i++) {
    const ch = source[i]!;
    if (stop.test(ch)) return i;
    if (ch === '"' || ch === "'" || ch === '`') i = stringEnd(source, i);
    else if (ch === '(' || ch === '[' || ch === '{') {
      const close = ch === '(' ? /\)/ : ch === '[' ? /\]/ : /\}/;
      i = expressionEnd(source, i + 1, close);
    }
  }
  return source.length;
}

function stringEnd(source: string, start: number): number {
  const quote = source[start];
  for (let i = start + 1; i < source.length; i++) {
    if (source[i] === '\\') { i++; continue; }
    if (source[i] === quote) return i;
    if (quote === '`' && source.slice(i, i + 2) === '${') i = expressionEnd(source, i + 2, /\}/);
  }
  return source.length;
}

function rawLiterals(expression: string): string[] {
  const literals: string[] = [];
  for (let i = 0; i < expression.length; i++) {
    // Catalogue arguments, layout lookups, icon identifiers and Phaser object names are not display text.
    const lookup = /^(?:(?:[\w$]+\.)?t|at|icon|mysticButtonIcon|mysticSettingIcon|mysticRowIcon|mysticGroupIcon|\.setName)\s*\(/.exec(expression.slice(i));
    if (lookup && (i === 0 || !/[\w$]/.test(expression[i - 1]!))) {
      i = expressionEnd(expression, i + lookup[0].length, /\)/);
      continue;
    }
    const ch = expression[i];
    if (ch !== '"' && ch !== "'" && ch !== '`') continue;
    const end = stringEnd(expression, i);
    const value = expression.slice(i + 1, end);
    // Comparisons select a branch using an internal id; their operands are not displayed.
    if (/[=!]==?\s*$/.test(expression.slice(0, i)) || /^\s*[=!]==?/.test(expression.slice(end + 1))) {
      i = end;
      continue;
    }
    if (ch === '`') {
      let text = '';
      for (let j = 0; j < value.length; j++) {
        if (value.slice(j, j + 2) === '${') {
          const close = expressionEnd(value, j + 2, /\}/);
          literals.push(...rawLiterals(value.slice(j + 2, close)));
          j = close;
        } else text += value[j];
      }
      literals.push(text);
    } else literals.push(value);
    i = end;
  }
  return literals;
}

// Variable indirection is not tracked: const copy = "Play"; node.textContent = copy needs review.
// I18N-R10 Scan only text sinks; comments, CSS, catalogue keys and game identifiers are not copy.
function violations(source: string, file: string): string[] {
  if (file === 'scenes/ArtPreviewScene.ts') return []; // Entire scene is a debug-only art tool.
  const found: string[] = [];
  // Preserve offsets/newlines for useful diagnostics while skipping comments.
  const code = source.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/[^\n]*/gm, match => match.replace(/[^\n]/g, ' '));
  for (const match of code.matchAll(sinks)) {
    let start = match.index + match[0].length;
    const skip = match[0] === '.add.text(' ? 2 : match[0] === 'hudLabel(' ? 3 : match[0] === 'roundIconBtn(' ? 2 : match[0] === 'ctaButton(' ? 1 : 0;
    for (let arg = 0; arg < skip; arg++) {
      start = expressionEnd(code, start, /,/) + 1;
    }
    while (/\s/.test(code[start] ?? 'x')) start++;
    // Object layout keys named title are not display sinks unless the value is a literal.
    if (/:$/.test(match[0]) && /title/.test(match[0]) && !/['"`]/.test(code[start]!)) continue;
    // GameScene creates fpsText only behind isDebug; exempt that receiver, never other texts.
    if (file === 'scenes/GameScene.ts' && code.slice(Math.max(0, match.index - 12), match.index).endsWith('this.fpsText')) continue;
    const end = expressionEnd(code, start, match[0] === 'mysticWordmarkSvg(' ? /[;)]/ : /[,;)}]/);
    for (let literal of rawLiterals(code.slice(start, end))) {
      if (match[0].includes('innerHTML')) literal = literal.replace(/<[^>]*>/g, '');
      // Digits, whitespace and symbols (including countdowns and chevrons) need no translation.
      if (!/[A-Za-z]/.test(literal) || ['Mango Snake', 'MANGO', 'SNAKE'].includes(literal)) continue;
      if (DEBUG_LABELS[file]?.includes(literal)) continue;
      found.push(`${file}:${code.slice(0, match.index).split('\n').length}: ${literal}`);
    }
  }
  // Inline SVG/HTML accessibility copy must use interpolated lookups as well.
  for (const match of code.matchAll(/<[A-Za-z][^<>]*?\b(?:aria-label|title|placeholder)\s*=\s*(["'])([A-Za-z][A-Za-z .!?]*)\1/g)) {
    if (match[2] !== 'Mango Snake') found.push(`${file}:${code.slice(0, match.index).split('\n').length}: ${match[2]}`);
  }
  for (const match of code.matchAll(/<title>\s*([A-Za-z][A-Za-z .!?]*)<\/title>/g)) {
    if (match[1] !== 'Mango Snake') found.push(`${file}:${code.slice(0, match.index).split('\n').length}: ${match[1]}`);
  }
  return found;
}

it('I18N-R10 DOM, HUD, juice, scene, UI and flow text sinks use catalogue lookups instead of raw English', () => {
  expect(Object.keys(sources).length).toBeGreaterThan(20);
  const found = Object.entries(sources).flatMap(([path, code]) =>
    violations(code, path.split('/src/game/')[1]!));
  expect(found).toEqual([]);
});

it.each([
  "node.textContent = 'Play';",
  'node.innerText = "Play";',
  "node.title = 'Settings';",
  "node.placeholder = 'Name';",
  "node['textContent'] = 'Play';",
  "node.setAttribute('aria-label', 'Pause');",
  "const attrs = { 'aria-label': 'Pause' };",
  "const attrs = { title: 'Settings' };",
  "const attrs = { placeholder: 'Name' };",
  "node.ariaLabel = 'Pause';",
  "scene.add.text(x(1, 2), y, 'Level');",
  "text.setText(`Level ${n}`);",
  "node.textContent = ready ? t('home.play') : 'Wait';",
  "node.textContent = `${t('home.play')} again`;",
  "node.textContent = ready\n ? t('home.play')\n : 'Wait';",
  "node.title =\n 'Settings';",
  "mysticPageTitleSvg('LOADOUT');",
  "hudLabel(scene, x, y, 'Paused', 24, 'white');",
  "mysticWordmarkSvg('HELLO', 'SNAKE');",
  "roundIconBtn('back', 'qa-back', 'Back', onTap);",
  "ctaButton('qa-play', 'Play', 'green', onTap);",
  'node.innerHTML = `<span>Play</span>`;',
  'node.innerHTML = `<span>${ready ? t("home.play") : "Wait"}</span>`;',

  `const svg = '<svg aria-label="Settings"></svg>';`,
  `const svg = '<svg><title>Settings</title></svg>';`,
])('I18N-R10 rejects raw English at a text sink: %s', code => {
  expect(violations(code, 'dom/screens/example.ts')).toHaveLength(1);
});

it('I18N-R10 permits catalogue lookups, brand, numeric/symbol text, and exact debug exceptions', () => {
  const code = [
    "node.textContent = t('home.play');",
    "node.title = t(`skill.${id}.name`);",
    "node.textContent = t('home.startAt', { level: n });",
    "node.textContent = 'Mango Snake';",
    "node.textContent = '123';",
    "text.setText(`${n}/${max}`);",
    "scene.add.text(0, 0, '‹', { color: 'white' });",
    "const layout = { title: at('title') };",
    "const layout = { title: { font: 'Nunito' } };",
    "mysticWordmarkSvg('MANGO', 'SNAKE');",
    'node.innerHTML = `<span class="button">${t("home.play")}</span>`;',

    "// node.textContent = 'Comment';",
  ].join('\n');
  expect(violations(code, 'dom/screens/example.ts')).toEqual([]);
  expect(violations("node.title = 'Add debug coins';", 'dom/screens/charactersScreen.ts')).toEqual([]);
  expect(violations("node.title = 'Add debug coins';", 'dom/screens/example.ts')).toHaveLength(1);
});

it('I18N-R10 confines debug exemptions to the exact scene or FPS receiver', () => {
  expect(violations("scene.add.text(0, 0, 'Debug');", 'scenes/ArtPreviewScene.ts')).toEqual([]);
  expect(violations("this.fpsText.setText(`${fps} fps`);", 'scenes/GameScene.ts')).toEqual([]);
  expect(violations("this.scoreText.setText('Score');", 'scenes/GameScene.ts')).toHaveLength(1);
  expect(violations("this.fpsText.setText('Score');", 'scenes/OtherScene.ts')).toHaveLength(1);
  expect(violations("mysticWordmarkSvg('MANGO', 'Play');", 'dom/example.ts')).toHaveLength(1);
});
