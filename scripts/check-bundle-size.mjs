/**
 * Fails if the patient app's first-load JavaScript is over budget (gzipped).
 * Run after `npm run build`:  node scripts/check-bundle-size.mjs
 */
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const BUDGET_KB = 200;
const dist = 'apps/patient/dist';
const html = readFileSync(`${dist}/index.html`, 'utf8');
const scripts = [
  ...html.matchAll(/<(?:script[^>]+src|link[^>]+rel="modulepreload"[^>]+href)="([^"]+\.js)"/g),
].map((m) => m[1]);
let total = 0;
for (const src of scripts) {
  const kb = gzipSync(readFileSync(`${dist}${src}`)).length / 1024;
  total += kb;
  console.log(`${src}: ${kb.toFixed(1)} KB gzipped`);
}
console.log(`First-load JS: ${total.toFixed(1)} KB gzipped (budget ${BUDGET_KB} KB)`);
if (total > BUDGET_KB) {
  console.error('Over budget! Lazy-load the new code or remove a dependency.');
  process.exit(1);
}
