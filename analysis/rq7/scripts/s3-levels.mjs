// RQ7 context: how far apart are people at the same company, and how much of a team is tracked? Descriptive only.
// Intervals for the medians: percentile bootstrap, resampling companies 10,000 times with a fixed seed (added after the initial analysis).
// node scripts/s3-levels.mjs -> out/s3-levels.txt, out/s3-levels.numbers.json
import { build, logger, np, nco } from './util.mjs';
import { median, quantile, rng } from '../../lib.mjs';
const { ALL, byC, F } = build();
const { log, raw, save } = logger('s3-levels');
const boot = (arr, seed = 7, B = 10000) => { const R = rng(seed), n = arr.length, out = []; for (let b = 0; b < B; b++) { const s = new Array(n); for (let i = 0; i < n; i++) s[i] = arr[Math.floor(R() * n)]; s.sort((x, y) => x - y); out.push(n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2); } out.sort((x, y) => x - y); return [out[Math.floor(0.025 * B)], out[Math.floor(0.975 * B)]]; };
const mci = a => { const [lo, hi] = boot(a); return { v: median(a), lo, hi, s: `${median(a).toFixed(3)} [${lo.toFixed(3)}, ${hi.toFixed(3)}]` }; };
log(`RQ7 levels and coverage. Run ${new Date().toISOString()}. Locked sample: ${F.length} posts, ${np(F)} people, ${nco(F)} companies. Brackets are 95% percentile-bootstrap intervals for the median (companies resampled 10,000 times, seed 7).`);
// a person's typical post = geometric mean of 1+reactions over their locked-sample posts; a person is assigned to the company where most of those posts are
const P = new Map(); for (const r of F) { let o = P.get(r.pid); if (!o) P.set(r.pid, o = { pid: r.pid, n: 0, sl: 0, R: 0, c: new Map() }); o.n++; o.sl += Math.log1p(r.r); o.R += r.r; o.c.set(r.cid, (o.c.get(r.cid) || 0) + 1); }
const C = new Map(); for (const o of P.values()) { o.gm = Math.exp(o.sl / o.n); o.cid = [...o.c.entries()].sort((a, b) => b[1] - a[1])[0][0]; let a = C.get(o.cid); if (!a) C.set(o.cid, a = []); a.push(o); }
for (const k of [2, 3, 5]) { const T = [...C.values()].filter(a => a.length >= k); const rMed = [], rSecond = [], shTop = [], shPosts = [];
  for (const a of T) { const s = [...a].sort((x, y) => y.gm - x.gm); const others = s.slice(1).map(o => o.gm); rMed.push(median(others) / s[0].gm); rSecond.push(s[1].gm / s[0].gm);
    const tot = a.reduce((x, o) => x + o.R, 0); shTop.push(Math.max(...a.map(o => o.R)) / tot); const np_ = a.reduce((x, o) => x + o.n, 0); shPosts.push(Math.max(...a.map(o => o.n)) / np_); }
  const nP = T.reduce((x, a) => x + a.length, 0); log(`-- companies with ${k}+ people in the locked sample: ${T.length} companies, ${nP} people`);
  { const m = mci(rMed); log(`LEVEL ${k}+ | typical post (geometric mean of 1+reactions) of the median OTHER person divided by that of the person with the highest typical post, median across ${T.length} companies: ${m.s}`); raw(`lvl_med_${k}`, `typical post of the median other person relative to the person with the highest typical post, companies with ${k}+ sample people (median, bootstrap interval)`, m.v, null, nP, { lo: m.lo, hi: m.hi, companies: T.length }); }
  { const m = mci(rSecond); log(`LEVEL ${k}+ | typical post of the SECOND person divided by the top person's, median across ${T.length} companies: ${m.s}`); raw(`lvl_second_${k}`, `typical post of the second person relative to the top person, companies with ${k}+ sample people`, m.v, null, nP, { lo: m.lo, hi: m.hi, companies: T.length }); }
  { const m = mci(shTop); log(`LEVEL ${k}+ | share of the company's sample reactions that came from the person with the most reactions, median across ${T.length} companies: ${m.s}`); raw(`share_top_${k}`, `share of sample reactions from the person with the most reactions, companies with ${k}+ sample people (median, bootstrap interval)`, m.v, null, nP, { lo: m.lo, hi: m.hi, companies: T.length }); }
  { const m = mci(shPosts); log(`LEVEL ${k}+ | share of the company's sample posts written by its most frequent poster, median across ${T.length} companies: ${m.s}`); } }
// coverage: tracked people with any own post vs the company's employee count
{ const rows = []; for (const [cid, c] of byC) { const emp = c.find(r => r.emp != null)?.emp; if (emp > 0) rows.push({ cid, team: c[0].teamN, emp }); }
  const m = mci(rows.map(o => o.team / o.emp)); log(`COVERAGE | tracked people with any own post divided by the employee count, median across ${rows.length} companies with an employee count (of ${byC.size}): ${m.s}`);
  raw('coverage_ratio', 'tracked people with any own post divided by the employee count, median across companies (bootstrap interval)', m.v, null, null, { lo: m.lo, hi: m.hi, companies: rows.length });
  const tn = [...byC.values()].map(c => c[0].teamN); log(`TEAM | tracked people with any own post per company, median across ${byC.size} companies: ${median(tn)} (middle half ${quantile(tn, 0.25)} to ${quantile(tn, 0.75)})`); raw('team_median', 'tracked people with any own post per company, median', median(tn), null, np(ALL), { companies: byC.size }); }
{ const ks = []; for (const c of byC.values()) for (const o of c.perWk.values()) if (o.rows.length) ks.push(o.orig.size); log(`COMPANY-WEEKS with a tracked original: ${ks.length} | people posting that week: 1 = ${(100 * ks.filter(k => k === 1).length / ks.length).toFixed(1)}%, 2 = ${(100 * ks.filter(k => k === 2).length / ks.length).toFixed(1)}%, 3+ = ${(100 * ks.filter(k => k >= 3).length / ks.length).toFixed(1)}%`);
  raw('cw_one_person_share', 'share of company-weeks with a tracked original in which only one person posted (percent)', 100 * ks.filter(k => k === 1).length / ks.length, null, null, { company_weeks: ks.length }); }
save();
