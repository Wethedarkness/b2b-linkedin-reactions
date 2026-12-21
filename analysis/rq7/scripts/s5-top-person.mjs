// RQ7 EXPLORATORY (added after the plan): does it matter WHO the nearby teammate is, or who the focal person is?
// Top person = the locked-sample person with the highest typical post (geometric mean of 1+reactions) at a company with 3+ locked-sample people.
// node scripts/s5-top-person.mjs -> out/s5-top-person.txt, out/s5-top-person.numbers.json
import { build, fe, traits, L1, logger, fx3, np, nco, D1 } from './util.mjs';
const { ALL, byC, F, S } = build();
const { log, num, raw, save } = logger('s5-top-person');
const P = new Map(); for (const r of F) { let o = P.get(r.pid); if (!o) P.set(r.pid, o = { n: 0, sl: 0, c: new Map() }); o.n++; o.sl += Math.log1p(r.r); o.c.set(r.cid, (o.c.get(r.cid) || 0) + 1); }
const C = new Map(); for (const [pid, o] of P) { o.gm = Math.exp(o.sl / o.n); o.cid = [...o.c.entries()].sort((a, b) => b[1] - a[1])[0][0]; let a = C.get(o.cid); if (!a) C.set(o.cid, a = []); a.push({ pid, gm: o.gm }); }
const top = new Map(); for (const [cid, a] of C) if (a.length >= 3) top.set(cid, a.sort((x, y) => y.gm - x.gm)[0].pid);
// for each row: did the company's top person post an original within 24h (and is that someone else)? did another (non-top) teammate?
for (const c of byC.values()) { const tp = top.get(c[0].cid); for (let i = 0; i < c.length; i++) { const r = c[i]; r.topNear = false; r.otherNear = false;
  for (let j = i - 1; j >= 0 && r.t - c[j].t < D1; j--) { const x = c[j]; if (x.pid === r.pid || x.rep) continue; if (x.pid === tp) r.topNear = true; else r.otherNear = true; }
  for (let j = i + 1; j < c.length && c[j].t - r.t < D1; j++) { const x = c[j]; if (x.pid === r.pid || x.rep) continue; if (x.pid === tp) r.topNear = true; else r.otherNear = true; } } }
const T = S.filter(r => top.has(r.cid)); const isTop = r => top.get(r.cid) === r.pid; const mn = Math.min;
const own = ['own original within 24h', r => mn(r.oPO, r.oNO) < D1], oq = ['own quote repost within 24h', r => mn(r.oPQ, r.oNQ) < D1], mq = ['teammate quote repost within 24h', r => mn(r.mPQ, r.mNQ) < D1];
const CT = traits({ time: true }); const base = { fe: [r => r.pid, r => r.mo], cluster: r => r.cid };
log(`RQ7 top person vs other teammates (EXPLORATORY). Run ${new Date().toISOString()}. Companies with 3+ locked-sample people: ${top.size}. Focal posts there: ${T.length} (${T.filter(isTop).length} by the top person, ${T.filter(r => !isTop(r)).length} by others), people ${np(T)}.`);
const pct = (A, f) => (100 * A.filter(f).length / A.length).toFixed(1) + '%';
{ const A = T.filter(r => !isTop(r)); const X = [own, ["the company's TOP person posted an original within 24h", r => r.topNear], ['another teammate (not the top person) posted an original within 24h', r => r.otherNear], oq, mq];
  const m = fe(A, [...X, ...CT], [['reactions', L1]], base); const c = m.res.reactions.coef;
  log(`OTHERS' posts | ${X[1][0]}: ${fx3(c[X[1][0]])} | flag on for ${pct(A, X[1][1])} | N=${m.N}, people=${np(A)}, companies=${m.G}`); num('others_topnear', "a colleague's post when the company's top person posted an original within 24h", c[X[1][0]], m.N, np(A));
  log(`OTHERS' posts | ${X[2][0]}: ${fx3(c[X[2][0]])} | flag on for ${pct(A, X[2][1])}`); num('others_othernear', "a colleague's post when another non-top teammate posted an original within 24h", c[X[2][0]], m.N, np(A));
  log(`OTHERS' posts | ${own[0]}: ${fx3(c[own[0]])}`); num('others_own', "a colleague's post when they posted another original within 24h", c[own[0]], m.N, np(A)); }
{ const A = T.filter(isTop); const X = [own, ['any teammate posted an original within 24h', r => r.otherNear], oq, mq];
  const m = fe(A, [...X, ...CT], [['reactions', L1]], base); const c = m.res.reactions.coef;
  log(`TOP PERSON's posts | ${X[1][0]}: ${fx3(c[X[1][0]])} | flag on for ${pct(A, X[1][1])} | N=${m.N}, people=${np(A)}, companies=${m.G}`); num('top_matenear', "the top person's post when any teammate posted an original within 24h", c[X[1][0]], m.N, np(A));
  log(`TOP PERSON's posts | ${own[0]}: ${fx3(c[own[0]])}`); num('top_own', "the top person's post when they posted another original within 24h", c[own[0]], m.N, np(A)); }
// teammates counted only if they are themselves in the locked sample (10+ posts)
{ const inS = new Set(P.keys()); for (const c of byC.values()) for (let i = 0; i < c.length; i++) { const r = c[i]; r.lockedNear = false; r.thinNear = false;
    for (let j = i - 1; j >= 0 && r.t - c[j].t < D1; j--) { const x = c[j]; if (x.pid === r.pid || x.rep) continue; if (inS.has(x.pid)) r.lockedNear = true; else r.thinNear = true; }
    for (let j = i + 1; j < c.length && c[j].t - r.t < D1; j++) { const x = c[j]; if (x.pid === r.pid || x.rep) continue; if (inS.has(x.pid)) r.lockedNear = true; else r.thinNear = true; } }
  const X = [own, ['a teammate WITH 10+ sample posts posted an original within 24h', r => r.lockedNear], ['a teammate with FEWER than 10 sample posts posted an original within 24h', r => r.thinNear], oq, mq];
  const m = fe(S, [...X, ...CT], [['reactions', L1]], base); const c = m.res.reactions.coef;
  log(`ALL focal posts | ${X[1][0]}: ${fx3(c[X[1][0]])} | flag on for ${pct(S, X[1][1])} | N=${m.N}`); num('mate_locked', 'teammate with 10+ sample posts posted an original within 24h', c[X[1][0]], m.N, np(S));
  log(`ALL focal posts | ${X[2][0]}: ${fx3(c[X[2][0]])} | flag on for ${pct(S, X[2][1])}`); num('mate_thin', 'teammate with fewer than 10 sample posts posted an original within 24h', c[X[2][0]], m.N, np(S)); }
save();
