// checks/rq7/rep2.mjs -- Matching specification (4 flags incl. quote reposts, strict <24h, week-edge drop), using the separate estimator in rep.mjs. No import from lib.mjs or rq7/.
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
// ---------- neighbours, paper specification: all own rows (originals + quote reposts), strict "<" windows
const D = 86400, H = 3600, INF = 1e12;
const grp = (a, f) => { const m = new Map(); for (const r of a) { const k = f(r); let g = m.get(k); if (!g) { g = []; m.set(k, g); } g.push(r); } return m; };
all.sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1));
const inS = new Set(S.map(r => r.id));
const byP = grp(all, r => r.pid), byC = grp(all, r => r.cid);
for (const a of byP.values()) { a[0].edge = true; a[a.length - 1].edge = true; const w0 = a[0].wk, w1 = a[a.length - 1].wk; const perWk = new Map(); for (const r of a) if (!r.rep) perWk.set(r.wk, (perWk.get(r.wk) || 0) + 1);
  for (let i = 0; i < a.length; i++) { const r = a[i]; r.wkEdge = r.wk === w0 || r.wk === w1; r.ownWk = perWk.get(r.wk) || 0; r.dOO = r.dOQ = INF; r.nO24 = 0; r.dOnext = r.dOprev = INF;
    for (let j = i - 1; j >= 0 && r.t - a[j].t < 7 * D; j--) { const g = r.t - a[j].t; if (a[j].rep) { if (g < r.dOQ) r.dOQ = g; } else { if (g < r.dOO) r.dOO = g; if (g < r.dOprev) r.dOprev = g; if (g < D) r.nO24++; } }
    for (let j = i + 1; j < a.length && a[j].t - r.t < 7 * D; j++) { const g = a[j].t - r.t; if (a[j].rep) { if (g < r.dOQ) r.dOQ = g; } else { if (g < r.dOO) r.dOO = g; if (g < r.dOnext) r.dOnext = g; if (g < D) r.nO24++; } } } }
const cwk = new Map();
for (const [cid, c] of byC) { const team = new Set(c.map(r => r.pid)).size;
  for (const r of c) { const k = cid + '|' + r.wk; let o = cwk.get(k); if (!o) cwk.set(k, o = { orig: new Map(), q: 0, n: 0 }); if (r.rep) o.q++; else { o.n++; o.orig.set(r.pid, (o.orig.get(r.pid) || 0) + 1); } }
  for (let i = 0; i < c.length; i++) { const r = c[i]; r.teamN = team; r.dMO = r.dMQ = INF; const ppl = new Set();
    for (let j = i - 1; j >= 0 && r.t - c[j].t < 4 * D; j--) { const x = c[j]; if (x.pid === r.pid) continue; const g = r.t - x.t; if (x.rep) { if (g < r.dMQ) r.dMQ = g; } else { if (g < r.dMO) r.dMO = g; if (g < D) ppl.add(x.pid); } }
    for (let j = i + 1; j < c.length && c[j].t - r.t < 4 * D; j++) { const x = c[j]; if (x.pid === r.pid) continue; const g = x.t - r.t; if (x.rep) { if (g < r.dMQ) r.dMQ = g; } else { if (g < r.dMO) r.dMO = g; if (g < D) ppl.add(x.pid); } }
    r.mP24 = ppl.size; } }
