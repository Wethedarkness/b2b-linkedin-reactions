// RQ1 replication. Own loader, own estimator, own seeds. No imports from lib.mjs, rq1/ or rq3/.
import { load, featList, fitPredict, makeRng, quant, pct } from './replib.mjs';
const { rows } = load();
const N = rows.length;
const byP = new Map(); for (const r of rows) { let a = byP.get(r.pid); if (!a) byP.set(r.pid, a = []); a.push(r); }
const people = [...byP.values()]; for (const g of people) g.sort((a, b) => a.t - b.t || (String(a.id) < String(b.id) ? -1 : 1));
const G = people.length; people.forEach((g, i) => { for (const r of g) r.gi = i; });
const F = featList({ time: true });
console.log('posts', N, 'people', G, 'features', F.length);
const boot = (B, seed, stat) => { const R = makeRng(seed); const out = []; for (let b = 0; b < B; b++) { const w = new Int32Array(G); for (let i = 0; i < G; i++) w[Math.floor(R() * G)]++; out.push(stat(w)); } return out; };
const ci = (draws, k) => { const a = draws.map(d => d[k]); return [pct(a, .025), pct(a, .975)]; };

// ---------- (a) held-out prediction
function runSplit(label, assign) {
  for (const g of people) assign(g);
  const tr = rows.filter(r => !r.test), te = rows.filter(r => r.test);
  const trMonths = new Set(tr.map(r => r.mo));
  const fits = { month: fitPredict(tr, [], {}), author: fitPredict(tr, [], { person: true }), feat: fitPredict(tr, F, {}), full: fitPredict(tr, F, { person: true }), alone: fitPredict(tr, F, { month: false }) };
  const keys = Object.keys(fits);
  const per = people.map(() => new Float64Array(3 + keys.length));
  for (const r of te) { const a = per[r.gi]; a[0]++; a[1] += r.y; a[2] += r.y * r.y; keys.forEach((k, j) => { const e = r.y - fits[k].pred(r); a[3 + j] += e * e; }); }
  const stat = w => { const s = new Float64Array(3 + keys.length); for (let i = 0; i < G; i++) if (w[i]) for (let j = 0; j < s.length; j++) s[j] += w[i] * per[i][j]; const V = s[2] - s[1] * s[1] / s[0]; const [M, P, T, Fu, O] = [s[3], s[4], s[5], s[6], s[7]]; return { r2_month: 1 - M / V, r2_author: 1 - P / V, r2_feat: 1 - T / V, r2_full: 1 - Fu / V, r2_alone: 1 - O / V, share_author: 100 * (1 - P / M), share_feat: 100 * (P - Fu) / M, share_left: 100 * Fu / M }; };
  const one = new Int32Array(G).fill(1); const p = stat(one); const d = boot(1000, 9001, stat);
  console.log(`\n(a) ${label}: train ${tr.length}, test ${te.length}, test posts in months unseen in training ${te.filter(r => !trMonths.has(r.mo)).length}`);
  for (const k of Object.keys(p)) { const [lo, hi] = ci(d, k); console.log('  ' + k.padEnd(14), p[k].toFixed(4), '[' + lo.toFixed(4) + ', ' + hi.toFixed(4) + ']'); }
  return p;
}
const nTest = g => Math.round(g.length / 5);
const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]; const res = [];
for (const s of seeds) {
  const R = makeRng(7000 + s);
  const p = runSplit('random fifth, my seed ' + s, g => { const idx = g.map((_, i) => i); for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; } const k = nTest(g); g.forEach(r => r.test = false); for (let i = 0; i < k; i++) g[idx[i]].test = true; });
  res.push(p);
}
console.log('\n(a) range over my 10 random splits:');
for (const k of Object.keys(res[0])) { const a = res.map(x => x[k]); console.log('  ' + k.padEnd(14), 'min', Math.min(...a).toFixed(4), 'max', Math.max(...a).toFixed(4), 'mean', (a.reduce((x, y) => x + y) / a.length).toFixed(4)); }
runSplit('LAST fifth (deterministic, should match the paper exactly)', g => { const k = nTest(g); g.forEach((r, i) => r.test = i >= g.length - k); });

