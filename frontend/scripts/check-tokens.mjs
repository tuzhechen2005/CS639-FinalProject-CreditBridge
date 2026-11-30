// Adapted from the Buzzer Beater theme (Isaiah's CS 639 P2 project).
// Fails if any app source hard-codes a colour instead of using a design token.
//
//   npm run check:theme   (from frontend/)
//
// The Tailwind preset already removes the default palette (so `bg-slate-800` compiles to
// nothing); this check makes a stray one a CI failure instead of a silent missing style, and
// also catches hex / rgb() / hsl() literals in TS/TSX (canvas code reads tokens through
// tokenColor() instead). Token references like `rgb(var(--accent))` are allowed.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const frontend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const PALETTE =
  'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
const UTILITY =
  'bg|text|border|border-[trblxy]|ring|ring-offset|from|via|to|placeholder|divide|outline|fill|stroke|accent|caret|decoration|shadow';
const rules = [
  { name: 'palette class', re: new RegExp(`\\b(?:${UTILITY})-(?:(?:${PALETTE})-\\d{2,3}|white|black)\\b`, 'g') },
  { name: 'hex colour', re: /(?<![\w&])#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?(?:[0-9a-fA-F]{2})?\b/g },
  // `rgb(var(--x))` is a token reference; `rgb(${value})` is tokenColor() building one.
  { name: 'colour function', re: /\b(?:rgba?|hsla?)\((?!\s*(?:var\(--|\$\{))/g },
];

function* sourceFiles(dir) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) yield* sourceFiles(full);
    else if (/\.(tsx?|css)$/.test(entry)) yield full;
  }
}

let problems = 0;
let files = 0;
{
  for (const file of sourceFiles(path.join(frontend, 'src'))) {
    files++;
    const lines = readFileSync(file, 'utf-8').split('\n');
    lines.forEach((line, i) => {
      for (const { name, re } of rules) {
        for (const match of line.matchAll(re)) {
          problems++;
          console.log(`${path.relative(frontend, file)}:${i + 1}  ${name}: ${match[0]}`);
        }
      }
    });
  }
}

console.log(
  problems
    ? `\n${problems} hard-coded colour(s) found in ${files} files — use the tokens in src/theme/tokens.css (docs/style-guide.md).`
    : `No hard-coded colours in ${files} source files.`,
);
process.exitCode = problems ? 1 : 0;
