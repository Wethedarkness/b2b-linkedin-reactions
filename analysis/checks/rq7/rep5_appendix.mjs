// checks/rq7/rep5_appendix.mjs -- remaining appendix checks with separate estimator, paper specification: all-reference baseline (the 1.09 upper end), company-by-month weekly dose, splits, placebo 3 and 7, quote reposts as posts, company-week totals, levels at 2+ and 5+.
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
const s3 = c => c ? `${c.mult.toFixed(3)} [${c.lo.toFixed(3)}, ${c.hi.toFixed(3)}]` : 'n/a';
const OCC = new Set(['celebratory', 'event', 'hiring', 'personal_story', 'company_update']); const halfOf = cid => parseInt(cid.slice(0, 8), 16) % 2;
const main = (label, Tt, paper, yf = r => r.y) => { const m = reg(Tt, [...X4, ...T()], yf, FEpm, cl); P(`${label}: N ${Tt.length} | own ${s3(m.coef.own24)} | teammate ${s3(m.coef.tm24)} | paper ${paper}`); };
P('== splits of the main model');
main('company half 0', F.filter(r => halfOf(r.cid) === 0), '0.878 [0.861, 0.894] / 1.006 [0.981, 1.032], N 43,078');
main('company half 1', F.filter(r => halfOf(r.cid) === 1), '0.874 [0.852, 0.897] / 1.022 [0.993, 1.052], N 45,790');
main('2026 posts', F.filter(r => new Date(r.t * 1000).getUTCFullYear() === 2026), '0.892 [0.877, 0.907] / 1.006 [0.984, 1.028], N 62,519');
main('outside occasion topics', F.filter(r => !OCC.has(r.cat)), '0.878 [0.862, 0.894] / 1.002 [0.978, 1.025], N 46,582');
main('text-only', F.filter(r => r.fmt === 'text'), '0.869 [0.842, 0.896] / 1.017 [0.980, 1.055], N 19,515');
main('industry insight', F.filter(r => r.cat === 'industry_insight'), '0.879 [0.860, 0.899] / 1.005 [0.979, 1.032], N 31,538');
main('2+ tracked people', F.filter(r => r.teamN >= 2), '0.875 [0.860, 0.890] / 1.013 [0.994, 1.033], N 84,287');
main('5+ tracked people', F.filter(r => r.teamN >= 5), '0.877 [0.862, 0.892] / 1.014 [0.994, 1.034], N 78,482');
main('REPOSTS outcome', F, '0.949 [0.939, 0.960] / 0.994 [0.980, 1.007]', r => Math.log1p(r.s));
{ const cnt = new Map(); for (const r of F) cnt.set(r.pid, (cnt.get(r.pid) || 0) + 1); main('people with 10-49 focal posts', F.filter(r => cnt.get(r.pid) < 50), '0.858 [0.837, 0.880] / 1.013 [0.989, 1.038], N 41,535'); main('people with 50+ focal posts', F.filter(r => cnt.get(r.pid) >= 50), '0.887 [0.868, 0.905] / 1.015 [0.988, 1.043], N 46,591'); }
P('== placebo shifts 3 and 7 (paper 0.995 [0.979, 1.010]; 0.992 [0.978, 1.007])');
{ const comps = [...byC.entries()].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1)).map(e => e[0]); const pos = new Map(comps.map((c, i) => [c, i]));
  for (const shift of [3, 7]) { for (const r of F) { const list = byC.get(comps[(pos.get(r.cid) + shift) % comps.length]); let lo = 0, hi = list.length; while (lo < hi) { const m = (lo + hi) >> 1; if (list[m].t <= r.t - D) lo = m + 1; else hi = m; } r.fake = false; for (let j = lo; j < list.length && list[j].t < r.t + D; j++) if (!list[j].rep) { r.fake = true; break; } }
    const m = reg(F, [['own24', own], ['ownq24', ownq], ['fake', r => r.fake], ['tmq24', tmq], ...T()], r => r.y, FEpm, cl); P('   shift', shift, s3(m.coef.fake)); } }
P('== equal-volume flags on ALL weekly-set posts (paper: same 0.999 [0.975, 1.024]; two-person 1.091 [1.063, 1.120]; ratio 0.916 [0.887, 0.946])');
{ const A = r => r.coWk === 2 && r.ownWkC === 2, B = r => r.coWk === 2 && r.ownWkC === 1; const qf = ['coQ', r => r.coWkQ > 0];
  const m = reg(W, [['same', A], ['two', B], qf, ...T()], r => r.y, FEpm, cl); const m2 = reg(W, [['pair', r => r.coWk === 2], ['sameVsTwo', A], qf, ...T()], r => r.y, FEpm, cl); P('   N', W.length, '| same', s3(m.coef.same), '| two', s3(m.coef.two), '| ratio', s3(m2.coef.sameVsTwo)); }
