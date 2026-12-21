// RQ1 extra checks. Own loader and estimator. Part X is a labelled sensitivity check using the original split rule.
import { load, featList, fitPredict, makeRng, quant, pct } from './replib.mjs';
const { rows: all } = load();
const F = featList({ time: true });
const group = rs => { const m = new Map(); for (const r of rs) { let a = m.get(r.pid); if (!a) m.set(r.pid, a = []); a.push(r); } const g = [...m.values()]; for (const a of g) a.sort((x, y) => x.t - y.t || (String(x.id) < String(y.id) ? -1 : 1)); return g; };
const nTest = g => Math.round(g.length / 5);
const mySplit = seed => { const R = makeRng(seed); return g => { const idx = g.map((_, i) => i); for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; } const k = nTest(g); g.forEach(r => r.test = false); for (let i = 0; i < k; i++) g[idx[i]].test = true; }; };
const lastSplit = g => { const k = nTest(g); g.forEach((r, i) => r.test = i >= g.length - k); };
// original split rule for the sensitivity check
const theirHash = s => [...String(s)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 171201) >>> 0;
const mulberry = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const theirSplit = g => { const R = mulberry(theirHash(g[0].pid)); const o = g.map((_, i) => i); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } const n = nTest(g); for (let i = 0; i < g.length; i++) g[o[i]].test = i >= g.length - n; };
function main(rs, assign, feats = F) {
  const gs = group(rs); for (const g of gs) assign(g);
  const tr = rs.filter(r => !r.test), te = rs.filter(r => r.test);
  const f = [fitPredict(tr, [], {}), fitPredict(tr, [], { person: true }), fitPredict(tr, feats, {}), fitPredict(tr, feats, { person: true }), fitPredict(tr, feats, { month: false })];
  let n = 0, sy = 0, syy = 0; const e = [0, 0, 0, 0, 0]; for (const r of te) { n++; sy += r.y; syy += r.y * r.y; f.forEach((m, j) => { const d = r.y - m.pred(r); e[j] += d * d; }); }
  const V = syy - sy * sy / n; return { n, G: gs.length, r2_month: 1 - e[0] / V, r2_author: 1 - e[1] / V, r2_feat: 1 - e[2] / V, r2_full: 1 - e[3] / V, r2_alone: 1 - e[4] / V, author: 100 * (1 - e[1] / e[0]), feat: 100 * (e[1] - e[3]) / e[0], left: 100 * e[3] / e[0] };
}
function firm(rs, assign) {
  const gs = group(rs); for (const g of gs) assign(g);
  const tr = rs.filter(r => !r.test), te = rs.filter(r => r.test);
  const M = fitPredict(tr, [], {}), P = fitPredict(tr, [], { person: true }), C = fitPredict(tr, [], { key: r => r.cid });
  let n = 0, sy = 0, syy = 0, m = 0, p = 0, c = 0; for (const r of te) { n++; sy += r.y; syy += r.y * r.y; m += (r.y - M.pred(r)) ** 2; p += (r.y - P.pred(r)) ** 2; c += (r.y - C.pred(r)) ** 2; }
  const V = syy - sy * sy / n;
  const co = new Map(), pr = new Map(); for (const r of tr) { const d = r.y - M.pred(r); for (const [mp, k] of [[co, r.cid], [pr, r.pid + '|' + r.cid]]) { let z = mp.get(k); if (!z) mp.set(k, z = [0, 0]); z[0]++; z[1] += d; } }
  let pn = 0, pm = 0, pp = 0, pc = 0; const who = new Set();
  for (const r of te) { const [N1, v] = co.get(r.cid) ?? [0, 0], [a, b] = pr.get(r.pid + '|' + r.cid) ?? [0, 0]; if (!(N1 > a)) continue; const peer = (v - b) / (N1 - a); pn++; who.add(r.pid); pm += (r.y - M.pred(r)) ** 2; pp += (r.y - P.pred(r)) ** 2; pc += (r.y - M.pred(r) - peer) ** 2; }
  return { r2_company: 1 - c / V, company: 100 * (1 - c / m), then_author: 100 * (c - p) / m, peer_n: pn, peer_people: who.size, peer_only: 100 * (1 - pc / pm), author_same_posts: 100 * (1 - pp / pm) };
}
const show = (label, o) => console.log(label.padEnd(46), Object.entries(o).map(([k, v]) => k + ' ' + (Number.isInteger(v) ? v : v.toFixed(k.startsWith('r2') ? 4 : 2))).join(' | '));
console.log('--- A. main sample, 100 of my own random splits (point estimates)');
const many = []; for (let s = 1; s <= 100; s++) many.push(main(all, mySplit(31000 + s)));
for (const k of ['r2_month', 'r2_author', 'r2_feat', 'r2_full', 'r2_alone', 'author', 'feat', 'left']) { const a = many.map(x => x[k]); const mean = a.reduce((x, y) => x + y) / a.length, sd = Math.sqrt(a.reduce((x, y) => x + (y - mean) ** 2, 0) / (a.length - 1)); console.log('  ' + k.padEnd(10), 'mean', mean.toFixed(4), 'sd', sd.toFixed(4), 'min', Math.min(...a).toFixed(4), 'p2.5', pct(a, .025).toFixed(4), 'p97.5', pct(a, .975).toFixed(4), 'max', Math.max(...a).toFixed(4)); }
console.log('--- X. Sensitivity check: original split rule with a separate estimator');
show('  main, their random split', main(all, theirSplit)); show('  company models, their random split', firm(all, theirSplit));
console.log('--- B. company models');
show('  last fifth (deterministic)', firm(all, lastSplit));
const fm = []; for (let s = 1; s <= 20; s++) fm.push(firm(all, mySplit(52000 + s)));
for (const k of Object.keys(fm[0])) { const a = fm.map(x => x[k]); console.log('  my 20 random splits: ' + k.padEnd(18), 'mean', (a.reduce((x, y) => x + y) / a.length).toFixed(3), 'min', Math.min(...a).toFixed(3), 'max', Math.max(...a).toFixed(3)); }
console.log('--- E. sensitivity rows, last fifth (deterministic)');
const cnt = new Map(); for (const r of all) cnt.set(r.pid, (cnt.get(r.pid) || 0) + 1);
show('  30+ posts, last', main(all.filter(r => cnt.get(r.pid) >= 30), lastSplit));
for (const h of [0, 1]) { const sub = all.filter(r => parseInt(r.cid.slice(0, 8), 16) % 2 === h); const c = new Map(); for (const r of sub) c.set(r.pid, (c.get(r.pid) || 0) + 1); show(`  company half ${h ? 'B' : 'A'}, last`, main(sub.filter(r => c.get(r.pid) >= 10), lastSplit)); }
{ // rank outcome: percentile among all posts in the month, ties split equally
  const byM = new Map(); for (const r of all) { let a = byM.get(r.mo); if (!a) byM.set(r.mo, a = []); a.push(r); }
  for (const a of byM.values()) { const s = [...a].sort((x, y) => x.r - y.r); for (let i = 0, j; i < s.length; i = j) { j = i + 1; while (j < s.length && s[j].r === s[i].r) j++; for (let k = i; k < j; k++) s[k].pctl = (i + j) / 2 / s.length; } }
  const keep = all.map(r => r.y); all.forEach(r => r.y = r.pctl); show('  rank outcome, last', main(all, lastSplit)); all.forEach((r, i) => r.y = keep[i]);
}