for (const r of all) { const o = cwk.get(r.cid + '|' + r.wk); r.coWk = o.n; r.ownWkC = o.orig.get(r.pid) || 0; r.coWkQ = o.q; }
const F = S.filter(r => !r.edge), W = S.filter(r => !r.wkEdge);
P('== FOCAL: timing set', F.length, 'people', uniq(F, r => r.pid), 'companies', uniq(F, r => r.cid), '| weekly set (first/last observed week dropped)', W.length, 'people', uniq(W, r => r.pid), 'companies', uniq(W, r => r.cid));
const sh = (a, f) => (100 * a.filter(f).length / a.length).toFixed(1) + '%';
const own = r => r.dOO < D, tm = r => r.dMO < D, ownq = r => r.dOQ < D, tmq = r => r.dMQ < D;
P('shares: own original <24h', sh(F, own), '| teammate original <24h', sh(F, tm), '| own quote', sh(F, ownq), '| teammate quote', sh(F, tmq), '| posts with own original at exactly 24h+-0s..., i.e. <=24h but not <24h:', F.filter(r => !own(r) && r.dOO <= D).length);
const X4 = [['own24', own], ['tm24', tm], ['ownq24', ownq], ['tmq24', tmq]]; const FEpm = [r => r.pid, r => r.mo], cl = r => r.cid; const Q2 = [['ownq24', ownq], ['tmq24', tmq]];
const holm = ps => { const s = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]); let run = 0; const out = []; s.forEach(([p, i], k) => { run = Math.max(run, Math.min(1, p * (ps.length - k))); out[i] = run; }); return out; };
P('== 1. MAIN (4 flags; paper own 0.876 [0.861, 0.890], teammate 1.013 [0.994, 1.033], Holm p 0.18; quote flags 0.956 [0.935, 0.978], 1.040 [1.024, 1.056])');
{ const m = reg(F, [...X4, ...T()], r => r.y, FEpm, cl); const hp = holm(X4.map(([n]) => m.coef[n].p)); X4.forEach(([n], i) => P('  ', n, show(m.coef[n]), 'z=' + m.coef[n].z.toFixed(2), 'Holm4 p=' + hp[i].toPrecision(3))); P('   N', m.N, 'clusters', m.G);
  const mp = reg(F, [...X4, ...T()], r => r.y, FEpm, r => r.pid); P('   clustered by person: own24', show(mp.coef.own24), '| tm24', show(mp.coef.tm24));
  const m0 = reg(F, [...X4], r => r.y, FEpm, cl); P('   no trait controls: own24', show(m0.coef.own24), '| tm24', show(m0.coef.tm24)); }
P('== 2. GAP (paper own: u10 0.671; 0.726 [0.701, 0.752]; 0.770; 0.813; 0.856; 0.901 [0.880, 0.922] | teammate 1.015 [0.985,1.045]; 1.011 [0.983,1.040]; 1.002 [0.975,1.030]; 0.984 [0.957,1.012])');
{ const OB = [['u10', 0, 600], ['10m-6h', 600, 6 * H], ['6-24h', 6 * H, D], ['1-2d', D, 2 * D], ['2-4d', 2 * D, 4 * D], ['4-7d', 4 * D, 7 * D]], MB = [['<6h', 0, 6 * H], ['6-24h', 6 * H, D], ['1-2d', D, 2 * D], ['2-4d', 2 * D, 4 * D]];
  const m = reg(F, [...OB.map(([n, lo, hi]) => ['o' + n, r => r.dOO >= lo && r.dOO < hi]), ...MB.map(([n, lo, hi]) => ['t' + n, r => r.dMO >= lo && r.dMO < hi]), ...Q2, ...T()], r => r.y, FEpm, cl);
  for (const [n, lo, hi] of OB) P('   own', n, show(m.coef['o' + n]), sh(F, r => r.dOO >= lo && r.dOO < hi)); for (const [n, lo, hi] of MB) P('   teammate', n, show(m.coef['t' + n]), sh(F, r => r.dMO >= lo && r.dMO < hi)); }
