// Independent replication for RQ4 and RQ5.
// Written from the model specification. Does NOT import lib.mjs or any rq4/rq5 script.
// Estimator differs from lib.mjs on purpose: person effects are removed by within-person demeaning,
// month effects enter as explicit dummy columns (exact two-way solution, no alternating projections).
// Run: node replicate.mjs > out/replicate.txt   (writes out/replicate.json too)
import fs from 'node:fs';
const ROOT = new URL('../..', import.meta.url).pathname.replace(/\/$/,'');
const HERE = ROOT + '/checks/rq4-rq5';
const OUT = {};
const say = (...a) => console.log(...a);
const t0 = Date.now();

// ------------------------------------------------------------------ loader
const kept0 = []; let nRaw = 0, nRep = 0, nYoung = 0, ageOdd = 0;
for (const line of fs.readFileSync((process.env.B2B_DATA_DIR || new URL('../../../data', import.meta.url).pathname) + '/bench-own.jsonl', 'utf8').split('\n')) {
  if (!line.trim()) continue; nRaw++;
  const r = JSON.parse(line);
  if (r.rep === true) { nRep++; continue; }
  if (typeof r.age !== 'number' || Number.isNaN(r.age)) ageOdd++;
  if (!(r.age >= 14)) { nYoung++; continue; }
  kept0.push(r);
}
const perP = new Map(); for (const r of kept0) perP.set(r.pid, (perP.get(r.pid) || 0) + 1);
const D = kept0.filter(r => perP.get(r.pid) >= 10);
const TOPICS = ['industry_insight', 'personal_story', 'celebratory', 'hiring', 'event', 'company_update', 'product_update', 'customer_highlight', 'meme'];
let oddCat = 0;
for (const r of D) {
  r.fmt = (r.vid || r.mt === 'video') ? 'video' : (r.doc || r.mt === 'document') ? 'PDF document' : (r.ni >= 3 || r.mt === 'carousel') ? '3+ images' : (r.ni >= 1 || r.mt === 'image') ? '1-2 images' : r.art ? 'link card' : 'text only';
  const d = new Date(r.t * 1000); r.yr = d.getUTCFullYear(); r.mo = r.yr * 12 + d.getUTCMonth();
  r.lb = r.len < 300 ? 0 : r.len < 800 ? 1 : r.len < 1500 ? 2 : 3;
  r.linkText = !!r.url && r.fmt !== 'link card';
  r.tagP = r.nm > 0; r.tagC = r.nc > 0;
  r.hasRB = [r.rl, r.rp, r.re, r.ri, r.ra, r.rf].some(v => v >= 0);
  r.half = parseInt(r.cid.slice(0, 8), 16) % 2;
  if (!TOPICS.includes(r.cat)) oddCat++;
}
const nPeople = a => new Set(a.map(r => r.pid)).size;
const cnt = (a, f) => { const m = {}; for (const r of a) { const k = f(r); m[k] = (m[k] || 0) + 1; } return m; };
OUT.sample = { nRaw, nRep, nYoung, ageOdd, afterRepAge: kept0.length, posts: D.length, people: nPeople(D), companies: new Set(D.map(r => r.cid)).size, oddCat, fmt: cnt(D, r => r.fmt), cat: cnt(D, r => r.cat), yr: cnt(D, r => r.yr) };
say('SAMPLE', JSON.stringify(OUT.sample));

// ------------------------------------------------------------------ traits (21: format, topic, length, flags, tags; no timing)
const T = [];
for (const f of ['1-2 images', '3+ images', 'video', 'PDF document', 'link card']) T.push(['format: ' + f, r => r.fmt === f]);
for (const c of TOPICS.slice(1)) T.push(['topic: ' + c, r => r.cat === c]);
T.push(['length: 300-799', r => r.lb === 1], ['length: 800-1499', r => r.lb === 2], ['length: 1500+', r => r.lb === 3]);
T.push(['ends with ?', r => r.q === true], ['hashtags', r => r.hash === true], ['link in text', r => r.linkText === true], ['tags a person', r => r.tagP], ['tags a company', r => r.tagC]);
const TN = T.map(x => x[0]);

// ------------------------------------------------------------------ math helpers
function erfc(x) { // x >= 0
  if (x < 3) { let s = 0, term = x; for (let n = 0; n < 120; n++) { s += term / (2 * n + 1); term *= -x * x / (n + 1); } return 1 - 2 / Math.sqrt(Math.PI) * s; }
  let f = 0; for (let k = 80; k >= 1; k--) f = (k / 2) / (x + f); // continued fraction
  return Math.exp(-x * x) / Math.sqrt(Math.PI) / (x + f);
}
const p2 = z => erfc(Math.abs(z) / Math.SQRT2);
function holm(ps) { const m = ps.length; const o = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]); const adj = new Array(m); let run = 0; o.forEach(([p, i], k) => { run = Math.max(run, Math.min(1, p * (m - k))); adj[i] = run; }); return adj; }
function keepIndep(A) { // sequential Cholesky; drops columns that are (near) linear combinations of earlier kept ones
  const keep = [], L = [];
  for (let j = 0; j < A.length; j++) {
    const row = new Float64Array(keep.length); let d = A[j][j];
    for (let a = 0; a < keep.length; a++) { let s = A[j][keep[a]]; for (let b = 0; b < a; b++) s -= row[b] * L[a][b]; row[a] = s / L[a][a]; d -= row[a] * row[a]; }
    if (A[j][j] > 1e-10 && d > 1e-8 * A[j][j]) { const full = new Float64Array(keep.length + 1); full.set(row); full[keep.length] = Math.sqrt(d); L.push(full); keep.push(j); }
  }
  return keep;
}
function inverse(A) { const n = A.length; const M = A.map((r, i) => { const x = new Float64Array(2 * n); x.set(r); x[n + i] = 1; return x; });
  for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k; [M[i], M[p]] = [M[p], M[i]]; const v = M[i][i]; if (Math.abs(v) < 1e-13) throw new Error('singular'); for (let j = 0; j < 2 * n; j++) M[i][j] /= v; for (let k = 0; k < n; k++) if (k !== i) { const f = M[k][i]; if (f) for (let j = 0; j < 2 * n; j++) M[k][j] -= f * M[i][j]; } }
  return M.map(r => r.slice(n)); }
