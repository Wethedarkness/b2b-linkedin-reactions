// checks/rq7/rep4_extra.mjs -- matched-row precision, batch pairs (s4), 12-row Holm, appendix standalone counts. Separate estimator, paper specification.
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
const s6 = c => `${c.mult.toFixed(6)} [${c.lo.toFixed(6)}, ${c.hi.toFixed(6)}] p=${c.p.toExponential(3)}`;
{ const key = r => r.pid + '|' + r.wk + '|' + r.fmt + '|' + r.cat; const n = new Map(); for (const r of F) n.set(key(r), (n.get(key(r)) || 0) + 1); const TM = F.filter(r => n.get(key(r)) >= 2);
  const d = reg(TM, [...X4, ...T().filter(([nm]) => !nm.startsWith('fmt:') && !nm.startsWith('topic:'))], r => r.y, [key], cl); P('matched cells N', TM.length, 'people', uniq(TM, r => r.pid), 'own24', s6(d.coef.own24), '| tm24', s6(d.coef.tm24)); }
{ let pairs = 0; const per = new Map(); for (const [pid, a] of byP) { const o = a.filter(r => !r.rep); for (let i = 1; i < o.length; i++) if (o[i].t - o[i - 1].t < 600) { pairs++; per.set(pid, (per.get(pid) || 0) + 1); } }
  const top = [...per.values()].sort((x, y) => y - x).slice(0, 20).reduce((s, v) => s + v, 0); P('batch pairs (consecutive own originals <10 min apart):', pairs, '(paper 6,322) | people', per.size, '(paper 1,139 of 24,978) | top-20 share', (100 * top / pairs).toFixed(1) + '%', '(paper 42.5%)');
  P('share of focal posts with nearest own original <10 min:', sh(F, r => r.dOO < 600), '(paper 3.0%)');
  const F2 = F.filter(r => !(r.dOO < 600)); const m = reg(F2, [...X4, ...T()], r => r.y, FEpm, cl); P('dropping those: N', F2.length, '(paper 86,181) own24', s6(m.coef.own24), '(paper 0.882 [0.868, 0.895]) | tm24', s6(m.coef.tm24), '(paper 1.012 [0.993, 1.032])'); }
{ const A30 = F.filter(r => r.age >= 30); const m = reg(A30, [...X4, ...T()], r => r.y, FEpm, cl); P('age 30+: N', A30.length, '(paper 79,678) own24', s6(m.coef.own24), '(paper 0.880 [0.867, 0.894]) | tm24', s6(m.coef.tm24), '(paper 1.009 [0.990, 1.029])'); }
{ const m = reg(F, [...X4, ...T()], r => Math.log1p(r.c), FEpm, cl); P('comments outcome: own24', s6(m.coef.own24), '(paper 0.931 [0.909, 0.953]) | tm24', s6(m.coef.tm24), '(paper 1.028 [1.007, 1.050])'); }