P('== 2b. DOSE (paper: 1 own 0.894 [0.880, 0.908]; 2+ own 0.814 [0.788, 0.840]; 1 teammate 1.012; 2-3 1.015; 4+ teammates 1.019 [0.978, 1.062])');
{ const m = reg(F, [['o1', r => r.nO24 === 1], ['o2', r => r.nO24 >= 2], ['t1', r => r.mP24 === 1], ['t23', r => r.mP24 >= 2 && r.mP24 <= 3], ['t4', r => r.mP24 >= 4], ...Q2, ...T()], r => r.y, FEpm, cl); for (const k of ['o1', 'o2', 't1', 't23', 't4']) P('  ', k, show(m.coef[k])); P('   share 4+ teammates', sh(F, r => r.mP24 >= 4)); }
P('== 3. PLACEBO shift 1 (paper 0.991 [0.975, 1.008], flag on 56.6%)');
{ const comps = [...byC.entries()].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1)).map(e => e[0]); const pos = new Map(comps.map((c, i) => [c, i]));
  for (const r of F) { const list = byC.get(comps[(pos.get(r.cid) + 1) % comps.length]); let lo = 0, hi = list.length; while (lo < hi) { const m = (lo + hi) >> 1; if (list[m].t <= r.t - D) lo = m + 1; else hi = m; } r.fake = false; for (let j = lo; j < list.length && list[j].t < r.t + D; j++) if (!list[j].rep) { r.fake = true; break; } }
  const m = reg(F, [['own24', own], ['ownq24', ownq], ['fake', r => r.fake], ['tmq24', tmq], ...T()], r => r.y, FEpm, cl); P('   fake teammate', show(m.coef.fake), 'on for', sh(F, r => r.fake)); }
P('== 5. EQUAL-VOLUME WEEKS (paper: 17,716 posts = 8,191 / 5,727 / 3,798; same 0.910 [0.884, 0.936]; two-person 1.024 [0.991, 1.059]; ratio 0.889 [0.856, 0.922])');
{ const T5 = W.filter(r => r.coWk <= 2); const A = r => r.coWk === 2 && r.ownWkC === 2, B = r => r.coWk === 2 && r.ownWkC === 1; const qf = ['coQ', r => r.coWkQ > 0];
  const m = reg(T5, [['same', A], ['two', B], qf, ...T()], r => r.y, FEpm, cl); P('   N', T5.length, 'only', T5.filter(r => r.coWk === 1).length, 'same', T5.filter(A).length, 'two', T5.filter(B).length, '| same', show(m.coef.same), '| two', show(m.coef.two));
  const m2 = reg(T5, [['pair', r => r.coWk === 2], ['sameVsTwo', A], qf, ...T()], r => r.y, FEpm, cl); P('   ratio same/two (re-parameterised):', show(m2.coef.sameVsTwo)); }
P('== 5b. WEEKLY DOSE on', W.length, 'posts (paper: own 2: 0.902 [0.887, 0.916]; 3: 0.835 [0.816, 0.853]; 4-5 0.779; 6+ 0.714)');
{ const tmW = r => r.coWk - r.ownWkC; const m = reg(W, [['o2', r => r.ownWk === 2], ['o3', r => r.ownWk === 3], ['o45', r => r.ownWk >= 4 && r.ownWk <= 5], ['o6', r => r.ownWk >= 6], ['t1', r => tmW(r) === 1], ['t23', r => tmW(r) >= 2 && tmW(r) <= 3], ['t49', r => tmW(r) >= 4 && tmW(r) <= 9], ['t10', r => tmW(r) >= 10], ['coQ', r => r.coWkQ > 0], ...T()], r => r.y, FEpm, cl);
  for (const k of ['o2', 'o3', 'o45', 'o6', 't1', 't23', 't49', 't10']) P('  ', k, show(m.coef[k])); }
P('== 6a. PERSON-WEEK TOTALS (paper: 45,957 person-weeks; 2: 1.920 [1.883, 1.958]; 3: 2.729 [2.645, 2.816]; 4-5: 3.693 [3.556, 3.836])');
{ const g = new Map(); for (const r of W) { const k = r.pid + '|' + r.wk; let o = g.get(k); if (!o) g.set(k, o = { pid: r.pid, cid: r.cid, wk: r.wk, k: 0, R: 0, need: r.ownWk }); o.k++; o.R += r.r; }
  const PW = [...g.values()].filter(o => o.k === o.need); for (const o of PW) { const d = new Date((o.wk * 604800 - 3 * 86400) * 1000); o.mo = d.getUTCFullYear() * 12 + d.getUTCMonth(); }
  const m = reg(PW, [['n2', o => o.k === 2], ['n3', o => o.k === 3], ['n45', o => o.k >= 4 && o.k <= 5], ['n6', o => o.k >= 6]], o => Math.log1p(o.R), [o => o.pid, o => o.mo], o => o.cid);
  P('   person-weeks', PW.length, 'of', g.size, 'people', uniq(PW, o => o.pid), '| 2:', show(m.coef.n2), '| 3:', show(m.coef.n3), '| 4-5:', show(m.coef.n45), '| 6+:', show(m.coef.n6)); }