const quant = (a, q) => { const s = [...a].sort((x, y) => x - y); const p = (s.length - 1) * q, lo = Math.floor(p), hi = Math.ceil(p); return s[lo] + (s[hi] - s[lo]) * (p - lo); };
const med = a => quant(a, 0.5);
function xorshift(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// ------------------------------------------------------------------ OLS, person effects by demeaning + explicit month dummies, person-clustered sandwich
function feols(rows, feats, outs, opt = {}) {
  const N = rows.length; const pm = new Map(); const pi = new Int32Array(N);
  for (let i = 0; i < N; i++) { const k = rows[i].pid; let v = pm.get(k); if (v === undefined) { v = pm.size; pm.set(k, v); } pi[i] = v; }
  const G = pm.size; let ci = pi, GC = G;
  if (opt.cluster) { const cm = new Map(); ci = new Int32Array(N); for (let i = 0; i < N; i++) { const k = opt.cluster(rows[i]); let v = cm.get(k); if (v === undefined) { v = cm.size; cm.set(k, v); } ci[i] = v; } GC = cm.size; } const pc = new Float64Array(G); for (let i = 0; i < N; i++) pc[pi[i]]++;
  const dm = v => { const s = new Float64Array(G); for (let i = 0; i < N; i++) s[pi[i]] += v[i]; for (let i = 0; i < N; i++) v[i] -= s[pi[i]] / pc[pi[i]]; return v; };
  const months = [...new Set(rows.map(r => r.mo))].sort((a, b) => a - b).slice(1);
  let names = feats.map(f => f[0]).concat(months.map(m => 'mo' + m));
  let cols = feats.map(([n, f]) => dm(Float64Array.from(rows, r => +f(r) || 0))).concat(months.map(m => dm(Float64Array.from(rows, r => r.mo === m ? 1 : 0))));
  const gram = c => c.map(a => c.map(b => { let s = 0; for (let i = 0; i < N; i++) s += a[i] * b[i]; return s; }));
  let XtX = gram(cols); const keep = keepIndep(XtX); const dropped = names.filter((_, j) => !keep.includes(j));
  names = keep.map(j => names[j]); cols = keep.map(j => cols[j]); XtX = keep.map(a => keep.map(b => XtX[a][b]));
  const K = cols.length; const Bi = inverse(XtX); const pos = new Map(names.map((n, j) => [n, j])); const res = {};
  for (const [on, of] of outs) {
    const y = dm(Float64Array.from(rows, of)); const Xty = cols.map(a => { let s = 0; for (let i = 0; i < N; i++) s += a[i] * y[i]; return s; });
    const b = Bi.map(r => { let s = 0; for (let j = 0; j < K; j++) s += r[j] * Xty[j]; return s; });
    const u = new Float64Array(N); for (let i = 0; i < N; i++) { let f = 0; for (let j = 0; j < K; j++) f += cols[j][i] * b[j]; u[i] = y[i] - f; }
    const S = Array.from({ length: GC }, () => new Float64Array(K)); for (let j = 0; j < K; j++) { const c = cols[j]; for (let i = 0; i < N; i++) S[ci[i]][j] += c[i] * u[i]; }
    const meat = Array.from({ length: K }, () => new Float64Array(K)); for (const s of S) for (let a = 0; a < K; a++) { const sa = s[a]; if (sa) for (let c = 0; c < K; c++) meat[a][c] += sa * s[c]; }
    const adj = GC / (GC - 1) * (N - 1) / (N - K);
    const BM = Bi.map(r => { const o = new Float64Array(K); for (let c = 0; c < K; c++) { let s = 0; for (let a = 0; a < K; a++) s += r[a] * meat[a][c]; o[c] = s; } return o; });
    const V = BM.map(r => { const o = new Float64Array(K); for (let c = 0; c < K; c++) { let s = 0; for (let a = 0; a < K; a++) s += r[a] * Bi[a][c]; o[c] = s * adj; } return o; });
    const est = (w) => { // w: {name: weight}
      let bb = 0, vv = 0; const ks = Object.keys(w).filter(n => pos.has(n)); for (const n of ks) bb += w[n] * b[pos.get(n)]; for (const n of ks) for (const m of ks) vv += w[n] * w[m] * V[pos.get(n)][pos.get(m)];
      const se = Math.sqrt(vv), z = bb / se; return { b: bb, se, z, p: p2(z), lo: bb - 1.96 * se, hi: bb + 1.96 * se, mult: Math.exp(bb), mlo: Math.exp(bb - 1.96 * se), mhi: Math.exp(bb + 1.96 * se) }; };
    res[on] = { est, c: n => est({ [n]: 1 }) };
  }
  return { N, G, K, names, dropped, res };
}

// ------------------------------------------------------------------ Poisson with person fixed effects (concentrated likelihood), month dummies, person-clustered sandwich
function fepois(rows, feats, yfn) {
  const by = new Map(); for (const r of rows) { let g = by.get(r.pid); if (!g) { g = { pid: r.pid, rs: [], tot: 0 }; by.set(r.pid, g); } g.rs.push(r); g.tot += yfn(r); }
  const groups = [...by.values()].filter(g => g.tot > 0); let n = 0; const ms = new Set(); for (const g of groups) for (const r of g.rs) { ms.add(r.mo); n++; }
  const months = [...ms].sort((a, b) => a - b).slice(1); const mp = new Map(months.map((m, i) => [m, feats.length + i])); const K = feats.length + months.length;
  for (const g of groups) { g.y = g.rs.map(yfn); g.x = g.rs.map(r => { const a = []; for (let j = 0; j < feats.length; j++) { const v = +feats[j][1](r); if (v === 1) a.push(j); else if (v !== 0) throw new Error('non-binary'); } const q = mp.get(r.mo); if (q !== undefined) a.push(q); return a; }); }
  const ev = (b, full) => { let ll = 0; const H = full ? Array.from({ length: K }, () => new Float64Array(K)) : null, u = full ? new Float64Array(K) : null, sc = full ? [] : null;
    for (const g of groups) { const m = g.x.length, e = new Float64Array(m); let mx = -Infinity; for (let i = 0; i < m; i++) { let t = 0; for (const j of g.x[i]) t += b[j]; e[i] = t; if (t > mx) mx = t; }
      let den = 0; for (let i = 0; i < m; i++) den += Math.exp(e[i] - mx); const lden = Math.log(den) + mx; for (let i = 0; i < m; i++) if (g.y[i] > 0) ll += g.y[i] * (e[i] - lden);
      if (!full) continue; const mux = new Float64Array(K), s = new Float64Array(K);
      for (let i = 0; i < m; i++) { const mu = g.tot * Math.exp(e[i] - lden); const xi = g.x[i]; for (const j of xi) { mux[j] += mu; s[j] += g.y[i] - mu; const Hj = H[j]; for (const k of xi) Hj[k] += mu; } }
      const nz = []; for (let j = 0; j < K; j++) if (mux[j] !== 0) nz.push(j); for (const j of nz) { const Hj = H[j], f = mux[j] / g.tot; for (const k of nz) Hj[k] -= f * mux[k]; }
      for (let j = 0; j < K; j++) u[j] += s[j]; sc.push(s); }
    return { ll, H, u, sc }; };
  let b = new Float64Array(K), cur = ev(b, true), it = 0, step = Infinity, Hi;
  const keep0 = keepIndep(cur.H); if (keep0.length !== K) throw new Error('Poisson design not full rank: ' + (K - keep0.length));
  for (; it < 100; it++) { Hi = inverse(cur.H); const d = Hi.map(r => { let s = 0; for (let j = 0; j < K; j++) s += r[j] * cur.u[j]; return s; }); step = Math.max(...d.map(Math.abs));
    if (step < 1e-9) break;
    let f = 1, nb; for (;;) { nb = b.map((x, j) => x + f * d[j]); if (ev(nb, false).ll >= cur.ll - 1e-10 * Math.abs(cur.ll) || f < 1e-6) break; f /= 2; }
    b = nb; cur = ev(b, true); }
  Hi = inverse(cur.H); const G = groups.length; const adj = G / (G - 1); const infl = new Map(); const F = feats.length;
  groups.forEach((g, gi) => { const s = cur.sc[gi]; const v = new Float64Array(F); for (let j = 0; j < F; j++) { let t = 0; const r = Hi[j]; for (let k = 0; k < K; k++) t += r[k] * s[k]; v[j] = t * Math.sqrt(adj); } infl.set(g.pid, v); });
  const se = new Float64Array(F); for (const v of infl.values()) for (let j = 0; j < F; j++) se[j] += v[j] * v[j]; for (let j = 0; j < F; j++) se[j] = Math.sqrt(se[j]);
  const scoreMax = Math.max(...cur.u.map(Math.abs));
  return { b, se, infl, n, G, K, it, step, scoreMax, zeroPeople: by.size - G };
}
const pe = (b, se) => ({ b, se, z: b / se, p: p2(b / se), mult: Math.exp(b), mlo: Math.exp(b - 1.96 * se), mhi: Math.exp(b + 1.96 * se) });
function pairedPois(a, base, j) { const ids = new Set([...a.infl.keys(), ...base.infl.keys()]); let v = 0; for (const id of ids) v += ((a.infl.get(id)?.[j] ?? 0) - (base.infl.get(id)?.[j] ?? 0)) ** 2; return pe(a.b[j] - base.b[j], Math.sqrt(v)); }
const f2 = x => (x < 0 ? '-' : '') + Math.abs(x).toFixed(2), f3 = x => x.toFixed(3);
const mci = e => `${e.mult.toFixed(3)}x [${e.mlo.toFixed(3)}, ${e.mhi.toFixed(3)}]`, lci = e => `${e.b.toFixed(3)} [${e.lo.toFixed(3)}, ${e.hi.toFixed(3)}]`;

// ================================================================== RQ4
const L1 = k => r => Math.log1p(r[k]);
const A = feols(D, T, [['r', L1('r')], ['c', L1('c')], ['s', L1('s')], ['c_r', r => Math.log1p(r.c) - Math.log1p(r.r)], ['s_r', r => Math.log1p(r.s) - Math.log1p(r.r)]]);
say('OLS all: N', A.N, 'G', A.G, 'K', A.K, 'dropped', JSON.stringify(A.dropped));
OUT.rq4 = { logMult: {}, rates: {}, pois: {}, counts: {} };
for (const n of TN) { OUT.rq4.logMult[n] = {}; for (const k of ['r', 'c', 's']) { const e = A.res[k].c(n); OUT.rq4.logMult[n][k] = [e.mult, e.mlo, e.mhi]; } }
say('\nRQ4(a) ln(1+count), all 21 traits (reactions | comments | reposts)');
for (const n of TN) say(' ', n.padEnd(26), ['r', 'c', 's'].map(k => mci(A.res[k].c(n))).join(' | '));
// counts
const big = D.filter(r => r.r >= 10), bigRB = big.filter(r => r.hasRB), rb = D.filter(r => r.hasRB);
OUT.rq4.counts = { posts: D.length, people: nPeople(D), zeroReposts: D.filter(r => r.s === 0).length, zeroComments: D.filter(r => r.c === 0).length, zeroReactions: D.filter(r => r.r === 0).length, big: big.length, bigPeople: nPeople(big), bigRB: bigRB.length, bigRBPeople: nPeople(bigRB), rb: rb.length, rbPeople: nPeople(rb) };
say('\nRQ4 counts', JSON.stringify(OUT.rq4.counts));
// (b) rates among posts with 10+ reactions
const nn = v => Math.max(v, 0);
const Bm = feols(big, T, [['c100', r => 100 * r.c / r.r], ['s100', r => 100 * r.s / r.r]]);
const Sm = feols(bigRB, T, [['insightful', r => 100 * nn(r.ri) / r.r], ['celebrate', r => 100 * nn(r.rp) / r.r], ['like', r => 100 * nn(r.rl) / r.r], ['love', r => 100 * nn(r.re) / r.r], ['support', r => 100 * nn(r.ra) / r.r], ['funny', r => 100 * nn(r.rf) / r.r]]);
say('\nRQ4(b) levels among 10+ reactions: N', Bm.N, 'G', Bm.G, '| with breakdown N', Sm.N, 'G', Sm.G);
for (const n of TN) { const o = OUT.rq4.rates[n] = {}; for (const [m, k] of [[Bm, 'c100'], [Bm, 's100'], [Sm, 'insightful'], [Sm, 'celebrate']]) { const e = m.res[k].c(n); o[k] = [e.b, e.lo, e.hi]; }
  say(' ', n.padEnd(26), 'c/100r', lci(Bm.res.c100.c(n)), '| s/100r', lci(Bm.res.s100.c(n)), '| insightful', lci(Sm.res.insightful.c(n)), '| celebrate', lci(Sm.res.celebrate.c(n))); }
// log-scale paired tests (42)
const logTests = []; for (const k of ['c_r', 's_r']) for (const n of TN) logTests.push({ k, n, ...A.res[k].c(n) });
const la = holm(logTests.map(x => x.p)); logTests.forEach((x, i) => x.adj = la[i]);
const logHit = logTests.filter(x => x.adj < 0.05);
OUT.rq4.logPaired = { passed: logHit.length, comments: logHit.filter(x => x.k === 'c_r').length, reposts: logHit.filter(x => x.k === 's_r').length, traitsAny: new Set(logHit.map(x => x.n)).size, none: TN.filter(n => !logHit.some(x => x.n === n)) };
say('\nRQ4 log-scale paired Holm (42):', JSON.stringify(OUT.rq4.logPaired));
// (c) Poisson raw counts
const tP = Date.now(); const P = {}; for (const k of ['r', 'c', 's']) { P[k] = fepois(D, T, r => r[k]); say(`Poisson ${k}: n ${P[k].n} people ${P[k].G} zero-total people ${P[k].zeroPeople} iterations ${P[k].it} step ${P[k].step.toExponential(2)} scoreMax ${P[k].scoreMax.toExponential(2)}`); }
say('Poisson time s', (Date.now() - tP) / 1000);
say('\nRQ4(c) Poisson raw-count multipliers (reactions | comments | reposts | comments/reactions | reposts/reactions)');
const rawTests = [];
TN.forEach((n, j) => { const e = {}; for (const k of ['r', 'c', 's']) e[k] = pe(P[k].b[j], P[k].se[j]); e.cr = pairedPois(P.c, P.r, j); e.sr = pairedPois(P.s, P.r, j); OUT.rq4.pois[n] = Object.fromEntries(Object.entries(e).map(([k, v]) => [k, [v.mult, v.mlo, v.mhi, v.p]])); rawTests.push({ k: 'c', n, p: e.cr.p }, { k: 's', n, p: e.sr.p });
  say(' ', n.padEnd(26), ['r', 'c', 's', 'cr', 'sr'].map(k => mci(e[k])).join(' | ')); });
const ra = holm(rawTests.map(x => x.p)); rawTests.forEach((x, i) => x.adj = ra[i]); const rawHit = rawTests.filter(x => x.adj < 0.05);
OUT.rq4.rawPaired = { passed: rawHit.length, comments: rawHit.filter(x => x.k === 'c').length, reposts: rawHit.filter(x => x.k === 's').length, traitsAny: new Set(rawHit.map(x => x.n)).size, none: TN.filter(n => !rawHit.some(x => x.n === n)) };
say('\nRQ4 raw-count paired Holm (42):', JSON.stringify(OUT.rq4.rawPaired));
// splits for the four headline rates
OUT.rq4.splits = {};
for (const [name, f] of [['half0', r => r.half === 0], ['half1', r => r.half === 1], ['2025', r => r.yr === 2025], ['2026', r => r.yr === 2026], ['age30', r => r.age >= 30]]) {
  const a = big.filter(f), a2 = bigRB.filter(f); const m1 = feols(a, T, [['c100', r => 100 * r.c / r.r], ['s100', r => 100 * r.s / r.r]]), m2 = feols(a2, T, [['insightful', r => 100 * nn(r.ri) / r.r], ['celebrate', r => 100 * nn(r.rp) / r.r]]);
  const o = { n: a.length, s100_story: m1.res.s100.c('topic: personal_story'), c100_q: m1.res.c100.c('ends with ?'), ins_1500: m2.res.insightful.c('length: 1500+'), cel_cel: m2.res.celebrate.c('topic: celebratory') };
  OUT.rq4.splits[name] = Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? v : [v.b, v.lo, v.hi]]));
  say(`RQ4 split ${name}: n ${a.length} | story s/100r ${lci(o.s100_story)} | ? c/100r ${lci(o.c100_q)} | 1500+ insightful ${lci(o.ins_1500)} | celebratory celebrate ${lci(o.cel_cel)}`);
}

