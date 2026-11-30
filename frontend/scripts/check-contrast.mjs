// Adapted from the Buzzer Beater theme (Isaiah's CS 639 P2 project).
// WCAG 2.1 contrast check for the design tokens in tokens.css, in both themes.
//
//   npm run check:theme   (from frontend/)
//
// Text pairs must reach 4.5:1 (SC 1.4.3, AA body text). Non-text pairs — focus rings,
// input borders, button and bar fills against their background — must reach 3:1
// (SC 1.4.11). Exits non-zero if any pair fails, so CI can gate on it.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const css = readFileSync(path.join(here, '../src/theme/tokens.css'), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');

/** Collect `--name: r g b;` declarations from every block whose selector matches. */
function tokensFor(selectorTest) {
  const out = {};
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    if (!selectorTest(selector)) continue;
    for (const [, name, r, g, b] of body.matchAll(/--([\w-]+):\s*(\d+)\s+(\d+)\s+(\d+)\s*;/g)) {
      out[name] = [Number(r), Number(g), Number(b)];
    }
  }
  return out;
}

const shared = tokensFor((s) => s.trim() === ':root');
const themes = {
  light: { ...shared, ...tokensFor((s) => s.includes("[data-theme='light']")) },
  dark: { ...shared, ...tokensFor((s) => s.includes("[data-theme='dark']")) },
};

function luminance([r, g, b]) {
  const lin = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const surfaces = ['canvas', 'surface', 'surface-2'];
const TEXT = 4.5;
const UI = 3;

/** [foreground, background, minimum] */
const pairs = [
  // Body text at all three levels on every surface it can sit on.
  ...['fg', 'fg-muted', 'fg-subtle'].flatMap((fg) => surfaces.map((bg) => [fg, bg, TEXT])),
  ['fg', 'surface-3', TEXT],
  ['fg-muted', 'surface-3', TEXT],
  // Filled buttons / badges and their labels.
  ['accent-fg', 'accent', TEXT],
  ['accent-fg', 'accent-hover', TEXT],
  ['success-fg', 'success', TEXT],
  ['warning-fg', 'warning', TEXT],
  ['danger-fg', 'danger', TEXT],
  ['info-fg', 'info', TEXT],
  // Coloured text on plain surfaces and on its own soft tint.
  ...['accent', 'success', 'warning', 'danger', 'info'].flatMap((tone) => [
    ...surfaces.map((bg) => [`${tone}-text`, bg, TEXT]),
    [`${tone}-text`, `${tone}-soft`, TEXT],
  ]),
  // Non-text: things you need to see to operate the UI.
  ['focus', 'canvas', UI],
  ['focus', 'surface', UI],
  ['line-strong', 'surface', UI],
  ['line-strong', 'surface-2', UI],
  ['accent', 'canvas', UI],
  ['accent', 'surface', UI],
  ['success', 'surface-3', UI],
  ['warning', 'surface-3', UI],
  ['danger', 'surface-3', UI],
  // Meter fills on their track (success, warning, danger are above).
  ['info', 'surface-3', UI],
  // Square badges: the tone border must show against the badge's own tint.
  ...['accent', 'success', 'warning', 'danger', 'info'].map((tone) => [tone, `${tone}-soft`, UI]),
  // A student-must-act row on the dashboard is tinted warning-soft; its text sits on it.
  ['fg', 'warning-soft', TEXT],
  ['fg-muted', 'warning-soft', TEXT],
  // "Requires More Info" in red on that amber row.
  ['danger-text', 'warning-soft', TEXT],
];

let failures = 0;
for (const [theme, t] of Object.entries(themes)) {
  console.log(`\n${theme.toUpperCase()}`);
  for (const [fg, bg, min] of pairs) {
    if (!t[fg] || !t[bg]) {
      console.log(`  MISSING  ${fg} on ${bg}`);
      failures++;
      continue;
    }
    const r = ratio(t[fg], t[bg]);
    const ok = r >= min;
    if (!ok) failures++;
    console.log(`  ${ok ? 'pass' : 'FAIL'}  ${r.toFixed(2).padStart(5)}:1  (min ${min})  ${fg} on ${bg}`);
  }
}

console.log(failures ? `\n${failures} pair(s) below the WCAG 2.1 AA bar.` : '\nAll pairs meet WCAG 2.1 AA.');
process.exitCode = failures ? 1 : 0;
