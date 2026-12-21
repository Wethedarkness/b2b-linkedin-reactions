// Compare topic shares and plotted values with the tables and figure in the paper.
import fs from 'node:fs'; import path from 'node:path';
import { load, featList, olsfe, OCC } from './replib.mjs';
const { rows } = load();
const paper = fs.readFileSync(new URL('../../../paper/main.tex', import.meta.url), 'utf8');
const section = label => paper.split('\\label{'+label+ '}')[1].split('\\section{')[0];
const tex = section('app:rq3').split('\\end{table}')[0] + '\n' + section('sec:rq3').split('\\begin{figure}')[1];
const FM = ['text only', '1-2 images', '3+ images', 'video', 'PDF document', 'link card'];
const share = (a, f) => { const n = a.length, p = a.filter(f).length / n; const s = new Map(); for (const r of a) s.set(r.pid, (s.get(r.pid) || 0) + (f(r) ? 1 : 0) - p); const G = s.size; let q = 0; for (const v of s.values()) q += v * v; const se = Math.sqrt(q * G / (G - 1)) / n; return [100 * p, Math.max(0, 100 * (p - 1.96 * se)), Math.min(100, 100 * (p + 1.96 * se))]; };
const rowDefs = { 'Occasion': r => r.occ, 'Tags person': r => r.nm > 0, 'Tags company': r => r.nc > 0, 'Industry insight': r => r.cat === 'industry_insight', 'Personal story': r => r.cat === 'personal_story', 'Celebratory': r => r.cat === 'celebratory', 'Hiring': r => r.cat === 'hiring', 'Event': r => r.cat === 'event', 'Company update': r => r.cat === 'company_update', 'Product update': r => r.cat === 'product_update', 'Customer highlight': r => r.cat === 'customer_highlight', 'Meme': r => r.cat === 'meme' };
let cells = 0, bad = 0, rowsSeen = 0;
for (const ln of tex.split('\n')) {
  const label = ln.split('&')[0].trim().replace(/^\\shortstack\[l\]\{([^\\]+).*/, '$1'); if (!rowDefs[label] || !ln.includes('shortstack')) continue; rowsSeen++;
  const cs = [...ln.matchAll(/\\shortstack\{([\d.]+)\\\\\{\\scriptsize \[([\d.]+), ([\d.]+)\]\}\}/g)].map(m => [m[1], m[2], m[3]]);
  if (cs.length !== 6) { console.log('could not parse row', label, cs.length); bad++; continue; }
  cs.forEach((c, j) => { const mine = share(rows.filter(r => r.fmt === FM[j]), rowDefs[label]); c.forEach((s, k) => { cells++; const d = (s.split('.')[1] || '').length; if (Math.abs(mine[k] - parseFloat(s)) > 0.5 * 10 ** -d + 1e-9) { bad++; console.log(`MISMATCH ${label} / ${FM[j]} / ${['value', 'lo', 'hi'][k]}: paper ${s}, mine ${mine[k].toFixed(3)}`); } }); });
}
console.log(`mix table: ${rowsSeen} rows, ${cells} numbers compared with my own shares and clustered intervals, ${bad} mismatches`);
const head = [...tex.matchAll(/\\scriptsize ([\d,]+)\}\}/g)].map(m => +m[1].replace(/,/g, '')); console.log('column post counts in the heading', JSON.stringify(head), 'mine', JSON.stringify(FM.map(f => rows.filter(r => r.fmt === f).length)));
// figure
const pm = [r => r.pid, r => r.mo];
const steps = [[featList({ topic: false, length: false, flags: false, tags: false }), pm], [featList({ length: false, flags: false, tags: false }), pm], [featList({ flags: false, tags: false }), pm], [featList(), pm], [featList({ topic: false }), [r => r.pid + '|' + r.cat, r => r.mo]], [featList({ topic: false }), [r => r.pid + '|' + r.cat, r => r.pid + '|' + r.mo]]];
const fits = steps.map(([F, fe]) => olsfe(rows, F, { fe }).coef);
let fb = 0, fn = 0;
const series = [...tex.matchAll(/\\addplot\[(zpurple|zblue)[^\]]*\] coordinates \{([^}]*)\}/g)];
for (const m of series) { const k = m[1] === 'zpurple' ? 'fmt:3+ images' : 'fmt:1-2 images'; for (const c of m[2].matchAll(/\((\d),([\d.]+)\)/g)) { fn++; const mine = fits[+c[1] - 1][k].mult; if (Math.abs(mine - +c[2]) > 2e-6) { fb++; console.log('FIGURE point mismatch', k, 'step', c[1], 'paper', c[2], 'mine', mine.toFixed(6)); } } }
for (const m of tex.matchAll(/\\draw\[(zpurple|zblue),semithick\] \(axis cs:(\d),([\d.]+)\) -- \(axis cs:\d,([\d.]+)\)/g)) { const k = m[1] === 'zpurple' ? 'fmt:3+ images' : 'fmt:1-2 images'; const c = fits[+m[2] - 1][k]; for (const [p, mine] of [[+m[3], c.lo], [+m[4], c.hi]]) { fn++; if (Math.abs(mine - p) > 2e-6) { fb++; console.log('FIGURE interval mismatch', k, 'step', m[2], 'paper', p, 'mine', mine.toFixed(6)); } } }
console.log(`figure: ${fn} plotted numbers (points and interval ends) compared with my ladder at 6 decimals, ${fb} mismatches`);
for (let s = 0; s < 6; s++) console.log('  step', s + 1, '3+ images', fits[s]['fmt:3+ images'].mult.toFixed(6), fits[s]['fmt:3+ images'].lo.toFixed(6), fits[s]['fmt:3+ images'].hi.toFixed(6), '| 1-2 images', fits[s]['fmt:1-2 images'].mult.toFixed(6), fits[s]['fmt:1-2 images'].lo.toFixed(6), fits[s]['fmt:1-2 images'].hi.toFixed(6));
// subsets
const fx = c => `${c.mult.toFixed(4)} [${c.lo.toFixed(4)}, ${c.hi.toFixed(4)}]`;
const half = r => parseInt(r.cid.slice(0, 8), 16) % 2;
console.log('subset refits of the text-flags model (appendix):');
for (const [name, f] of [['company half A', r => half(r) === 0], ['company half B', r => half(r) === 1], ['2025', r => r.yr === 2025], ['2026', r => r.yr === 2026], ['tagged', r => r.nm > 0 || r.nc > 0], ['untagged', r => !(r.nm > 0 || r.nc > 0)]]) { const a = rows.filter(f); const m = olsfe(a, featList()); console.log('  ' + name.padEnd(15), 'posts', a.length, 'people', m.people, '3+ images', fx(m.coef['fmt:3+ images']), '| 1-2 images', fx(m.coef['fmt:1-2 images'])); }
// exact digits for rounding-edge values used in the section
const non = rows.filter(r => r.cat && !OCC.has(r.cat)); const mN = olsfe(non, featList()); console.log('non-occasion exact', fx(mN.coef['fmt:3+ images']), fx(mN.coef['fmt:1-2 images']));
const ev = rows.filter(r => r.cat === 'event'); const mE = olsfe(ev, featList({ topic: false })); console.log('event exact', fx(mE.coef['fmt:3+ images']), fx(mE.coef['fmt:1-2 images']));
const tx = rows.filter(r => r.fmt === 'text only'); const mT = olsfe(tx, featList({ format: false })); console.log('text-only exact', ['personal_story', 'celebratory', 'hiring'].map(t => fx(mT.coef['topic:' + t])).join(' | '));
