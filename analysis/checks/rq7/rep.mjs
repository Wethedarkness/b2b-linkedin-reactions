// checks/rq7/rep.mjs  -- Independent replication of the RQ7 (team) section.
// Reads data/bench-own.jsonl directly. Does NOT import lib.mjs or anything in rq7/.
import fs from 'fs';
const DATA = (process.env.B2B_DATA_DIR || new URL('../../../data', import.meta.url).pathname) + '/bench-own.jsonl';
const P = (...a) => console.log(a.join(' '));
const f2 = x => x.toFixed(2), f3 = x => x.toFixed(3);
const all = fs.readFileSync(DATA, 'utf8').trim().split('\n').map(l => JSON.parse(l));
for (const r of all) {
  r.fmt = r.rep ? 'quote' : (r.vid || r.mt === 'video') ? 'video' : (r.doc || r.mt === 'document') ? 'pdf' : (r.ni >= 3 || r.mt === 'carousel') ? 'img3' : (r.ni >= 1 || r.mt === 'image') ? 'img12' : r.art ? 'link' : 'text';
  r.lb = r.len < 300 ? 0 : r.len < 800 ? 1 : r.len < 1500 ? 2 : 3;
  r.hb = r.hr < 6 ? 0 : r.hr < 9 ? 1 : r.hr < 12 ? 2 : r.hr < 15 ? 3 : r.hr < 18 ? 4 : 5;
  const d = new Date(r.t * 1000); r.mo = d.getUTCFullYear() * 12 + d.getUTCMonth();
  r.linkText = r.url && r.fmt !== 'link';
  r.wk = Math.floor((r.t + 3 * 86400) / 604800); // Monday-start week, UTC (my choice)
  r.y = Math.log1p(r.r);
}
// ---------- separate estimator: within-transformed OLS, cluster-robust sandwich
const erfc = x => { const z = Math.abs(x), t = 1 / (1 + 0.3275911 * z); const v = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-z * z); return x >= 0 ? v : 2 - v; };
function reg(rows, feats, yf, feKeys, clKey) {
  const N = rows.length;
  const index = f => { const m = new Map(); const a = new Int32Array(N); for (let i = 0; i < N; i++) { const k = f(rows[i]); let v = m.get(k); if (v === undefined) { v = m.size; m.set(k, v); } a[i] = v; } return { a, n: m.size }; };
  const FE = feKeys.map(index), CL = index(clKey);
  const cF = FE.map(({ a, n }) => { const c = new Float64Array(n); for (let i = 0; i < N; i++) c[a[i]]++; return c; });
  const sweep = v => { for (let it = 0; it < 4000; it++) { let mx = 0; for (let f = 0; f < FE.length; f++) { const { a, n } = FE[f]; const s = new Float64Array(n); for (let i = 0; i < N; i++) s[a[i]] += v[i]; for (let g = 0; g < n; g++) { s[g] /= cF[f][g]; const ab = Math.abs(s[g]); if (ab > mx) mx = ab; } for (let i = 0; i < N; i++) v[i] -= s[a[i]]; } if (FE.length < 2 || mx < 1e-9) break; } return v; };
  let cols = feats.map(([n, f]) => [n, sweep(Float64Array.from(rows, r => +f(r) || 0))]).filter(([n, c]) => { let ss = 0; for (const v of c) ss += v * v; return ss > 1e-7; });
  const names = cols.map(c => c[0]), X = cols.map(c => c[1]), K = X.length;
  const y = sweep(Float64Array.from(rows, yf));
  const A = X.map(a => X.map(b => { let s = 0; for (let i = 0; i < N; i++) s += a[i] * b[i]; return s; }));
  const M = A.map((r, i) => [...r, ...r.map((_, j) => i === j ? 1 : 0)]);
  for (let i = 0; i < K; i++) { let p = i; for (let k = i + 1; k < K; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k; [M[i], M[p]] = [M[p], M[i]]; const v = M[i][i]; if (Math.abs(v) < 1e-10) throw new Error('singular at ' + names[i]); for (let j = 0; j < 2 * K; j++) M[i][j] /= v; for (let k = 0; k < K; k++) if (k !== i) { const f = M[k][i]; if (f) for (let j = 0; j < 2 * K; j++) M[k][j] -= f * M[i][j]; } }
  const Bi = M.map(r => r.slice(K));
  const Xty = X.map(a => { let s = 0; for (let i = 0; i < N; i++) s += a[i] * y[i]; return s; });
  const b = Bi.map(r => r.reduce((s, v, j) => s + v * Xty[j], 0));
  const u = new Float64Array(N); for (let i = 0; i < N; i++) { let f = 0; for (let j = 0; j < K; j++) f += X[j][i] * b[j]; u[i] = y[i] - f; }
  const G = CL.n; const S = Array.from({ length: G }, () => new Float64Array(K));
  for (let i = 0; i < N; i++) { const g = S[CL.a[i]]; for (let j = 0; j < K; j++) g[j] += X[j][i] * u[i]; }
  const meat = Array.from({ length: K }, () => new Float64Array(K)); for (const s of S) for (let a = 0; a < K; a++) { const sa = s[a]; if (sa) for (let c = 0; c < K; c++) meat[a][c] += sa * s[c]; }
  const adj = G / (G - 1) * (N - 1) / (N - K); const coef = {};
  names.forEach((n, j) => { let t = 0; for (let a = 0; a < K; a++) { let w = 0; for (let d = 0; d < K; d++) w += meat[a][d] * Bi[d][j]; t += Bi[j][a] * w; } const se = Math.sqrt(t * adj); const z = b[j] / se; coef[n] = { b: b[j], se, z, p: erfc(Math.abs(z) / Math.SQRT2), mult: Math.exp(b[j]), lo: Math.exp(b[j] - 1.96 * se), hi: Math.exp(b[j] + 1.96 * se) }; });
  return { N, G, K, coef, nFE: FE.map(x => x.n) };
}
const show = c => c ? `${f3(c.mult)} [${f3(c.lo)}, ${f3(c.hi)}] p=${c.p.toExponential(2)}` : 'n/a';
const TOPICS = ['personal_story', 'celebratory', 'hiring', 'event', 'company_update', 'product_update', 'customer_highlight', 'meme'];
function T(time = true) { const F = [];
  for (const v of ['img12', 'img3', 'video', 'pdf', 'link']) F.push(['fmt:' + v, r => r.fmt === v]);
  for (const v of TOPICS) F.push(['topic:' + v, r => r.cat === v]);
  for (const v of [1, 2, 3]) F.push(['len:' + v, r => r.lb === v]);
  F.push(['q', r => r.q], ['hash', r => r.hash], ['linkText', r => r.linkText], ['tagP', r => r.nm > 0], ['tagC', r => r.nc > 0]);
  if (time) { for (const v of ['Mon', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) F.push(['wd:' + v, r => r.wd === v]); for (const v of [0, 1, 3, 4, 5]) F.push(['hb:' + v, r => r.hb === v]); }
  return F; }
const uniq = (a, f) => new Set(a.map(f)).size;
// ---------- sample
let S = all.filter(r => !r.rep && r.age >= 14); { const c = new Map(); for (const r of S) c.set(r.pid, (c.get(r.pid) || 0) + 1); S = S.filter(r => c.get(r.pid) >= 10); }
P('== SAMPLE'); P('all own posts', all.length, 'people', uniq(all, r => r.pid), 'companies', uniq(all, r => r.cid));
const orig = all.filter(r => !r.rep);
P('originals (rep=false)', orig.length, 'people', uniq(orig, r => r.pid), 'companies', uniq(orig, r => r.cid));
P('locked sample', S.length, 'people', uniq(S, r => r.pid), 'companies', uniq(S, r => r.cid));
{ const pc = new Map(); let multi = 0; for (const r of all) { const c = pc.get(r.pid); if (c === undefined) pc.set(r.pid, r.cid); else if (c !== r.cid) multi++; } P('rows whose pid maps to >1 cid:', multi); }
{ const ids = new Set(); let dup = 0; for (const r of all) { if (ids.has(r.id)) dup++; ids.add(r.id); } P('duplicate ids in file:', dup); }
// sanity: standard model (topic+tags, no time), cluster by person, against reference values
{ const m = reg(S, T(false), r => r.y, [r => r.pid, r => r.mo], r => r.pid); P('== SANITY standard model (reference: img12 1.22 [1.19,1.25]; img3 1.74 [1.68,1.80]; link 0.69 [0.67,0.71]; q 0.87 [0.84,0.90]; linkText 0.81 [0.78,0.83])');
  for (const k of ['fmt:img12', 'fmt:img3', 'fmt:video', 'fmt:pdf', 'fmt:link', 'q', 'hash', 'linkText', 'tagP', 'tagC']) P(' ', k, show(m.coef[k])); }
// ---------- neighbour index
const grp = (a, f) => { const m = new Map(); for (const r of a) { const k = f(r); let g = m.get(k); if (!g) { g = []; m.set(k, g); } g.push(r); } return m; };
const byP = grp(orig, r => r.pid), byC = grp(orig, r => r.cid); for (const g of byP.values()) g.sort((a, b) => a.t - b.t); for (const g of byC.values()) g.sort((a, b) => a.t - b.t);
const allByP = grp(all, r => r.pid); for (const g of allByP.values()) g.sort((a, b) => a.t - b.t);
const SbyP = grp(S, r => r.pid); for (const g of SbyP.values()) g.sort((a, b) => a.t - b.t);
const lb = (g, t) => { let lo = 0, hi = g.length; while (lo < hi) { const m = (lo + hi) >> 1; if (g[m].t < t) lo = m + 1; else hi = m; } return lo; };
const D = 86400;
for (const r of S) {
  const g = byP.get(r.pid); let n24 = 0, d = Infinity;
  for (let i = lb(g, r.t - 7 * D); i < g.length && g[i].t <= r.t + 7 * D; i++) { if (g[i].id === r.id) continue; const dt = Math.abs(g[i].t - r.t); if (dt <= D) n24++; if (dt < d) d = dt; }
  r.nOwn24 = n24; r.dOwn = d;
  const c = byC.get(r.cid); let t24 = 0, dT = Infinity; const ppl = new Set();
  for (let i = lb(c, r.t - 7 * D); i < c.length && c[i].t <= r.t + 7 * D; i++) { if (c[i].pid === r.pid) continue; const dt = Math.abs(c[i].t - r.t); if (dt <= D) { t24++; ppl.add(c[i].pid); } if (dt < dT) dT = dt; }
  r.nTm24 = t24; r.nTmPpl24 = ppl.size; r.dTm = dT;
}
// first/last definitions
const first = new Map(), last = new Map(); const mark = (name, m) => { const fs_ = new Set(); for (const g of m.values()) { fs_.add(g[0].id); fs_.add(g[g.length - 1].id); } return fs_; };
const dropA = mark('A', SbyP), dropB = mark('B', byP), dropC = mark('C', allByP);
P('== FOCAL SET candidates (paper: 88,868 posts, 2,303 people, 586 companies)');
for (const [n, d] of [['A first/last within locked sample', dropA], ['B first/last among the person\'s originals (neighbour set)', dropB], ['C first/last among all own posts incl. reposts', dropC]]) { const F = S.filter(r => !d.has(r.id)); P(' ', n, '->', F.length, 'people', uniq(F, r => r.pid), 'companies', uniq(F, r => r.cid)); }
const which = process.argv[2] || 'B'; const drop = which === 'A' ? dropA : which === 'C' ? dropC : dropB;
const F = S.filter(r => !drop.has(r.id)); P('USING', which, 'N', F.length);
const sh = (a, f) => (100 * a.filter(f).length / a.length).toFixed(1) + '%';
P('share own24', sh(F, r => r.nOwn24 >= 1), ' share tm24', sh(F, r => r.nTm24 >= 1), ' own 2+', sh(F, r => r.nOwn24 >= 2), ' tm 4+ posts', sh(F, r => r.nTm24 >= 4), ' tm 4+ people', sh(F, r => r.nTmPpl24 >= 4));
const FEpm = [r => r.pid, r => r.mo], cl = r => r.cid;
// (a)(b)
P('== (a)(b) flags, person+month FE, traits+weekday+hour band, cluster company');
{ const m = reg(F, [['own24', r => r.nOwn24 >= 1], ['tm24', r => r.nTm24 >= 1], ...T()], r => r.y, FEpm, cl); P(' joint  own24', show(m.coef.own24), '| tm24', show(m.coef.tm24), '| N', m.N, 'G', m.G);
  const m1 = reg(F, [['own24', r => r.nOwn24 >= 1], ...T()], r => r.y, FEpm, cl); const m2 = reg(F, [['tm24', r => r.nTm24 >= 1], ...T()], r => r.y, FEpm, cl); P(' separate own24', show(m1.coef.own24), '| tm24', show(m2.coef.tm24));
  const m3 = reg(F, [['own24', r => r.nOwn24 >= 1], ['own2', r => r.nOwn24 >= 2], ['tm24', r => r.nTm24 >= 1], ['tm4', r => r.nTmPpl24 >= 4], ...T()], r => r.y, FEpm, cl); P(' nested (1+ and extra for 2+/4+ people): own24', show(m3.coef.own24), '| own2 extra', show(m3.coef.own2), '| tm24', show(m3.coef.tm24), '| tm4 extra', show(m3.coef.tm4));
  const m4 = reg(F, [['own2', r => r.nOwn24 >= 2], ['tm24', r => r.nTm24 >= 1], ...T()], r => r.y, FEpm, cl); P(' own 2+ flag alone (with tm24):', show(m4.coef.own2));
  const m4b = reg(F, [['own1', r => r.nOwn24 === 1], ['own2', r => r.nOwn24 >= 2], ['tm24', r => r.nTm24 >= 1], ...T()], r => r.y, FEpm, cl); P(' own exactly1', show(m4b.coef.own1), '| own 2+ vs none', show(m4b.coef.own2));
  const m5 = reg(F, [['own24', r => r.nOwn24 >= 1], ['tm4', r => r.nTmPpl24 >= 4], ...T()], r => r.y, FEpm, cl); P(' tm 4+ people flag alone (with own24):', show(m5.coef.tm4));
  const m5b = reg(F, [['own24', r => r.nOwn24 >= 1], ['tm4', r => r.nTm24 >= 4], ...T()], r => r.y, FEpm, cl); P(' tm 4+ posts flag alone (with own24):', show(m5b.coef.tm4));
  const m5c = reg(F, [['own24', r => r.nOwn24 >= 1], ['tm13', r => r.nTmPpl24 >= 1 && r.nTmPpl24 < 4], ['tm4', r => r.nTmPpl24 >= 4], ...T()], r => r.y, FEpm, cl); P(' tm 1-3 people', show(m5c.coef.tm13), '| tm 4+ people vs none', show(m5c.coef.tm4));
  // Holm over four flags, each as its own flag in the joint model: own1+, own2+, tm1+, tm4+
  const ps = [['own24', m.coef.own24.p], ['own2+', m4.coef.own2.p], ['tm24', m.coef.tm24.p], ['tm4+', m5.coef.tm4.p]].sort((a, b) => a[1] - b[1]); let run = 0; const adjd = ps.map(([n, p], i) => { run = Math.max(run, Math.min(1, p * (ps.length - i))); return n + ' adj p=' + run.toPrecision(3) + ' (raw ' + p.toPrecision(3) + ')'; }); P(' Holm over 4 flags:', adjd.join(' ; '));
  const m6 = reg(F, [['own24', r => r.nOwn24 >= 1], ['tm24', r => r.nTm24 >= 1], ...T(false)], r => r.y, FEpm, cl); P(' no weekday/hour: own24', show(m6.coef.own24), '| tm24', show(m6.coef.tm24));
  const m7 = reg(F, [['own24', r => r.nOwn24 >= 1], ['tm24', r => r.nTm24 >= 1], ...T(false), ...['Mon', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(v => ['wd:' + v, r => r.wd === v]), ...Array.from({ length: 23 }, (_, h) => ['h' + (h + 1), r => r.hr === h + 1])], r => r.y, FEpm, cl); P(' 24 hour dummies: own24', show(m7.coef.own24), '| tm24', show(m7.coef.tm24));
  const m8 = reg(F, [['own24', r => r.nOwn24 >= 1], ['tm24', r => r.nTm24 >= 1], ...T()], r => r.y, FEpm, r => r.pid); P(' cluster by person instead: own24', show(m8.coef.own24), '| tm24', show(m8.coef.tm24));
  const m9 = reg(S, [['own24', r => r.nOwn24 >= 1], ['tm24', r => r.nTm24 >= 1], ...T()], r => r.y, FEpm, cl); P(' full locked sample (no first/last drop), N', m9.N, ': own24', show(m9.coef.own24), '| tm24', show(m9.coef.tm24)); }
// (c) graded
P('== (c) graded: nearest own original (either side), baseline none within 7d; nearest teammate, baseline none within 4d');
{ const ob = r => r.dOwn < 600 ? 'b' : r.dOwn < 6 * 3600 ? 1 : r.dOwn < D ? 2 : r.dOwn < 2 * D ? 3 : r.dOwn < 4 * D ? 4 : r.dOwn <= 7 * D ? 5 : 0;
  const tb = r => r.dTm < 6 * 3600 ? 1 : r.dTm < D ? 2 : r.dTm < 2 * D ? 3 : r.dTm <= 4 * D ? 4 : 0;
  const names = { b: 'own <10min', 1: 'own 10min-6h', 2: 'own 6-24h', 3: 'own 1-2d', 4: 'own 2-4d', 5: 'own 4-7d' };
  const fo = ['b', 1, 2, 3, 4, 5].map(k => ['o' + k, r => ob(r) === k]); const ft = [1, 2, 3, 4].map(k => ['t' + k, r => tb(r) === k]);
  const m = reg(F, [...fo, ...ft, ...T()], r => r.y, FEpm, cl);
  for (const k of ['b', 1, 2, 3, 4, 5]) P('  ', names[k], show(m.coef['o' + k]), ' n=', F.filter(r => ob(r) === k).length);
  for (const k of [1, 2, 3, 4]) P('   teammate bin', ['', '<6h', '6-24h', '1-2d', '2-4d'][k], show(m.coef['t' + k]), ' n=', F.filter(r => tb(r) === k).length);
  P('   baseline n own none within 7d:', F.filter(r => ob(r) === 0).length, ' teammate none within 4d:', F.filter(r => tb(r) === 0).length);
  const mo = reg(F, [...fo, ...T()], r => r.y, FEpm, cl); P('   own bins only (no teammate bins): 10min-6h', show(mo.coef.o1), '| 4-7d', show(mo.coef.o5));
  const mt = reg(F, [...ft, ...T()], r => r.y, FEpm, cl); P('   teammate bins only:', [1, 2, 3, 4].map(k => f3(mt.coef['t' + k].mult) + ' [' + f3(mt.coef['t' + k].lo) + ', ' + f3(mt.coef['t' + k].hi) + ']').join(' ; ')); }
// (d) company-weeks with exactly two tracked posts
P('== (d) company-weeks (Mon-start UTC) with exactly two tracked originals vs exactly one');
const cw = new Map(); for (const r of orig) { const k = r.cid + '|' + r.wk; let g = cw.get(k); if (!g) { g = { n: 0, p: new Set() }; cw.set(k, g); } g.n++; g.p.add(r.pid); }
for (const base of [['focal set', F], ['locked sample', S]]) { const sub = base[1].filter(r => cw.get(r.cid + '|' + r.wk).n <= 2);
  const same = r => { const g = cw.get(r.cid + '|' + r.wk); return g.n === 2 && g.p.size === 1; }, two = r => { const g = cw.get(r.cid + '|' + r.wk); return g.n === 2 && g.p.size === 2; };
  const m = reg(sub, [['same', same], ['two', two], ...T()], r => r.y, FEpm, cl); P(' ', base[0], 'N', sub.length, '(one-post weeks', sub.filter(r => cw.get(r.cid + '|' + r.wk).n === 1).length, ', same-person', sub.filter(same).length, ', two-people', sub.filter(two).length, ') same', show(m.coef.same), '| two', show(m.coef.two)); }
// (e) person-weeks
P('== (e) person-week totals, ln(1+sum reactions), person + month FE, cluster company');
{ const pwAll = new Map(); for (const r of orig) { const k = r.pid + '|' + r.wk; pwAll.set(k, (pwAll.get(k) || 0) + 1); }
  for (const variant of ['sample posts only (count = sample posts in week)', 'weeks where every original that week is in the sample', 'focal set posts only']) {
    const src = variant.startsWith('focal') ? F : S; const pw = new Map(); for (const r of src) { const k = r.pid + '|' + r.wk; let g = pw.get(k); if (!g) { g = { pid: r.pid, cid: r.cid, wk: r.wk, n: 0, tot: 0, mo: r.mo, t0: r.t, sy: 0 }; pw.set(k, g); } g.n++; g.tot += r.r; g.sy += r.y; if (r.t < g.t0) { g.t0 = r.t; g.mo = r.mo; } }
    let W = [...pw.entries()].map(([k, g]) => ({ ...g, k })); if (variant.startsWith('weeks')) W = W.filter(g => pwAll.get(g.k) === g.n);
    const cnts = [1, 2, 3].map(n => W.filter(g => g.n === n).length);
    const m = reg(W, [['n2', g => g.n === 2], ['n3', g => g.n === 3], ['n45', g => g.n === 4 || g.n === 5], ['n6', g => g.n >= 6]], g => Math.log1p(g.tot), [g => g.pid, g => g.mo], g => g.cid);
    const m2 = reg(W, [['n2', g => g.n === 2], ['n3', g => g.n === 3], ['n45', g => g.n === 4 || g.n === 5], ['n6', g => g.n >= 6]], g => g.sy / g.n, [g => g.pid, g => g.mo], g => g.cid);
    P(' ', variant, ': person-weeks', W.length, '(1/2/3-post:', cnts.join('/'), ', <=5 posts:', W.filter(g => g.n <= 5).length, ') total 2:', show(m.coef.n2), '| 3:', show(m.coef.n3), '| 4-5:', show(m.coef.n45));
    P('     mean ln(1+r) per post in week, 2:', show(m2.coef.n2), '| 3:', show(m2.coef.n3), '| 4-5:', show(m2.coef.n45));
    const W5 = W.filter(g => g.n <= 5); const m5 = reg(W5, [['n2', g => g.n === 2], ['n3', g => g.n === 3], ['n45', g => g.n >= 4]], g => Math.log1p(g.tot), [g => g.pid, g => g.mo], g => g.cid); P('     restricted to weeks with <=5 posts (N', W5.length, ') total 2:', show(m5.coef.n2), '| 3:', show(m5.coef.n3), '| 4-5:', show(m5.coef.n45));
    // per post, post level
    const nOf = r => pw.get(r.pid + '|' + r.wk).n; const rowsP = src.filter(r => !variant.startsWith('weeks') || pwAll.get(r.pid + '|' + r.wk) === nOf(r));
    const mp = reg(rowsP, [['n2', r => nOf(r) === 2], ['n3', r => nOf(r) === 3], ['n45', r => nOf(r) === 4 || nOf(r) === 5], ['n6', r => nOf(r) >= 6], ...T()], r => r.y, FEpm, cl); P('     post level with traits (N', rowsP.length, ') per post 2:', show(mp.coef.n2), '| 3:', show(mp.coef.n3), '| 4-5:', show(mp.coef.n45));
    const mp0 = reg(rowsP, [['n2', r => nOf(r) === 2], ['n3', r => nOf(r) === 3], ['n45', r => nOf(r) === 4 || nOf(r) === 5], ['n6', r => nOf(r) >= 6]], r => r.y, FEpm, cl); P('     post level no traits per post 2:', show(mp0.coef.n2), '| 3:', show(mp0.coef.n3));
  } }
// (f) stricter
P('== (f) stricter fixed effects');
{ const base = [['own24', r => r.nOwn24 >= 1], ['tm24', r => r.nTm24 >= 1], ...T()];
  const a = reg(F, base, r => r.y, [r => r.pid + '|' + r.mo], cl); P('  person x month FE: own24', show(a.coef.own24), '| tm24', show(a.coef.tm24), ' groups', a.nFE.join(','));
  const b = reg(F, base, r => r.y, [r => r.pid + '|' + r.wk, r => r.mo], cl); P('  person x week FE (+month): own24', show(b.coef.own24), '| tm24', show(b.coef.tm24), ' groups', b.nFE.join(','));
  const b2 = reg(F, base, r => r.y, [r => r.pid + '|' + r.wk], cl); P('  person x week FE only: own24', show(b2.coef.own24));
  const c = reg(F, base, r => r.y, [r => r.pid, r => r.cid + '|' + r.wk], cl); P('  person + company x week FE: tm24', show(c.coef.tm24), '| own24', show(c.coef.own24), ' groups', c.nFE.join(','));
  const c2 = reg(F, [['tm24', r => r.nTm24 >= 1], ...T()], r => r.y, [r => r.pid, r => r.cid + '|' + r.wk], cl); P('  person + company x week FE, tm24 alone:', show(c2.coef.tm24));
  const c3 = reg(F, base, r => r.y, [r => r.pid, r => r.cid + '|' + r.wk, r => r.mo], cl); P('  person + company x week + month FE: tm24', show(c3.coef.tm24)); }
// (g) concentration
P('== (g) companies with 3+ sample people');
{ const med = a => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  const per = [...SbyP.entries()].map(([pid, g]) => ({ pid, cid: g[0].cid, med: med(g.map(r => r.r)), gm: Math.expm1(g.reduce((s, r) => s + r.y, 0) / g.length), mean: g.reduce((s, r) => s + r.r, 0) / g.length, sum: g.reduce((s, r) => s + r.r, 0), n: g.length }));
  const co = [...grp(per, p => p.cid).values()].filter(g => g.length >= 3); P('  companies with 3+ sample people:', co.length, ' people there:', co.reduce((s, g) => s + g.length, 0));
  for (const [nm, key] of [['median reactions', 'med'], ['geometric mean (1+r)-1', 'gm'], ['mean reactions', 'mean']]) {
    const r1 = [], r2 = []; for (const g of co) { const v = g.map(p => p[key]).sort((a, b) => b - a); if (v[0] <= 0) continue; r1.push(med(v.slice(1)) / v[0]); r2.push(med(v) / v[0]); }
    P('  typical =', nm, ': median over companies of (median of the OTHER people / top) =', f3(med(r1)), '; (median of ALL people incl. top / top) =', f3(med(r2)), ' n', r1.length); }
  const shr = co.map(g => { const s = g.map(p => p.sum); return Math.max(...s) / s.reduce((a, b) => a + b, 0); }); P('  biggest account share of company reactions (sample posts): median', f3(med(shr)), ' mean', f3(shr.reduce((a, b) => a + b, 0) / shr.length));
  // share using all originals of all tracked people at those companies
  const perO = [...byP.entries()].map(([pid, g]) => ({ cid: g[0].cid, sum: g.reduce((s, r) => s + r.r, 0) })); const coO = grp(perO, p => p.cid); const ids = new Set(co.map(g => g[0].cid));
  const shr2 = [...coO.entries()].filter(([c]) => ids.has(c)).map(([c, g]) => { const s = g.map(p => p.sum); return Math.max(...s) / s.reduce((a, b) => a + b, 0); }); P('  same share but over ALL tracked originals at those companies: median', f3(med(shr2))); }
