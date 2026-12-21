// RQ3 replication. Own loader, own estimator, own matching. No imports from lib.mjs, rq1/ or rq3/.
import { load, featList, olsfe, makeRng, pct, OCC, TOPICS8 } from './replib.mjs';
const { rows } = load();
const N = rows.length; const nP = a => new Set(a.map(r => r.pid)).size;
const fx = c => `${c.mult.toFixed(3)} [${c.lo.toFixed(3)}, ${c.hi.toFixed(3)}]`;
console.log('posts', N, 'people', nP(rows), 'rows with an empty topic label', rows.filter(r => !r.cat).length);

// ---------- (a) occasion share by format, intervals clustered by author (linearised ratio)
console.log('\n(a) share with an occasion label, by format');
const share = (a, f) => { const n = a.length, p = a.filter(f).length / n; const s = new Map(); for (const r of a) s.set(r.pid, (s.get(r.pid) || 0) + (f(r) ? 1 : 0) - p); const G = s.size; let q = 0; for (const v of s.values()) q += v * v; const se = Math.sqrt(q * G / (G - 1)) / n; return { n, G, p: 100 * p, lo: 100 * (p - 1.96 * se), hi: 100 * (p + 1.96 * se) }; };
for (const f of ['text only', '1-2 images', '3+ images', 'video', 'PDF document', 'link card']) {
  const a = rows.filter(r => r.fmt === f); const o = share(a, r => r.occ), tp = share(a, r => r.nm > 0), tc = share(a, r => r.nc > 0), ev = share(a, r => r.cat === 'event');
  console.log('  ' + f.padEnd(13), 'posts', String(o.n).padStart(6), 'people', String(o.G).padStart(5), 'occasion', o.p.toFixed(2), '[' + o.lo.toFixed(2) + ', ' + o.hi.toFixed(2) + ']', '| tags person', tp.p.toFixed(1), '| tags company', tc.p.toFixed(1), '| event', ev.p.toFixed(1), '[' + ev.lo.toFixed(1) + ', ' + ev.hi.toFixed(1) + ']');
}

// ---------- (b) the ladder
console.log('\n(b) ladder (multiplier on 1+reactions vs text only; 95% interval clustered by author)');
const pm = [r => r.pid, r => r.mo];
const steps = [
  ['1 format only', featList({ topic: false, length: false, flags: false, tags: false }), pm],
  ['2 + topic', featList({ length: false, flags: false, tags: false }), pm],
  ['3 + length', featList({ flags: false, tags: false }), pm],
  ['4 + tags, hashtags, links, ?', featList(), pm],
  ['5 author-by-topic + month', featList({ topic: false }), [r => r.pid + '|' + r.cat, r => r.mo]],
  ['6 author-by-topic + author-by-month', featList({ topic: false }), [r => r.pid + '|' + r.cat, r => r.pid + '|' + r.mo]],
  ['7 author-by-month only (step-4 controls)', featList(), [r => r.pid + '|' + r.mo]],
];
const fit = {};
for (const [name, F, fe] of steps) { const m = olsfe(rows, F, { fe }); fit[name[0]] = m; console.log('  ' + name.padEnd(42), '3+ images', fx(m.coef['fmt:3+ images']), '| 1-2 images', fx(m.coef['fmt:1-2 images']), '| video', fx(m.coef['fmt:video']), '| PDF', fx(m.coef['fmt:PDF document']), '| link', fx(m.coef['fmt:link card']), '| K', m.K, 'iters', m.maxIt); }
const ratio = (end, k, removed) => { const b0 = fit['1'].coef[k].b, b1 = fit[end].coef[k].b, r = b1 / b0; const i0 = fit['1'].IF[k], i1 = fit[end].IF[k]; let s = 0; for (let g = 0; g < i0.length; g++) { const d = (i1[g] - r * i0[g]) / b0; s += d * d; } const se = 100 * Math.sqrt(s); const v = 100 * (removed ? 1 - r : r); return `${v.toFixed(1)}% [${(v - 1.96 * se).toFixed(1)}, ${(v + 1.96 * se).toFixed(1)}]`; };
console.log('  share of the step-1 log gap removed by topic: 3+ images', ratio('2', 'fmt:3+ images', true), '| 1-2 images', ratio('2', 'fmt:1-2 images', true));
console.log('  share of the step-1 log gap left at step 6:   3+ images', ratio('6', 'fmt:3+ images', false), '| 1-2 images', ratio('6', 'fmt:1-2 images', false));

// ---------- (c) within topic and non-occasion posts
console.log('\n(c) image gaps within topic (controls: length, flags, tags; author + month)');
for (const t of ['industry_insight', ...TOPICS8]) { const a = rows.filter(r => r.cat === t); const m = olsfe(a, featList({ topic: false })); console.log('  ' + t.padEnd(20), 'posts', String(a.length).padStart(6), 'people', String(nP(a)).padStart(5), '3+ images', m.coef['fmt:3+ images'] ? fx(m.coef['fmt:3+ images']) : '-', '| 1-2 images', fx(m.coef['fmt:1-2 images'])); }
{ const a = rows.filter(r => r.cat && !OCC.has(r.cat)); const m = olsfe(a, featList()); console.log('  ' + 'NON-OCCASION (4)'.padEnd(20), 'posts', String(a.length).padStart(6), 'people', String(nP(a)).padStart(5), '3+ images', fx(m.coef['fmt:3+ images']), '| 1-2 images', fx(m.coef['fmt:1-2 images'])); }
{ const a = rows.filter(r => !OCC.has(r.cat)); const m = olsfe(a, featList()); console.log('  ' + 'same incl. blank row'.padEnd(20), 'posts', String(a.length).padStart(6), 'people', String(nP(a)).padStart(5), '3+ images', fx(m.coef['fmt:3+ images']), '| 1-2 images', fx(m.coef['fmt:1-2 images'])); }