P('== (g) LEVELS (paper: 259 companies; 0.283 [0.252, 0.311]; share 0.456 [0.434, 0.490]; coverage 0.100 [0.091, 0.116] at 589 companies)');
{ const med = a => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  let seed = 20261217; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const boot = a => { const o = []; for (let b = 0; b < 4000; b++) { const s = a.map(() => a[Math.floor(rnd() * a.length)]); o.push(med(s)); } o.sort((x, y) => x - y); return '[' + f3(o[Math.floor(0.025 * o.length)]) + ', ' + f3(o[Math.floor(0.975 * o.length)]) + ']'; };
  const Pm = new Map(); for (const r of S) { let o = Pm.get(r.pid); if (!o) Pm.set(r.pid, o = { n: 0, sl: 0, R: 0, c: new Map() }); o.n++; o.sl += r.y; o.R += r.r; o.c.set(r.cid, (o.c.get(r.cid) || 0) + 1); }
  const C = new Map(); for (const o of Pm.values()) { o.gm = Math.exp(o.sl / o.n); o.cid = [...o.c.entries()].sort((a, b) => b[1] - a[1])[0][0]; let a = C.get(o.cid); if (!a) C.set(o.cid, a = []); a.push(o); }
  const T3 = [...C.values()].filter(a => a.length >= 3); const rM = T3.map(a => { const s = a.map(o => o.gm).sort((x, y) => y - x); return med(s.slice(1)) / s[0]; }), shT = T3.map(a => Math.max(...a.map(o => o.R)) / a.reduce((x, o) => x + o.R, 0));
  P('   companies 3+:', T3.length, '| median other / top (geometric mean of 1+r):', f3(med(rM)), boot(rM), '| top share:', f3(med(shT)), boot(shT));
  const cov = []; for (const [cid, c] of byC) { const e = c.find(r => r.emp != null); if (e && e.emp > 0) cov.push(c[0].teamN / e.emp); } P('   coverage: companies with employee count', cov.length, 'of', byC.size, '| median tracked/employees', f3(med(cov)), boot(cov)); }
P('== 4. STRICT (paper: person x month own 0.934 [0.921, 0.948]; person x week own 0.958 [0.939, 0.976]; person + company x week teammate 1.035 [1.011, 1.060]; matched cells own 0.965 [0.936, 0.995] N=26,236)');
{ const X = [...X4, ...T()];
  const a = reg(F, X, r => r.y, [r => r.pid + '|' + r.mo], cl); P('   person x month: own24', show(a.coef.own24), '| tm24', show(a.coef.tm24));
  const key = r => r.pid + '|' + r.wk + '|' + r.fmt + '|' + r.cat; const n = new Map(); for (const r of F) n.set(key(r), (n.get(key(r)) || 0) + 1); const TM = F.filter(r => n.get(key(r)) >= 2);
  const d = reg(TM, [...X4, ...T().filter(([nm]) => !nm.startsWith('fmt:') && !nm.startsWith('topic:'))], r => r.y, [key], cl); P('   matched person x week x format x topic cells: N', TM.length, 'cells', new Set(TM.map(key)).size, '| own24', show(d.coef.own24), '| tm24', show(d.coef.tm24));
  const c = reg(F, X, r => r.y, [r => r.pid, r => r.cid + '|' + r.wk], cl); P('   person + company x week: own24', show(c.coef.own24), '| tm24', show(c.coef.tm24));
  const b = reg(F, X, r => r.y, [r => r.pid + '|' + r.wk], cl); P('   person x week: own24', show(b.coef.own24), '| tm24', show(b.coef.tm24)); }