// ================================================================== RQ5
const byP = new Map(); for (const r of D) { let a = byP.get(r.pid); if (!a) { a = []; byP.set(r.pid, a); } a.push(r); }
const people = []; let fcVaries = 0, rcVaries = 0, multiCo = 0, tieT = 0;
const LEAD = rc => ['ceo', 'cofounder', 'cto', 'cxo'].includes(rc) || (typeof rc === 'string' && rc.startsWith('head_of_'));
for (const [pid, a] of byP) {
  a.sort((x, y) => x.t - y.t || (String(x.id) < String(y.id) ? -1 : String(x.id) > String(y.id) ? 1 : 0));
  for (let i = 1; i < a.length; i++) if (a[i].t === a[i - 1].t) tieT++;
  if (new Set(a.map(r => r.fc)).size > 1) fcVaries++; if (new Set(a.map(r => r.rc)).size > 1) rcVaries++; if (new Set(a.map(r => r.cid)).size > 1) multiCo++;
  const n = a.length, k = Math.floor(n / 2), last = a[n - 1];
  const p = { pid, n, fc: last.fc, rc: last.rc, lead: LEAD(last.rc) ? 1 : 0, med: med(a.map(r => r.r)), prior: med(a.slice(0, k).map(r => r.r)) };
  people.push(p); a.forEach((r, i) => { r.P = p; r.later = i >= k; });
}
say('\nRQ5 person checks', JSON.stringify({ people: people.length, fcVaries, rcVaries, multiCo, tieT }));
const withF = people.filter(p => p.fc != null), noF = people.filter(p => p.fc == null);
function bootCI(arr, stat, seed, Bn = 5000) { const R = xorshift(seed), n = arr.length, s = [], d = new Array(n); for (let b = 0; b < Bn; b++) { for (let i = 0; i < n; i++) d[i] = arr[Math.floor(R() * n)]; s.push(stat(d)); } return [stat(arr), quant(s, 0.025), quant(s, 0.975)]; }
OUT.rq5 = {};
OUT.rq5.coverage = { withF: withF.length, withFPosts: withF.reduce((s, p) => s + p.n, 0), noF: noF.length, noFPosts: noF.reduce((s, p) => s + p.n, 0), medWith: bootCI(withF.map(p => p.med), med, 911), medWithout: bootCI(noF.map(p => p.med), med, 912), leadWith: 100 * withF.filter(p => p.lead).length / withF.length, leadWithout: 100 * noF.filter(p => p.lead).length / noF.length };
say('RQ5(a) coverage', JSON.stringify(OUT.rq5.coverage));
const Sl = withF.filter(p => p.med > 0 && p.fc > 0);
const slope = (a, plus = 0) => { let X = 0, Y = 0, XX = 0, XY = 0; for (const p of a) { const x = Math.log(p.fc), y = Math.log(p.med + plus); X += x; Y += y; XX += x * x; XY += x * y; } return (XY - X * Y / a.length) / (XX - X * X / a.length); };
// analytic HC1 interval as a second opinion
function slopeHC(a) { const n = a.length, x = a.map(p => Math.log(p.fc)), y = a.map(p => Math.log(p.med)); const mx = x.reduce((s, v) => s + v, 0) / n, my = y.reduce((s, v) => s + v, 0) / n; let sxx = 0, sxy = 0; for (let i = 0; i < n; i++) { sxx += (x[i] - mx) ** 2; sxy += (x[i] - mx) * (y[i] - my); } const b = sxy / sxx; let m = 0; for (let i = 0; i < n; i++) { const u = y[i] - my - b * (x[i] - mx); m += ((x[i] - mx) * u) ** 2; } const se = Math.sqrt(m / (sxx * sxx) * n / (n - 2)); return [b, b - 1.96 * se, b + 1.96 * se]; }
const sB = bootCI(Sl, slope, 913);
OUT.rq5.slope = { n: Sl.length, posts: Sl.reduce((s, p) => s + p.n, 0), zeroMed: withF.filter(p => p.med <= 0).length, zeroFc: withF.filter(p => p.fc <= 0).length, boot: sB, hc1: slopeHC(Sl), doubling: sB.map(v => 2 ** v), plus1All: slope(withF.filter(p => p.fc > 0), 1) };
say('RQ5(b) slope', JSON.stringify(OUT.rq5.slope));
const fcCut = [quant(withF.map(p => p.fc), 1 / 3), quant(withF.map(p => p.fc), 2 / 3)]; const third = (v, c) => v <= c[0] ? 0 : v <= c[1] ? 1 : 2;
OUT.rq5.fcCut = fcCut; OUT.rq5.rate = [0, 1, 2].map(g => { const a = withF.filter(p => p.fc > 0 && third(p.fc, fcCut) === g); return { n: a.length, minF: Math.min(...a.map(p => p.fc)), maxF: Math.max(...a.map(p => p.fc)), ci: bootCI(a.map(p => p.med * 1000 / p.fc), med, 920 + g) }; });
say('RQ5(b) follower cuts', JSON.stringify(fcCut), 'per-1000 medians', JSON.stringify(OUT.rq5.rate));
const prCut = [quant(people.map(p => p.prior), 1 / 3), quant(people.map(p => p.prior), 2 / 3)]; OUT.rq5.priorCut = prCut;
const cos = new Map(); for (const r of D) cos.set(r.cid, r);
const cut3 = k => { const v = [...cos.values()].map(r => r[k]).filter(x => x != null); return [quant(v, 1 / 3), quant(v, 2 / 3), v.length]; };
const empCut = cut3('emp'), cfcCut = cut3('cfc'); OUT.rq5.empCut = empCut; OUT.rq5.cfcCut = cfcCut;
say('prior cuts', JSON.stringify(prCut), 'emp cuts', JSON.stringify(empCut), 'cfc cuts', JSON.stringify(cfcCut));
const FOCAL = [1, 0, 2, 4, 5, 6, 7, 15, 16, 18, 17, 19];
function groupModel(rows, gfn, levels) {
  const feats = [...T]; for (const L of levels) for (const j of FOCAL) feats.push([`g${L}|${TN[j]}`, r => gfn(r) === L && T[j][1](r)]); for (const L of levels) feats.push([`main g${L}`, r => gfn(r) === L]);
  const m = feols(rows, feats, [['y', r => Math.log1p(r.r)]]); const top = levels[levels.length - 1];
  const tab = FOCAL.map(j => { const n = TN[j]; return { n, low: m.res.y.c(n), high: m.res.y.est({ [n]: 1, [`g${top}|${n}`]: 1 }), ratio: m.res.y.c(`g${top}|${n}`) }; });
  const adj = holm(tab.map(t => t.ratio.p)); tab.forEach((t, i) => t.adj = adj[i]);
  return { N: m.N, G: m.G, dropped: m.dropped, tab, pass: tab.filter(t => t.adj < 0.05).map(t => t.n), groups: [0, 1, 2].map(g => { const a = rows.filter(r => gfn(r) === g); return [a.length, nPeople(a)]; }) };
}
const MODELS = { fc: [D.filter(r => r.fc != null), r => third(r.fc, fcCut), [1, 2]], prior: [D.filter(r => r.later), r => third(r.P.prior, prCut), [1, 2]], role: [D, r => r.P.lead ? 2 : 0, [2]], emp: [D.filter(r => r.emp != null), r => third(r.emp, empCut), [1, 2]], cfc: [D.filter(r => r.cfc != null), r => third(r.cfc, cfcCut), [1, 2]] };
OUT.rq5.models = {}; const signs = {};
for (const [k, [rows, g, lv]] of Object.entries(MODELS)) { const m = groupModel(rows, g, lv); OUT.rq5.models[k] = { N: m.N, G: m.G, dropped: m.dropped, groups: m.groups, pass: m.pass, tab: m.tab.map(t => ({ n: t.n, low: [t.low.mult, t.low.mlo, t.low.mhi], high: [t.high.mult, t.high.mlo, t.high.mhi], ratio: [t.ratio.mult, t.ratio.mlo, t.ratio.mhi], p: t.ratio.p, adj: t.adj })) };
  say(`\nRQ5(c/d) model ${k}: N ${m.N} people ${m.G} groups ${JSON.stringify(m.groups)} dropped ${JSON.stringify(m.dropped)} | Holm passes ${m.pass.length}: ${m.pass.join('; ')}`);
  for (const t of m.tab) { (signs[t.n] ||= []).push(t.ratio.b > 0 ? '+' : '-'); say(' ', t.n.padEnd(24), 'low', mci(t.low), '| high', mci(t.high), '| ratio', mci(t.ratio), '| p', t.ratio.p.toExponential(2), 'holm', t.adj.toFixed(4)); } }