// ---------- (b) top 10% of posts vs the author's other posts
for (const g of people) {
  const s = g.map(r => r.r).sort((a, b) => a - b);
  g.med = quant(s, .5);
  for (const r of g) { const k = s.indexOf(r.r); const o = s.slice(0, k).concat(s.slice(k + 1)); r.below = r.r < quant(o, .5) ? 1 : 0; r.q75 = r.r < quant(o, .75) ? 1 : 0; r.hit90 = r.r >= quant(o, .9) ? 1 : 0; }
}
const eliteN = Math.round(.1 * G); const meds = people.map(g => g.med).sort((a, b) => b - a); const medCut = meds[eliteN - 1];
const nAbove = people.filter(g => g.med > medCut).length, nTie = people.filter(g => g.med === medCut).length;
const pElite = g => g.med > medCut ? 1 : g.med === medCut ? (eliteN - nAbove) / nTie : 0;
console.log(`\n(b) elite authors: top ${eliteN} of ${G} by median reactions; median cutoff ${medCut}; ${nAbove} above, ${nTie} tied at the cutoff`);
for (const share of [.10, .01]) {
  const n = Math.round(N * share); const sorted = rows.map(r => r.r).sort((a, b) => b - a); const cut = sorted[n - 1];
  const gt = rows.filter(r => r.r > cut), eq = rows.filter(r => r.r === cut); const need = n - gt.length; const wEq = need / eq.length;
  const exp = f => (gt.reduce((s, r) => s + f(r), 0) + wEq * eq.reduce((s, r) => s + f(r), 0)) / n;
  const alt = (set, f) => set.reduce((s, r) => s + f(r), 0) / set.length;
  console.log(`  top ${share * 100}%: n ${n}, reactions cutoff ${cut}, ${gt.length} above, ${eq.length} tied at cutoff (need ${need})`);
  const defs = { below_median: r => r.below, below_p75: r => r.q75, at_or_above_p90: r => r.hit90, by_elite_authors: r => pElite(people[r.gi]) };
  // author-resampling interval, membership held fixed (the paper re-selects the top tenth in each draw)
  const per = people.map(() => new Float64Array(5)); for (const r of gt) { const a = per[r.gi]; a[0]++; Object.values(defs).forEach((f, j) => a[1 + j] += f(r)); } for (const r of eq) { const a = per[r.gi]; a[0] += wEq; Object.values(defs).forEach((f, j) => a[1 + j] += wEq * f(r)); }
  const d = boot(1000, 9002, w => { const s = new Float64Array(5); for (let i = 0; i < G; i++) if (w[i]) for (let j = 0; j < 5; j++) s[j] += w[i] * per[i][j]; return Object.fromEntries(Object.keys(defs).map((k, j) => [k, 100 * s[1 + j] / s[0]])); });
  for (const [k, f] of Object.entries(defs)) { const [lo, hi] = ci(d, k); console.log('    ' + k.padEnd(18), 'expected under random tie-break', (100 * exp(f)).toFixed(2) + '%', '[' + lo.toFixed(1) + ', ' + hi.toFixed(1) + '] (fixed-membership author bootstrap)', '| all r>=cut:', (100 * alt([...gt, ...eq], f)).toFixed(2) + '%', '| r>cut only:', (100 * alt(gt, f)).toFixed(2) + '%'); }
}

// ---------- (c) does an unusually good result carry over
const full = fitPredict(rows, F, { person: true });
rows.forEach((r, i) => r.res = full.resid[i]);
const perS = people.map(g => { const a = new Float64Array(5); for (let i = 1; i < g.length; i++) { const x = g[i - 1].res, y = g[i].res; a[0]++; a[1] += x; a[2] += y; a[3] += x * x; a[4] += x * y; } return a; });
const slopeOf = s => (s[4] - s[1] * s[2] / s[0]) / (s[3] - s[1] * s[1] / s[0]);
const agg = (arr, w) => { const s = new Float64Array(5); for (let i = 0; i < G; i++) if (w[i]) for (let j = 0; j < 5; j++) s[j] += w[i] * arr[i][j]; return s; };
const ones = new Int32Array(G).fill(1); const sAll = agg(perS, ones);
const J = 200; const R2 = makeRng(4242); const perShuf = [];
for (let j = 0; j < J; j++) perShuf.push(people.map(g => { const v = g.map(r => r.res); for (let i = v.length - 1; i > 0; i--) { const k = Math.floor(R2() * (i + 1)); [v[i], v[k]] = [v[k], v[i]]; } const a = new Float64Array(5); for (let i = 1; i < v.length; i++) { a[0]++; a[1] += v[i - 1]; a[2] += v[i]; a[3] += v[i - 1] * v[i - 1]; a[4] += v[i - 1] * v[i]; } return a; }));
const st = w => ({ slope: slopeOf(agg(perS, w)), placebo: perShuf.reduce((s, a) => s + slopeOf(agg(a, w)), 0) / J });
const p0 = st(ones); const d0 = boot(300, 9003, st);
console.log(`\n(c) consecutive pairs ${sAll[0]}; next-post slope ${p0.slope.toFixed(4)} [${ci(d0, 'slope').map(x => x.toFixed(4)).join(', ')}]; shuffled placebo (mean of ${J} within-author shuffles) ${p0.placebo.toFixed(4)} [${ci(d0, 'placebo').map(x => x.toFixed(4)).join(', ')}]`);
// next result after an own-top-10% result
let nh = 0, gh = 0; const nextPct = [];
for (const g of people) {
  const s = g.map(r => r.r).sort((a, b) => a - b); let any = 0;
  const midrank = v => { let lo = 0, eq = 0; for (const x of s) { if (x < v) lo++; else if (x === v) eq++; } return 100 * (lo + eq / 2) / s.length; };
  for (let i = 0; i < g.length - 1; i++) if (g[i].hit90) { nh++; any = 1; nextPct.push(midrank(g[i + 1].r)); }
  gh += any;
}
console.log(`    posts that follow an own-top-10% result: ${nh} by ${gh} authors; median percentile of the next result ${pct(nextPct, .5).toFixed(1)}`);
