// RQ7 helpers. Focal posts = the locked sample of ../../lib.mjs loadBench(). Neighbours = every own row (originals and quote reposts, any read age).
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { loadBench, fe, traits, L1, holm, pNorm } from '../../lib.mjs';
export { fe, traits, L1, holm, pNorm, loadBench };
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const OUT = path.join(HERE, '..', 'out');
export const D1 = 86400, H = 3600, INF = 1e12;
export const wk = t => Math.floor((t - 345600) / 604800); // week index, weeks start Monday 00:00 UTC
export const fx3 = c => c ? `${c.mult.toFixed(3)}x [${c.lo.toFixed(3)}, ${c.hi.toFixed(3)}]` : '(dropped)';
const push = (m, k, v) => { let a = m.get(k); if (!a) m.set(k, a = []); a.push(v); };
export const np = T => new Set(T.map(r => r.pid)).size, nco = T => new Set(T.map(r => r.cid)).size;

export function build() {
  const ALL = loadBench({ quotes: true, minAge: -Infinity, minPosts: 0 });
  ALL.sort((a, b) => a.t - b.t || String(a.id).localeCompare(String(b.id)));
  const ok = r => !r.rep && r.age >= 14;
  const cnt = new Map(); for (const r of ALL) if (ok(r)) cnt.set(r.pid, (cnt.get(r.pid) || 0) + 1);
  for (const r of ALL) r.focal = ok(r) && cnt.get(r.pid) >= 10;
  const byP = new Map(), byC = new Map(); for (const r of ALL) { push(byP, r.pid, r); push(byC, r.cid, r); }
  // own neighbours: gap (seconds) to the previous / next own original (oPO, oNO) and own quote repost (oPQ, oNQ), looked up within 7 days
  for (const a of byP.values()) {
    a[0].edge = true; a[a.length - 1].edge = true; const w0 = wk(a[0].t), w1 = wk(a[a.length - 1].t);
    const perWk = new Map(); for (const r of a) if (!r.rep) { const k = wk(r.t); let o = perWk.get(k); if (!o) perWk.set(k, o = { n: 0, young: 0 }); o.n++; if (!(r.age >= 14)) o.young++; }
    for (let i = 0; i < a.length; i++) { const r = a[i]; r.oPO = r.oPQ = r.oNO = r.oNQ = INF; r.oN24 = 0; const w = wk(r.t); r.wkEdge = w === w0 || w === w1;
      const o = perWk.get(w); r.ownWk = o ? o.n : 0; r.ownWkYoung = o ? o.young : 0;
      for (let j = i - 1; j >= 0 && r.t - a[j].t < 7 * D1; j--) { const g = r.t - a[j].t; if (a[j].rep) { if (r.oPQ === INF) r.oPQ = g; } else { if (r.oPO === INF) r.oPO = g; if (g < D1) r.oN24++; } }
      for (let j = i + 1; j < a.length && a[j].t - r.t < 7 * D1; j++) { const g = a[j].t - r.t; if (a[j].rep) { if (r.oNQ === INF) r.oNQ = g; } else { if (r.oNO === INF) r.oNO = g; if (g < D1) r.oN24++; } } }
  }
  // teammate neighbours: other tracked people at the same company, looked up within 4 days
  for (const c of byC.values()) {
    const team = new Set(c.map(r => r.pid)).size;
    const perWk = new Map(); for (const r of c) { const k = wk(r.t); let o = perWk.get(k); if (!o) perWk.set(k, o = { orig: new Map(), q: 0, young: 0, rows: [] }); if (r.rep) o.q++; else { o.orig.set(r.pid, (o.orig.get(r.pid) || 0) + 1); if (!(r.age >= 14)) o.young++; o.rows.push(r); } }
    for (let i = 0; i < c.length; i++) { const r = c[i]; r.mPO = r.mPQ = r.mNO = r.mNQ = INF; r.mN24 = 0; r.teamN = team; const ppl = new Set();
      for (let j = i - 1; j >= 0 && r.t - c[j].t < 4 * D1; j--) { const x = c[j]; if (x.pid === r.pid) continue; const g = r.t - x.t; if (x.rep) { if (r.mPQ === INF) r.mPQ = g; } else { if (r.mPO === INF) r.mPO = g; if (g < D1) { r.mN24++; ppl.add(x.pid); } } }
      for (let j = i + 1; j < c.length && c[j].t - r.t < 4 * D1; j++) { const x = c[j]; if (x.pid === r.pid) continue; const g = x.t - r.t; if (x.rep) { if (r.mNQ === INF) r.mNQ = g; } else { if (r.mNO === INF) r.mNO = g; if (g < D1) { r.mN24++; ppl.add(x.pid); } } }
      r.mP24 = ppl.size; const o = perWk.get(wk(r.t)); let tot = 0; for (const v of o.orig.values()) tot += v;
      r.coWk = tot; r.coWkPeople = o.orig.size; r.ownWkC = o.orig.get(r.pid) || 0; r.coWkQ = o.q; r.coWkYoung = o.young; }
    c.perWk = perWk;
  }
  const F = ALL.filter(r => r.focal); const S = F.filter(r => !r.edge);
  return { ALL, byP, byC, F, S };
}
export function logger(name) {
  const lines = [], nums = [];
  const log = s => { for (const l of String(s).split('\n')) { lines.push(l); console.log(l); } };
  // num() refers to the line that was logged last. Values are stored at full precision; make-tex.mjs rounds once.
  const num = (id, text, c, n_posts, n_people, extra = {}) => { if (!c) return; nums.push({ id, text, value: c.mult, lo: c.lo, hi: c.hi, n_posts, n_people, ...extra, source: `out/${name}.txt:${lines.length}` }); };
  const raw = (id, text, value, n_posts, n_people, extra = {}) => nums.push({ id, text, value, lo: null, hi: null, n_posts, n_people, ...extra, source: `out/${name}.txt:${lines.length}` });
  const save = () => { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, name + '.txt'), lines.join('\n') + '\n'); fs.writeFileSync(path.join(OUT, name + '.numbers.json'), JSON.stringify(nums, null, 1)); };
  return { log, num, raw, save, lines };
}