OUT.rq5.signs = signs; say('\nRQ5 direction of upper-minus-lower across fc, prior, role, emp, cfc:', JSON.stringify(signs));
// split checks
OUT.rq5.splits = {};
for (const [k, trait] of [['fc', 'tags a person'], ['prior', 'tags a person'], ['cfc', 'topic: celebratory']]) for (const [name, f] of [['half0', r => r.half === 0], ['half1', r => r.half === 1], ['2025', r => r.yr === 2025], ['2026', r => r.yr === 2026]]) {
  const [rows, g, lv] = MODELS[k]; const m = groupModel(rows.filter(f), g, lv); const t = m.tab.find(x => x.n === trait); OUT.rq5.splits[k + '.' + name] = { N: m.N, ratio: [t.ratio.mult, t.ratio.mlo, t.ratio.mhi], p: t.ratio.p, adj: t.adj };
  say(`RQ5 split ${k} ${name}: N ${m.N} | ${trait} upper/lower ${mci(t.ratio)} | holm p ${t.adj.toFixed(4)} ${t.adj < 0.05 ? 'PASS' : 'miss'}`); }
// ================================================================== extra values for the appendix spot checks
const TYPES = { like: 'rl', celebrate: 'rp', love: 're', support: 'ra', insightful: 'ri', funny: 'rf' }; const tv = (r, k) => nn(r[TYPES[k]]);
const sumT = r => Object.keys(TYPES).reduce((s, k) => s + tv(r, k), 0);
const triM = e => [e.mult, e.mlo, e.mhi], triL = e => [e.b, e.lo, e.hi];
const X4 = OUT.app4 = {};
X4.pairedLog = Object.fromEntries(TN.map(n => [n, { c: triM(A.res.c_r.c(n)), s: triM(A.res.s_r.c(n)) }]));
const TL = feols(rb, T, Object.keys(TYPES).map(k => [k, r => Math.log1p(tv(r, k))]));
X4.typeLog = Object.fromEntries(TN.map(n => [n, Object.fromEntries(Object.keys(TYPES).map(k => [k, triM(TL.res[k].c(n))]))]));
X4.share = Object.fromEntries(TN.map(n => [n, Object.fromEntries(Object.keys(TYPES).map(k => [k, triL(Sm.res[k].c(n))]))]));
X4.rates = Object.fromEntries(TN.map(n => [n, { c: triL(Bm.res.c100.c(n)), s: triL(Bm.res.s100.c(n)) }]));
const okRows = bigRB.filter(r => sumT(r) === r.r); const Ok = feols(okRows, T, [['insightful', r => 100 * tv(r, 'insightful') / r.r], ['celebrate', r => 100 * tv(r, 'celebrate') / r.r]]);
X4.exact = { n: okRows.length, g: nPeople(okRows), ins1500: triL(Ok.res.insightful.c('length: 1500+')), celCel: triL(Ok.res.celebrate.c('topic: celebratory')), missingPositive: D.filter(r => !r.hasRB && r.r > 0).length, mismatch: rb.filter(r => sumT(r) !== r.r).length, mismatchShare: bigRB.filter(r => sumT(r) !== r.r).length };
const unionN = (a, b) => { const ids = new Set([...a.infl.keys(), ...b.infl.keys()]); return [D.filter(r => ids.has(r.pid)).length, ids.size]; };
X4.union = { c: unionN(P.c, P.r), s: unionN(P.s, P.r) };
X4.poisCover = {}; for (const k of ['r', 'c', 's']) X4.poisCover[k] = { zeroPosts: D.filter(r => r[k] === 0).length, zeroPeople: P[k].zeroPeople, n: P[k].n, g: P[k].G };
const PT = {}; X4.poisType = Object.fromEntries(TN.map(n => [n, {}]));
for (const k of Object.keys(TYPES)) { PT[k] = fepois(rb, T, r => tv(r, k)); X4.poisCover[k] = { zeroPosts: rb.filter(r => tv(r, k) === 0).length, zeroPeople: PT[k].zeroPeople, n: PT[k].n, g: PT[k].G, it: PT[k].it, scoreMax: PT[k].scoreMax }; TN.forEach((n, j) => { X4.poisType[n][k] = triM(pe(PT[k].b[j], PT[k].se[j])); }); }
const KEY10 = [5, 6, 7, 15, 16, 18, 4, 1, 0, 2]; const flips = [];
for (const j of KEY10) { for (const k of ['r', 'c', 's']) if (Math.sign(A.res[k].c(TN[j]).b) !== Math.sign(P[k].b[j])) flips.push(TN[j] + ' / ' + k); for (const k of Object.keys(TYPES)) if (Math.sign(TL.res[k].c(TN[j]).b) !== Math.sign(PT[k].b[j])) flips.push(TN[j] + ' / ' + k); }
X4.flips = flips; say('\nAPP4 exact', JSON.stringify(X4.exact), 'union', JSON.stringify(X4.union), 'flips', JSON.stringify(flips)); say('APP4 poisCover', JSON.stringify(X4.poisCover));
X4.splits = {};
for (const [name, f] of [['Company half A', r => r.half === 0], ['Company half B', r => r.half === 1], ['2025', r => r.yr === 2025], ['2026', r => r.yr === 2026], ['Read at 30+ days', r => r.age >= 30]]) {
  const a = D.filter(f), a_rb = a.filter(r => r.hasRB), a_big = a.filter(r => r.r >= 10), a_bt = a_big.filter(r => r.hasRB);
  const m = feols(a, T, [['r', L1('r')], ['c', L1('c')], ['s', L1('s')], ['c_r', r => Math.log1p(r.c) - Math.log1p(r.r)], ['s_r', r => Math.log1p(r.s) - Math.log1p(r.r)]]);
  const tt = []; for (const k of ['c_r', 's_r']) for (const n of TN) tt.push({ n, p: m.res[k].c(n).p }); const ad = holm(tt.map(x => x.p)); const anyT = new Set(tt.filter((x, i) => ad[i] < 0.05).map(x => x.n)).size;
  const mt = feols(a_rb, T, [['insightful', r => Math.log1p(tv(r, 'insightful'))], ['celebrate', r => Math.log1p(tv(r, 'celebrate'))]]);
  const m1 = feols(a_big, T, [['c100', r => 100 * r.c / r.r], ['s100', r => 100 * r.s / r.r]]), m2 = feols(a_bt, T, [['insightful', r => 100 * tv(r, 'insightful') / r.r], ['celebrate', r => 100 * tv(r, 'celebrate') / r.r]]);
  X4.splits[name] = { all: [a.length, nPeople(a)], rb: [a_rb.length, nPeople(a_rb)], big: [a_big.length, nPeople(a_big)], bt: [a_bt.length, nPeople(a_bt)], anyT,
    mix: [triL(m1.res.s100.c('topic: personal_story')), triL(m1.res.c100.c('ends with ?')), triL(m2.res.insightful.c('length: 1500+')), triL(m2.res.celebrate.c('topic: celebratory'))],
    levels: [triM(m.res.r.c('topic: personal_story')), triM(m.res.s.c('topic: personal_story')), triM(m.res.r.c('ends with ?')), triM(m.res.c.c('ends with ?'))],
    other: [triM(m.res.r.c('length: 1500+')), triM(mt.res.insightful.c('length: 1500+')), triM(m.res.r.c('topic: celebratory')), triM(mt.res.celebrate.c('topic: celebratory'))] };
  say('APP4 split', name, JSON.stringify({ all: X4.splits[name].all, rb: X4.splits[name].rb, big: X4.splits[name].big, bt: X4.splits[name].bt, anyT }));
}
const h0 = new Set(D.filter(r => r.half === 0).map(r => r.pid)), h1 = new Set(D.filter(r => r.half === 1).map(r => r.pid)); X4.crossHalf = [...h0].filter(x => h1.has(x)).length; say('APP4 people in both halves', X4.crossHalf);
// ---- RQ5 appendix
const X5 = OUT.app5 = {}; for (const [pid, a] of byP) { const last = a[a.length - 1]; const p = last.P; p.emp = last.emp; p.cfc = last.cfc; p.cid = last.cid; }
const covRow = (f, stat, seed) => [withF, noF].map((g, i) => { const v = g.map(f).filter(x => x != null); return { n: v.length, ci: bootCI(v, stat, seed + i) }; });
X5.coverage = { postsPer: covRow(p => p.n, med, 931), emp: covRow(p => p.emp, med, 941), cfc: covRow(p => p.cfc, med, 951), leaders: [withF.filter(p => p.lead).length, noF.filter(p => p.lead).length], noRole: people.filter(p => p.rc == null).length, leadPct: covRow(p => p.lead, a => 100 * a.reduce((s, x) => s + x, 0) / a.length, 961) };
say('\nAPP5 coverage', JSON.stringify(X5.coverage));
X5.slopeCompanies = new Set(Sl.map(p => p.cid)).size; X5.zeroMedPosts = withF.filter(p => p.med <= 0).reduce((s, p) => s + p.n, 0);
{ const groupsC = [...Sl.reduce((m, p) => { (m.get(p.cid) || m.set(p.cid, []).get(p.cid)).push(p); return m; }, new Map()).values()]; X5.slopeCompanyBoot = bootCI(groupsC, x => slope(x.flat()), 971); X5.slopePlus = bootCI(withF, x => slope(x, 1), 972); }
say('APP5 slope companies', X5.slopeCompanies, 'company bootstrap', JSON.stringify(X5.slopeCompanyBoot), 'log(1+median) all', JSON.stringify(X5.slopePlus), 'zero-median posts', X5.zeroMedPosts);
function contModel(rows, sizeFn, opt = {}) { const a = rows.filter(r => sizeFn(r) > 0); const feats = [...T]; for (const j of FOCAL) feats.push([`s|${TN[j]}`, r => (T[j][1](r) ? 1 : 0) * Math.log2(sizeFn(r))]); feats.push(['main s', r => Math.log2(sizeFn(r))]);
  const m = feols(a, feats, [['y', r => Math.log1p(r.r)]], opt); const tab = FOCAL.map(j => ({ n: TN[j], e: m.res.y.c(`s|${TN[j]}`) })); const ad = holm(tab.map(t => t.e.p)); return { N: m.N, G: m.G, tab: Object.fromEntries(tab.map((t, i) => [t.n, { ratio: triM(t.e), adj: ad[i] }])) }; }
