// Small follow-ups: (1) what tie-breaking can do to the RQ1 tail shares, (2) the unlabeled post, (3) overlap behind the event comparison, (4) exact ledger values.
import fs from 'node:fs'; import path from 'node:path';
import { load, quant, olsfe, featList } from './replib.mjs';
const { rows } = load(); const N = rows.length;
const by = new Map(); for (const r of rows) { let a = by.get(r.pid); if (!a) by.set(r.pid, a = []); a.push(r); }
const people = [...by.values()]; const G = people.length;
for (const g of people) { const s = g.map(r => r.r).sort((a, b) => a - b); g.med = quant(s, .5); for (const r of g) { const k = s.indexOf(r.r); const o = s.slice(0, k).concat(s.slice(k + 1)); r.below = +(r.r < quant(o, .5)); r.q75 = +(r.r < quant(o, .75)); r.g = g; } }
const eliteN = Math.round(.1 * G), meds = people.map(g => g.med).sort((a, b) => b - a), mc = meds[eliteN - 1];
const tiedAuthors = people.filter(g => g.med === mc); const sure = new Set(people.filter(g => g.med > mc));
const n = Math.round(.1 * N), cut = rows.map(r => r.r).sort((a, b) => b - a)[n - 1];
const gt = rows.filter(r => r.r > cut), eq = rows.filter(r => r.r === cut), need = n - gt.length;
const range = f => { const base = gt.reduce((s, r) => s + f(r), 0); const v = eq.map(f).sort((a, b) => a - b); const lo = v.slice(0, need).reduce((s, x) => s + x, 0), hi = v.slice(-need).reduce((s, x) => s + x, 0); return [100 * (base + lo) / n, 100 * (base + hi) / n]; };
console.log('(1) top 10%: cutoff', cut, 'reactions;', gt.length, 'above,', eq.length, 'tied for', need, 'places');
console.log('    below own other-post median: attainable range', range(r => r.below).map(x => x.toFixed(3)).join(' to '));
console.log('    below own other-post 75th pct: attainable range', range(r => r.q75).map(x => x.toFixed(3)).join(' to '));
for (const pick of tiedAuthors) { const el = new Set([...sure, pick]); console.log(`    by top-${eliteN} authors (tie at median ${mc} given to the author with ${pick.length} posts): attainable range`, range(r => +el.has(r.g)).map(x => x.toFixed(3)).join(' to ')); }
const blank = rows.filter(r => !r.cat); console.log('(2) rows without a topic label:', blank.length, blank.map(r => r.fmt).join(','));
const ev = rows.filter(r => r.cat === 'event'); const tx = ev.filter(r => r.fmt === 'text only'), i3 = ev.filter(r => r.fmt === '3+ images'), i12 = ev.filter(r => r.fmt === '1-2 images');
const P = a => new Set(a.map(r => r.pid)); const both = (a, b) => [...P(a)].filter(p => P(b).has(p)).length;
console.log(`(3) event label: ${ev.length} posts by ${P(ev).size} people; text only ${tx.length} posts by ${P(tx).size} people; 3+ images ${i3.length} posts; 1-2 images ${i12.length} posts; authors with both 3+ images and text ${both(i3, tx)}; with both 1-2 images and text ${both(i12, tx)}`);
const cu = rows.filter(r => r.cat === 'company_update'); const m = olsfe(cu, featList({ topic: false })); console.log(`    company update: ${cu.length} posts by ${P(cu).size} people; 3+ images ${m.coef['fmt:3+ images'].mult.toFixed(3)} [${m.coef['fmt:3+ images'].lo.toFixed(3)}, ${m.coef['fmt:3+ images'].hi.toFixed(3)}]; 1-2 images ${m.coef['fmt:1-2 images'].mult.toFixed(3)} [${m.coef['fmt:1-2 images'].lo.toFixed(3)}, ${m.coef['fmt:1-2 images'].hi.toFixed(3)}]`);
const t = rows.filter(r => r.fmt === 'text only'); const mt = olsfe(t, featList({ format: false }));
console.log('(4) text-only posts, every label vs industry insight (same model as the section\'s three):'); for (const [k, c] of Object.entries(mt.coef)) if (k.startsWith('topic:')) console.log('    ' + k.padEnd(26), c.mult.toFixed(3), '[' + c.lo.toFixed(3) + ', ' + c.hi.toFixed(3) + ']', 'posts', t.filter(r => 'topic:' + r.cat === k).length, 'people', new Set(t.filter(r => 'topic:' + r.cat === k).map(r => r.pid)).size);
const led = q => JSON.parse(fs.readFileSync(path.join(new URL('../..', import.meta.url).pathname, q, 'numbers.json'), 'utf8'));
const show = (q, ids) => { for (const e of led(q)) if (ids.some(x => e.id === x)) console.log('    ledger', q, e.id, e.value, e.lo, e.hi, e.source); };
console.log('(5) exact ledger values'); show('rq1', ['tail10_below', 'tail10_q75', 'tail10_hit', 'tail10_elite', 'main_random_what', 'main_random_who', 'main_random_left', 'lag_actual', 'lag_perm']);
show('rq3', ['rq3.c4_2.basePosts', 'rq3.c4_2.formatPosts', 'rq3.c4_2.overlap', 'rq3.c4_1.overlap', 'rq3.c4_1.formatPosts', 'rq3.c5_2', 'rq3.c5_1', 'rq3.d0.win', 'rq3.d0.wins', 'rq3.d0.ties']);
