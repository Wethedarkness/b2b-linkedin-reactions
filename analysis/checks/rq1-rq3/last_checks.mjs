// (1) appendix overlap counts: authors who used both the image format and text only inside each label; (2) author-resampled interval for the median next-result percentile.
import fs from 'node:fs'; import path from 'node:path';
import { load, quant, pct, makeRng, OCC } from './replib.mjs';
const { rows } = load();
const app = fs.readFileSync(new URL('../../../paper/main.tex', import.meta.url).pathname, 'utf8');
const names = { 'Industry insight': 'industry_insight', 'Personal story': 'personal_story', 'Celebratory': 'celebratory', 'Hiring': 'hiring', 'Event': 'event', 'Company update': 'company_update', 'Product update': 'product_update', 'Customer highlight': 'customer_highlight', 'Meme': 'meme', 'Non-occasion labels pooled': null };
let bad = 0, n = 0;
for (const [label, cat] of Object.entries(names)) {
  const m = new RegExp(label.replace(/[-]/g, '\\-') + ' \\(([\\d,]+)/([\\d,]+); ([\\d,]+)/([\\d,]+)\\)').exec(app); if (!m) { console.log('not found in appendix:', label); bad++; continue; }
  const want = m.slice(1, 5).map(s => +s.replace(/,/g, ''));
  const a = rows.filter(r => cat ? r.cat === cat : (r.cat && !OCC.has(r.cat)));
  const P = f => new Set(a.filter(r => r.fmt === f).map(r => r.pid)); const t = P('text only'); const both = f => [...P(f)].filter(p => t.has(p)).length;
  const mine = [a.length, new Set(a.map(r => r.pid)).size, both('3+ images'), both('1-2 images')]; n += 4;
  const ok = mine.every((v, i) => v === want[i]); if (!ok) bad++; console.log(label.padEnd(28), 'paper', want.join('/'), '| mine', mine.join('/'), ok ? 'MATCH' : 'DIFFERS');
}
console.log(`(1) ${n} appendix counts compared, ${bad} labels differ`);
const by = new Map(); for (const r of rows) { let a = by.get(r.pid); if (!a) by.set(r.pid, a = []); a.push(r); }
const people = [...by.values()]; const lists = [];
for (const g of people) { g.sort((a, b) => a.t - b.t || (String(a.id) < String(b.id) ? -1 : 1)); const s = g.map(r => r.r).sort((a, b) => a - b); const mid = v => { let lo = 0, eq = 0; for (const x of s) { if (x < v) lo++; else if (x === v) eq++; } return 100 * (lo + eq / 2) / s.length; }; const h = []; for (let i = 0; i < g.length - 1; i++) { const k = s.indexOf(g[i].r); const o = s.slice(0, k).concat(s.slice(k + 1)); if (g[i].r >= quant(o, .9)) h.push(mid(g[i + 1].r)); } lists.push(h); }
const all = lists.flat(); const R = makeRng(909); const d = []; for (let b = 0; b < 1000; b++) { const v = []; for (let i = 0; i < lists.length; i++) { const h = lists[Math.floor(R() * lists.length)]; for (const x of h) v.push(x); } d.push(pct(v, .5)); }
console.log(`(2) posts after an own-top-10% result: ${all.length} by ${lists.filter(h => h.length).length} authors; median next percentile ${pct(all, .5).toFixed(2)} [${pct(d, .025).toFixed(1)}, ${pct(d, .975).toFixed(1)}] (paper 56.7 [55.0, 58.0])`);
