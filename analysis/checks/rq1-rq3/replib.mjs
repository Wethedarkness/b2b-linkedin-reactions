// Independent replication library. Does NOT import ../../lib.mjs or anything in rq1/ or rq3/.
import fs from 'node:fs';
import path from 'node:path';
const DATA = (process.env.B2B_DATA_DIR || new URL('../../../data', import.meta.url).pathname) + '/bench-own.jsonl';
export const OCC = new Set(['celebratory', 'event', 'hiring', 'personal_story', 'company_update']);
export const TOPICS8 = ['personal_story', 'celebratory', 'hiring', 'event', 'company_update', 'product_update', 'customer_highlight', 'meme'];
export const FMT5 = ['1-2 images', '3+ images', 'video', 'PDF document', 'link card'];
function formatOf(r) {
  if (r.vid || r.mt === 'video') return 'video';
  if (r.doc || r.mt === 'document') return 'PDF document';
  if (r.ni >= 3 || r.mt === 'carousel') return '3+ images';
  if (r.ni >= 1 || r.mt === 'image') return '1-2 images';
  if (r.art) return 'link card';
  return 'text only';
}
export function load() {
  const txt = fs.readFileSync(DATA, 'utf8');
  const kept = []; const st = { raw: 0, rep: 0, young: 0, fewPosts: 0 };
  let a = 0;
  while (a < txt.length) {
    let b = txt.indexOf('\n', a); if (b < 0) b = txt.length;
    if (b > a) {
      const r = JSON.parse(txt.slice(a, b)); st.raw++;
      if (r.rep === true) st.rep++;
      else if (r.age < 14) st.young++;
      else kept.push(r);
    }
    a = b + 1;
  }
  const n = new Map(); for (const r of kept) n.set(r.pid, (n.get(r.pid) || 0) + 1);
  const rows = kept.filter(r => n.get(r.pid) >= 10); st.fewPosts = kept.length - rows.length;
  for (const r of rows) {
    r.fmt = formatOf(r);
    const d = new Date(r.t * 1000); r.mo = d.getUTCFullYear() * 12 + d.getUTCMonth(); r.yr = d.getUTCFullYear();
    r.lb = r.len < 300 ? '<300' : r.len < 800 ? '300-799' : r.len < 1500 ? '800-1499' : '1500+';
    r.hb = r.hr < 6 ? '0-5' : r.hr < 9 ? '6-8' : r.hr < 12 ? '9-11' : r.hr < 15 ? '12-14' : r.hr < 18 ? '15-17' : '18-23';
    r.linkText = !!r.url && r.fmt !== 'link card';
    r.occ = OCC.has(r.cat);
    r.y = Math.log(1 + r.r);
  }
  return { rows, st };
}
export function featList({ format = true, topic = true, length = true, flags = true, tags = true, time = false } = {}) {
  const F = [];
  if (format) for (const v of FMT5) F.push(['fmt:' + v, r => r.fmt === v]);
  if (topic) for (const v of TOPICS8) F.push(['topic:' + v, r => r.cat === v]);
  if (length) for (const v of ['300-799', '800-1499', '1500+']) F.push(['len:' + v, r => r.lb === v]);
  if (flags) F.push(['q', r => !!r.q], ['hash', r => !!r.hash], ['linkText', r => r.linkText]);
  if (tags) F.push(['tagP', r => r.nm > 0], ['tagC', r => r.nc > 0]);
  if (time) {
    for (const v of ['Mon', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) F.push(['wd:' + v, r => r.wd === v]);
    for (const v of ['0-5', '6-8', '12-14', '15-17', '18-23']) F.push(['hb:' + v, r => r.hb === v]);
  }
  return F;
}
// own seeded generator (sfc32)
export function makeRng(seed) {
  let a = (0x9E3779B9 ^ seed) | 0, b = 0x243F6A88 | 0, c = 0xB7E15162 | 0, d = (seed | 0) || 1;
  const f = () => { const t = (((a + b) | 0) + d) | 0; d = (d + 1) | 0; a = b ^ (b >>> 9); b = (c + (c << 3)) | 0; c = (c << 21) | (c >>> 11); c = (c + t) | 0; return (t >>> 0) / 4294967296; };
  for (let i = 0; i < 20; i++) f();
  return f;
}
export function quant(sorted, p) { const t = p * (sorted.length - 1), l = Math.floor(t), h = Math.ceil(t); return sorted[l] + (sorted[h] - sorted[l]) * (t - l); }
// Cholesky solver with collinearity guard (a collinear column gets coefficient 0)
function cholesky(A) {
  const K = A.length, L = Array.from({ length: K }, () => new Float64Array(K)); const dead = new Uint8Array(K);
  for (let j = 0; j < K; j++) {
    let s = A[j][j]; for (let l = 0; l < j; l++) s -= L[j][l] * L[j][l];
    if (!(s > 1e-9 * Math.max(1, A[j][j]))) { dead[j] = 1; L[j][j] = 1; continue; }
    L[j][j] = Math.sqrt(s);
    for (let i = j + 1; i < K; i++) { let v = A[i][j]; for (let l = 0; l < j; l++) v -= L[i][l] * L[j][l]; L[i][j] = v / L[j][j]; }
  }
  const solve = rhs => {
    const z = new Float64Array(K);
    for (let i = 0; i < K; i++) { if (dead[i]) { z[i] = 0; continue; } let v = rhs[i]; for (let l = 0; l < i; l++) v -= L[i][l] * z[l]; z[i] = v / L[i][i]; }
    const x = new Float64Array(K);
    for (let i = K - 1; i >= 0; i--) { if (dead[i]) { x[i] = 0; continue; } let v = z[i]; for (let l = i + 1; l < K; l++) v -= L[l][i] * x[l]; x[i] = v / L[i][i]; }
    return x;
  };
  return { solve, dead };
}
function gram(X, y) {
  const K = X.length, N = y.length; const A = Array.from({ length: K }, () => new Float64Array(K)); const g = new Float64Array(K);
  for (let a = 0; a < K; a++) { const va = X[a]; for (let b = a; b < K; b++) { const vb = X[b]; let s = 0; for (let i = 0; i < N; i++) s += va[i] * vb[i]; A[a][b] = s; A[b][a] = s; } let s = 0; for (let i = 0; i < N; i++) s += va[i] * y[i]; g[a] = s; }
  return { A, g };
}
/** OLS with absorbed group effects (one or two sets) and intervals clustered by person. Own implementation. */
export function olsfe(rows, feats, { fe = [r => r.pid, r => r.mo], cluster = r => r.pid, yfn = r => r.y } = {}) {
  const N = rows.length;
  const code = f => { const m = new Map(); const ix = new Int32Array(N); for (let i = 0; i < N; i++) { const k = f(rows[i]); let v = m.get(k); if (v === undefined) { v = m.size; m.set(k, v); } ix[i] = v; } const c = new Float64Array(m.size); for (let i = 0; i < N; i++) c[ix[i]]++; return { ix, n: m.size, c }; };
  const groups = fe.map(code), cl = code(cluster);
  let maxIt = 0;
  const absorb = v => {
    for (let it = 1; it <= 20000; it++) {
      let big = 0;
      for (const { ix, n, c } of groups) { const s = new Float64Array(n); for (let i = 0; i < N; i++) s[ix[i]] += v[i]; for (let j = 0; j < n; j++) { s[j] /= c[j]; const a = Math.abs(s[j]); if (a > big) big = a; } for (let i = 0; i < N; i++) v[i] -= s[ix[i]]; }
      if (groups.length === 1 || big < 1e-11) { if (it > maxIt) maxIt = it; return v; }
    }
    throw new Error('absorb did not converge');
  };
  let cols = feats.map(([name, f]) => ({ name, v: Float64Array.from(rows, r => (f(r) ? 1 : 0)) }));
  cols = cols.filter(c => { let s = 0; for (const x of c.v) s += x; return s > 0 && s < N; });
  for (const c of cols) absorb(c.v);
  const y = absorb(Float64Array.from(rows, yfn));
  const K = cols.length, X = cols.map(c => c.v);
  const { A, g } = gram(X, y); const ch = cholesky(A); const beta = ch.solve(g);
  const u = new Float64Array(N); let rss = 0, tss = 0;
  for (let i = 0; i < N; i++) { let f = 0; for (let j = 0; j < K; j++) f += X[j][i] * beta[j]; u[i] = y[i] - f; rss += u[i] * u[i]; tss += y[i] * y[i]; }
  const G = cl.n; const S = Array.from({ length: G }, () => new Float64Array(K));
  for (let j = 0; j < K; j++) { const v = X[j]; for (let i = 0; i < N; i++) S[cl.ix[i]][j] += v[i] * u[i]; }
  const adj = Math.sqrt(G / (G - 1) * (N - 1) / (N - K));
  const infl = cols.map(() => new Float64Array(G));
  for (let gI = 0; gI < G; gI++) { const x = ch.solve(S[gI]); for (let j = 0; j < K; j++) infl[j][gI] = x[j] * adj; }
  const coef = {}, IF = {};
  cols.forEach((c, j) => { let s = 0; for (const x of infl[j]) s += x * x; const se = Math.sqrt(s); const b = beta[j]; coef[c.name] = { b, se, mult: Math.exp(b), lo: Math.exp(b - 1.96 * se), hi: Math.exp(b + 1.96 * se), dead: !!ch.dead[j] }; IF[c.name] = infl[j]; });
  return { N, G, K, coef, IF, r2within: 1 - rss / tss, maxIt, people: new Set(rows.map(r => r.pid)).size };
}
/** Explicit least squares for prediction: month dummies + features (+ exact author means). Returns predictor and training residuals. */
export function fitPredict(train, feats, { person = false, month = true, key = null } = {}) {
  const gkey = key ?? (person ? (r => r.pid) : (() => '*'));
  const N = train.length;
  const months = month ? [...new Set(train.map(r => r.mo))].sort((a, b) => a - b) : [];
  const mPos = new Map(months.map((m, i) => [m, i]));
  const defs = [];
  for (let i = 1; i < months.length; i++) { const m = months[i]; defs.push(r => (r.mo === m ? 1 : 0)); }
  const nM = defs.length;
  for (const [, f] of feats) defs.push(r => (f(r) ? 1 : 0));
  const K = defs.length;
  const X = defs.map(f => Float64Array.from(train, f)); const y = Float64Array.from(train, r => r.y);
  const gm = new Map(); const gi = new Int32Array(N);
  for (let i = 0; i < N; i++) { const k = gkey(train[i]); let v = gm.get(k); if (v === undefined) { v = gm.size; gm.set(k, v); } gi[i] = v; }
  const G = gm.size; const cnt = new Float64Array(G); for (let i = 0; i < N; i++) cnt[gi[i]]++;
  const means = v => { const s = new Float64Array(G); for (let i = 0; i < N; i++) s[gi[i]] += v[i]; for (let k = 0; k < G; k++) s[k] /= cnt[k]; return s; };
  const xm = X.map(means), ym = means(y);
  const Xd = X.map((v, j) => { const o = new Float64Array(N), m = xm[j]; for (let i = 0; i < N; i++) o[i] = v[i] - m[gi[i]]; return o; });
  const yd = new Float64Array(N); for (let i = 0; i < N; i++) yd[i] = y[i] - ym[gi[i]];
  const { A, g } = gram(Xd, yd); const ch = cholesky(A); const b = K ? ch.solve(g) : new Float64Array(0);
  const alpha = new Float64Array(G); for (let k = 0; k < G; k++) { let a = ym[k]; for (let j = 0; j < K; j++) a -= xm[j][k] * b[j]; alpha[k] = a; }
  let avgM = 0; for (let j = 0; j < nM; j++) { let c = 0; for (let i = 0; i < N; i++) c += X[j][i]; avgM += c * b[j] / N; }
  const resid = new Float64Array(N); for (let i = 0; i < N; i++) { let f = 0; for (let j = 0; j < K; j++) f += Xd[j][i] * b[j]; resid[i] = yd[i] - f; }
  let pooled = 0; { let sy = 0; for (let i = 0; i < N; i++) sy += y[i]; pooled = sy / N; for (let j = 0; j < K; j++) { let c = 0; for (let i = 0; i < N; i++) c += X[j][i]; pooled -= (c / N) * b[j]; } }
  const pred = r => { const k = gm.get(gkey(r)); let f = k === undefined ? pooled : alpha[k]; if (month) { const p = mPos.get(r.mo); if (p === undefined) f += avgM; else if (p > 0) f += b[p - 1]; } for (let j = nM; j < K; j++) if (defs[j](r)) f += b[j]; return f; };
  return { pred, b, resid, nM, dead: [...ch.dead].reduce((s, x) => s + x, 0), months };
}
export const pct = (a, p) => quant([...a].sort((x, y) => x - y), p);