P('== weekly dose with person + company x month effects (paper teammates: 1.022 [0.997, 1.047]; 1.049 [1.023, 1.076]; 1.087 [1.050, 1.125]; 1.079 [1.032, 1.128])');
{ const tmW = r => r.coWk - r.ownWkC; const m = reg(W, [['o2', r => r.ownWk === 2], ['o3', r => r.ownWk === 3], ['o45', r => r.ownWk >= 4 && r.ownWk <= 5], ['o6', r => r.ownWk >= 6], ['t1', r => tmW(r) === 1], ['t23', r => tmW(r) >= 2 && tmW(r) <= 3], ['t49', r => tmW(r) >= 4 && tmW(r) <= 9], ['t10', r => tmW(r) >= 10], ['coQ', r => r.coWkQ > 0], ...T()], r => r.y, [r => r.pid, r => r.cid + '|' + r.mo], cl);
  P('   teammates 1:', s3(m.coef.t1), '| 2-3:', s3(m.coef.t23), '| 4-9:', s3(m.coef.t49), '| 10+:', s3(m.coef.t10)); }
P('== quote reposts counted as posts (paper 0.879 [0.867, 0.891]; 1.020 [1.004, 1.036]; N 120,324)');
{ const c2 = new Map(); for (const r of all) if (r.age >= 14) c2.set(r.pid, (c2.get(r.pid) || 0) + 1); const TQ = all.filter(r => r.age >= 14 && c2.get(r.pid) >= 10 && !r.edge);
  const m = reg(TQ, [['ownAny', r => Math.min(r.dOO, r.dOQ) < D], ['tmAny', r => Math.min(r.dMO, r.dMQ) < D], ['fmt:quote', r => r.fmt === 'quote'], ...T()], r => r.y, FEpm, cl); P('   N', TQ.length, 'people', uniq(TQ, r => r.pid), '| own any', s3(m.coef.ownAny), '| teammate any', s3(m.coef.tmAny)); }
P('== company-week totals (paper: 26,368 company-weeks, 715 companies; posts 1.709 [1.643, 1.778]; people 1.397 [1.326, 1.471]; two-post weeks, two people: 1.372 [1.274, 1.477], N 5,450)');
{ const CW = []; for (const [cid, c] of byC) { const wk = new Map(); for (const r of c) { let o = wk.get(r.wk); if (!o) wk.set(r.wk, o = { rows: [], ppl: new Set(), young: 0 }); if (!r.rep) { o.rows.push(r); o.ppl.add(r.pid); if (!(r.age >= 14)) o.young++; } }
    const ks = [...wk.keys()].sort((a, b) => a - b); const w0 = ks[0], w1 = ks[ks.length - 1];
    for (const [w, o] of wk) { if (!o.rows.length || w === w0 || w === w1 || o.young > 0) continue; const d = new Date((w * 604800 - 3 * 86400) * 1000); CW.push({ cid, w, mo: d.getUTCFullYear() * 12 + d.getUTCMonth(), Pn: o.rows.length, K: o.ppl.size, R: o.rows.reduce((s, r) => s + r.r, 0) }); } }
  const m = reg(CW, [['lp', o => Math.log2(o.Pn)], ['lk', o => Math.log2(o.K)]], o => Math.log1p(o.R), [o => o.cid, o => o.mo], o => o.cid); P('   company-weeks', CW.length, 'companies', uniq(CW, o => o.cid), '| per doubling of posts', s3(m.coef.lp), '| per doubling of people', s3(m.coef.lk));
  const T2 = CW.filter(o => o.Pn === 2); const m2 = reg(T2, [['two', o => o.K === 2]], o => Math.log1p(o.R), [o => o.cid, o => o.mo], o => o.cid); P('   two-post weeks N', T2.length, '| two people vs one', s3(m2.coef.two)); }
P('== levels at 2+ and 5+ (paper 0.317 [0.288, 0.349] at 360 companies; 0.244 [0.193, 0.279] at 168 companies) and one-person company-weeks (paper 54.1%)');
{ const med = a => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  const Pm = new Map(); for (const r of S) { let o = Pm.get(r.pid); if (!o) Pm.set(r.pid, o = { n: 0, sl: 0, c: new Map() }); o.n++; o.sl += r.y; o.c.set(r.cid, (o.c.get(r.cid) || 0) + 1); }
  const C = new Map(); for (const o of Pm.values()) { o.gm = Math.exp(o.sl / o.n); o.cid = [...o.c.entries()].sort((a, b) => b[1] - a[1])[0][0]; let a = C.get(o.cid); if (!a) C.set(o.cid, a = []); a.push(o); }
  for (const k of [2, 5]) { const Tk = [...C.values()].filter(a => a.length >= k); P('   ', k + '+:', Tk.length, 'companies | median other / top', f3(med(Tk.map(a => { const s = a.map(o => o.gm).sort((x, y) => y - x); return med(s.slice(1)) / s[0]; })))); }
  let one = 0, tot = 0; for (const o of cwk.values()) if (o.n > 0) { tot++; if (o.orig.size === 1) one++; } P('    company-weeks with a tracked original:', tot, '| one person posting:', (100 * one / tot).toFixed(1) + '%', '| median tracked people per company:', med([...byC.values()].map(c => c[0].teamN))); }