function clusterModel(rows, gfn, levels) { const feats = [...T]; for (const L of levels) for (const j of FOCAL) feats.push([`g${L}|${TN[j]}`, r => gfn(r) === L && T[j][1](r)]); for (const L of levels) feats.push([`main g${L}`, r => gfn(r) === L]); const m = feols(rows, feats, [['y', r => Math.log1p(r.r)]], { cluster: r => r.cid }); const tab = FOCAL.map(j => ({ n: TN[j], e: m.res.y.c(`g2|${TN[j]}`) })); const ad = holm(tab.map(t => t.e.p)); return Object.fromEntries(tab.map((t, i) => [t.n, { ratio: triM(t.e), adj: ad[i] }])); }
X5.cont = { cfc: contModel(MODELS.cfc[0], r => r.cfc), fc: contModel(MODELS.fc[0], r => r.fc), prior: contModel(MODELS.prior[0], r => r.P.prior) };
X5.clusterCo = { cfc: clusterModel(...MODELS.cfc), fc: clusterModel(...MODELS.fc), prior: clusterModel(...MODELS.prior) };
say('APP5 per doubling: cfc celebratory', JSON.stringify(X5.cont.cfc.tab['topic: celebratory']), 'N', X5.cont.cfc.N, '| fc tags', JSON.stringify(X5.cont.fc.tab['tags a person']), '| prior tags', JSON.stringify(X5.cont.prior.tab['tags a person']), 'N', X5.cont.prior.N, 'G', X5.cont.prior.G);
say('APP5 cluster by company: cfc celebratory', JSON.stringify(X5.clusterCo.cfc['topic: celebratory']), '| fc tags', JSON.stringify(X5.clusterCo.fc['tags a person']), '| prior tags', JSON.stringify(X5.clusterCo.prior['tags a person']));
X5.splitsAll = {};
for (const k of ['fc', 'prior', 'cfc', 'role']) for (const [name, f] of [['half0', r => r.half === 0], ['half1', r => r.half === 1], ['2025', r => r.yr === 2025], ['2026', r => r.yr === 2026]]) { const [rows, g, lv] = MODELS[k]; const m = groupModel(rows.filter(f), g, lv); X5.splitsAll[k + '.' + name] = { N: m.N, G: m.G, tab: Object.fromEntries(m.tab.map(t => [t.n, { ratio: triM(t.ratio), adj: t.adj }])) }; }
X5.mix = {};
for (const [k, gf, rowsK] of [['fc', r => third(r.fc, fcCut), MODELS.fc[0]], ['prior', r => third(r.P.prior, prCut), MODELS.prior[0]]]) { const ps = rowsK.filter(r => r.cat === 'personal_story'); X5.mix[k] = [0, 2].map(g => { const a = ps.filter(r => gf(r) === g); const b = a.filter(r => r.hasRB && sumT(r) === r.r); return { comments: 100 * a.reduce((s, r) => s + r.c, 0) / a.reduce((s, r) => s + r.r, 0), nC: [a.length, nPeople(a)], loveSupport: 100 * b.reduce((s, r) => s + tv(r, 'love') + tv(r, 'support'), 0) / b.reduce((s, r) => s + r.r, 0), nLS: [b.length, nPeople(b)], excluded: a.length - b.length }; }); }
say('APP5 mix', JSON.stringify(X5.mix));
fs.writeFileSync(HERE + '/out/replicate.json', JSON.stringify(OUT, null, 1));
say('\ndone in s', (Date.now() - t0) / 1000);

