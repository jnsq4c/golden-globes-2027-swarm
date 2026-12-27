/**
 * Shift-Left UI Layout Guard (`npm run check:ui`)
 * Prevents viewport-lock regressions that crush stacked desktop cards (e.g., the 6-row
 * Election Results & Market Pricing Matrix) on standard laptop browser heights (760-920px).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function read(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

const failures = [];

const indexCss = read('src/index.css');
if (/html,\s*body(?:\s*,\s*#root)?\s*\{[^}]*overflow(?:-x)?:\s*hidden;/s.test(indexCss)) {
  failures.push(
    'src/index.css sets `overflow: hidden` or `overflow-x: hidden` on html/body — use `overflow-x: clip;` so desktop page scrolling and `position: sticky` headers both work cleanly.'
  );
}

const appTsx = read('src/App.tsx');
if (/hidden lg:flex[^"]*h-screen[^"]*overflow-hidden/.test(appTsx)) {
  failures.push(
    'src/App.tsx locks the desktop container to `h-screen overflow-hidden` — use `min-h-screen` so stacked cards are never crushed on laptop heights.'
  );
}
if (/<main[^>]*overflow-hidden/.test(appTsx)) {
  failures.push(
    'src/App.tsx applies `overflow-hidden` to `<main>` — allow natural vertical expansion on desktop.'
  );
}

const mainDesk = read('src/components/MainDeskColumn.tsx');
if (!/Election Results &amp; Market Pricing Matrix/.test(mainDesk)) {
  failures.push('src/components/MainDeskColumn.tsx is missing the Election Results & Market Pricing Matrix card.');
} else if (!/m3e-gala-card[^"]*min-h-\[\d+px\][^"]*"[\s\S]{0,400}Election Results &amp; Market Pricing Matrix/.test(mainDesk)) {
  failures.push(
    'src/components/MainDeskColumn.tsx Matrix card must declare an explicit `min-h-[...px]` so all 6 nominees remain un-smushed.'
  );
}

const rightCol = read('src/components/RightIntelColumn.tsx');
if (!/m3e-gala-card[^"]*min-h-\[\d+px\][^"]*"[\s\S]{0,900}Live Ballot Wire/.test(rightCol)) {
  failures.push(
    'src/components/RightIntelColumn.tsx Live Ballot Wire panel must declare an explicit `min-h-[...px]` alongside internal scrolling.'
  );
}

if (failures.length > 0) {
  console.error('FAIL: UI layout guard detected desktop viewport-crushing regressions:');
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}

console.log('PASS: UI layout guard verified full-page desktop scrolling and minimum card heights.');