// ---------- (d) text-only topic gaps
{ const a = rows.filter(r => r.fmt === 'text only'); const m = olsfe(a, featList({ format: false })); console.log('\n(d) text-only posts', a.length, 'people', nP(a)); for (const t of ['personal_story', 'celebratory', 'hiring', 'event', 'company_update']) console.log('  ' + t.padEnd(16), fx(m.coef['topic:' + t])); }

// ---------- (e) matched pairs: same person, topic, length band, at most 30 days apart
function matchPairs(isImg, mode) {
  const cells = new Map();
  for (const r of rows) { if (!r.cat) continue; const im = isImg(r), tx = r.fmt === 'text only'; if (!im && !tx) continue; const k = r.pid + '\u0001' + r.cat + '\u0001' + r.lb; let c = cells.get(k); if (!c) cells.set(k, c = { im: [], tx: [] }); (im ? c.im : c.tx).push(r); }
  const W = 30 * 86400, pairs = []; let edgesN = 0;
  for (const c of cells.values()) {
    if (!c.im.length || !c.tx.length) continue;
    if (mode === 'greedy') {
      const e = []; for (const i of c.im) for (const t of c.tx) { const gap = Math.abs(i.t - t.t); if (gap <= W) e.push([gap, i, t]); }
      edgesN += e.length; e.sort((x, y) => x[0] - y[0] || x[1].t - y[1].t || x[2].t - y[2].t || (String(x[1].id) < String(y[1].id) ? -1 : 1));
      const used = new Set(); for (const [gap, i, t] of e) { if (used.has(i.id) || used.has(t.id)) continue; used.add(i.id); used.add(t.id); pairs.push({ i, t, gap }); }
    } else { // chronological: each image post, oldest first, takes its nearest unused text post
      const used = new Set(); for (const i of [...c.im].sort((a, b) => a.t - b.t)) { let best = null, bg = Infinity; for (const t of c.tx) { if (used.has(t.id)) continue; const gap = Math.abs(i.t - t.t); if (gap <= W && gap < bg) { bg = gap; best = t; } } if (best) { used.add(best.id); pairs.push({ i, t: best, gap: bg }); } }
    }
  }
  return { pairs, edgesN };
}
function report(label, isImg, mode) {
  const { pairs, edgesN } = matchPairs(isImg, mode); const ppl = [...new Set(pairs.map(p => p.i.pid))]; const ix = new Map(ppl.map((p, i) => [p, i])); const G = ppl.length;
  const per = ppl.map(() => [0, 0]); let wins = 0, ties = 0; for (const p of pairs) { const w = p.i.r > p.t.r ? 1 : 0; wins += w; ties += p.i.r === p.t.r ? 1 : 0; const a = per[ix.get(p.i.pid)]; a[0]++; a[1] += w; }
  const R = makeRng(555); const d = []; for (let b = 0; b < 2000; b++) { let n = 0, w = 0; for (let i = 0; i < G; i++) { const a = per[Math.floor(R() * G)]; n += a[0]; w += a[1]; } d.push(100 * w / n); }
  const pos = pairs.filter(p => p.t.r > 0); const med = pct(pos.map(p => p.i.r / p.t.r), .5); const medPlus = pct(pairs.map(p => (p.i.r + 1) / (p.t.r + 1)), .5);
  // author-resampled interval for the median ratio
  const byA = new Map(); for (const p of pos) { let a = byA.get(p.i.pid); if (!a) byA.set(p.i.pid, a = []); a.push(p.i.r / p.t.r); } const lists = [...byA.values()]; const R2 = makeRng(556); const dm = []; for (let b = 0; b < 1000; b++) { const v = []; for (let i = 0; i < lists.length; i++) v.push(...lists[Math.floor(R2() * lists.length)]); dm.push(pct(v, .5)); }
  console.log(`  ${label} [${mode}]: pairs ${pairs.length} from ${G} people (candidate edges ${edgesN}); image wins ${wins} = ${(100 * wins / pairs.length).toFixed(2)}% [${pct(d, .025).toFixed(1)}, ${pct(d, .975).toFixed(1)}]; ties ${ties}; median gap days ${(pct(pairs.map(p => p.gap), .5) / 86400).toFixed(1)}; pairs with text>0 ${pos.length} from ${byA.size} people, median ratio ${med.toFixed(3)} [${pct(dm, .025).toFixed(2)}, ${pct(dm, .975).toFixed(2)}]; median (1+img)/(1+text) ${medPlus.toFixed(3)}`);
}
console.log('\n(e) matched pairs');
const anyImg = r => r.fmt === '1-2 images' || r.fmt === '3+ images';
report('1-2 or 3+ images vs text', anyImg, 'greedy'); report('1-2 or 3+ images vs text', anyImg, 'chronological');
report('1-2 images vs text', r => r.fmt === '1-2 images', 'greedy'); report('3+ images vs text', r => r.fmt === '3+ images', 'greedy');