// ================================================================== optional: person bootstrap of the two raw-count ratios quoted in RQ4 (BOOT=300 node replicate.mjs)
if (process.env.BOOT) { const Bn = +process.env.BOOT, R = xorshift(4242), ids = [...byP.keys()], js = TN.indexOf('topic: personal_story'), jq = TN.indexOf('ends with ?'); const d1 = [], d2 = []; let fail = 0;
  for (let b = 0; b < Bn; b++) { const rows = []; for (let i = 0; i < ids.length; i++) { const g = byP.get(ids[Math.floor(R() * ids.length)]); for (const r of g) rows.push({ ...r, pid: 'b' + i }); }
    try { const fr = fepois(rows, T, r => r.r), fs_ = fepois(rows, T, r => r.s), fc = fepois(rows, T, r => r.c); d1.push(Math.exp(fs_.b[js] - fr.b[js])); d2.push(Math.exp(fc.b[jq] - fr.b[jq])); } catch (e) { fail++; } }
  const o = { B: Bn, failed: fail, story_reposts_over_reactions: [quant(d1, 0.025), quant(d1, 0.5), quant(d1, 0.975)], question_comments_over_reactions: [quant(d2, 0.025), quant(d2, 0.5), quant(d2, 0.975)] };
  fs.writeFileSync(HERE + '/out/boot.json', JSON.stringify(o, null, 1)); say('BOOT', JSON.stringify(o)); }

// ================================================================== optional: does the log(1+count) comparison reject when a common factor holds exactly? (SIM=1 node replicate.mjs)
// Fake trait on the real posts: a random half keeps its counts, the other half has reactions, comments and reposts thinned by fair coin flips.
// By construction the fake trait multiplies all three expected counts by exactly 2.
if (process.env.SIM) { const res = []; for (const seed of [777, 778, 779]) { const R = xorshift(seed); const thin = n => { let k = 0; for (let i = 0; i < n; i++) if (R() < 0.5) k++; return k; };
    const D2 = D.map(r => { const z = R() < 0.5; return { pid: r.pid, mo: r.mo, z, r: z ? r.r : thin(r.r), c: z ? r.c : thin(r.c), s: z ? r.s : thin(r.s) }; }); const F = [['fake trait', r => r.z]];
    const m = feols(D2, F, [['r', L1('r')], ['c', L1('c')], ['s', L1('s')], ['c_r', r => Math.log1p(r.c) - Math.log1p(r.r)], ['s_r', r => Math.log1p(r.s) - Math.log1p(r.r)]]); const g = k => m.res[k].c('fake trait');
    const pr = fepois(D2, F, r => r.r), pc = fepois(D2, F, r => r.c), ps_ = fepois(D2, F, r => r.s); const cr = pairedPois(pc, pr, 0), sr = pairedPois(ps_, pr, 0);
    const o = { seed, log: { r: triM(g('r')), c: triM(g('c')), s: triM(g('s')), c_over_r: triM(g('c_r')), c_over_r_z: g('c_r').z, s_over_r: triM(g('s_r')), s_over_r_z: g('s_r').z }, poisson: { r: Math.exp(pr.b[0]), c: Math.exp(pc.b[0]), s: Math.exp(ps_.b[0]), c_over_r: [cr.mult, cr.mlo, cr.mhi], c_over_r_p: cr.p, s_over_r: [sr.mult, sr.mlo, sr.mhi], s_over_r_p: sr.p } };
    { const big2 = D2.filter(r => r.r >= 10); const mr = feols(big2, F, [['c100', r => 100 * r.c / r.r], ['s100', r => 100 * r.s / r.r]]); o.rates = { n: big2.length, c100: triL(mr.res.c100.c('fake trait')), s100: triL(mr.res.s100.c('fake trait')) }; say(`SIM seed ${seed}: rates among 10+ reactions (n ${big2.length}): comments per 100 ${lci(mr.res.c100.c('fake trait'))} | reposts per 100 ${lci(mr.res.s100.c('fake trait'))}`); }
    res.push(o);
    say(`SIM seed ${seed}: log(1+count) multipliers r ${g('r').mult.toFixed(3)} c ${g('c').mult.toFixed(3)} s ${g('s').mult.toFixed(3)} | c/r ${mci(g('c_r'))} z ${g('c_r').z.toFixed(1)} | s/r ${mci(g('s_r'))} z ${g('s_r').z.toFixed(1)} || Poisson r ${o.poisson.r.toFixed(3)} c ${o.poisson.c.toFixed(3)} s ${o.poisson.s.toFixed(3)} | c/r ${mci(cr)} p ${cr.p.toFixed(3)} | s/r ${mci(sr)} p ${sr.p.toFixed(3)}`); }
  fs.writeFileSync(HERE + '/out/sim.json', JSON.stringify(res, null, 1)); }
