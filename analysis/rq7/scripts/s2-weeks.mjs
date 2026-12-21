// RQ7 comparisons 5-6: equal-volume weeks, weekly dose, and weekly totals for people and companies.
// node scripts/s2-weeks.mjs -> out/s2-weeks.txt, out/s2-weeks.numbers.json
import { build, fe, traits, L1, logger, fx3, np, nco, wk } from './util.mjs';
import { monthIdx } from '../../lib.mjs';
const { ALL, byP, byC, F } = build();
const { log, num, raw, save } = logger('s2-weeks');
const CT = traits({ time: true });
const base = { fe: [r => r.pid, r => r.mo], cluster: r => r.cid };
const pct = (T, f) => (100 * T.filter(f).length / T.length).toFixed(1) + '%';
const W = F.filter(r => !r.wkEdge);
log(`RQ7 weekly tests. Run ${new Date().toISOString()}. Weeks start Monday 00:00 UTC. Focal posts outside each person's first and last observed week: ${W.length} posts, ${np(W)} people, ${nco(W)} companies.`);
const contrast = (m, on, a, b) => { const i = m.names.indexOf(a), j = m.names.indexOf(b); const c = m.res[on].coef, V = m.res[on].cov; const d = c[a].b - c[b].b, se = Math.sqrt(V[i][i] + V[j][j] - 2 * V[i][j]); return { b: d, se, z: d / se, mult: Math.exp(d), lo: Math.exp(d - 1.96 * se), hi: Math.exp(d + 1.96 * se) }; };

log('\n== 5. EQUAL-VOLUME WEEKS: company-weeks with one or two tracked originals. Reference = the post was the company\'s only tracked original that week.');
log('   Volume counts every original by every tracked person at the company that week (any read age). Person + month effects, standard traits with weekday and hour, plus a flag for any quote repost at the company that week. Clustered by company.');
const eq = (id, label, T) => { const A = 'two originals that week, both by this person', B = 'two originals that week, the other by a teammate';
  const feats = [[A, r => r.coWk === 2 && r.ownWkC === 2], [B, r => r.coWk === 2 && r.ownWkC === 1], ['quote repost at the company that week', r => r.coWkQ > 0], ...CT];
  const m = fe(T, feats, [['reactions', L1]], { ...base, cov: true }); const c = m.res.reactions.coef; const P = np(T);
  log(`${label}: ${T.length} posts, ${P} people, ${m.G} companies | only post ${T.filter(r => r.coWk === 1).length} | same-person pair posts ${T.filter(r => r.coWk === 2 && r.ownWkC === 2).length} | two-person pair posts ${T.filter(r => r.coWk === 2 && r.ownWkC === 1).length}`);
  log(`EQ ${label} | per post, both by the same person: ${fx3(c[A])}`); num('eq_same' + id, 'two originals in the company-week, both by the same person, per post (' + label + ')', c[A], m.N, P);
  log(`EQ ${label} | per post, the other by a teammate: ${fx3(c[B])}`); num('eq_mate' + id, 'two originals in the company-week, the other by a teammate, per post (' + label + ')', c[B], m.N, P);
  const d = contrast(m, 'reactions', A, B); log(`EQ ${label} | same-person pair relative to two-person pair, per post: ${fx3(d)} (z=${d.z.toFixed(2)})`); num('eq_ratio' + id, 'same-person pair relative to two-person pair, per post (' + label + ')', d, m.N, P); };
const T5 = W.filter(r => r.coWk <= 2); log(`EQ sample: ${T5.length} focal posts in company-weeks with one or two tracked originals, ${np(T5)} people, ${nco(T5)} companies`); raw('n_eq_posts', 'focal posts in company-weeks with one or two tracked originals', T5.length, T5.length, np(T5), { companies: nco(T5) });
eq('', 'all companies', T5); eq('_team2', 'companies with 2+ tracked people', T5.filter(r => r.teamN >= 2)); eq('_h0', 'company half 0', T5.filter(r => r.half === 0)); eq('_h1', 'company half 1', T5.filter(r => r.half === 1));
eq('_nonocc', 'focal posts outside the occasion topics', T5.filter(r => !r.occ));
{ // EXPLORATORY, added after the initial analysis: keep only company-weeks in which every tracked original is itself a sample post
  const cell = r => r.cid + '|' + wk(r.t); const inc = new Map(); for (const r of W) inc.set(cell(r), (inc.get(cell(r)) || 0) + 1);
  const two = new Map(); for (const r of T5) if (r.coWk === 2) { const k = cell(r); if (!two.has(k)) two.set(k, { same: r.ownWkC === 2, n: 0 }); two.get(k).n++; }
  const sameW = [...two.values()].filter(o => o.same), diffW = [...two.values()].filter(o => !o.same);
  log(`EQ eligibility: one-person pair weeks ${sameW.length}, of which only one post is a sample post ${sameW.filter(o => o.n === 1).length} | two-person pair weeks ${diffW.length}, of which only one post is a sample post ${diffW.filter(o => o.n === 1).length}`);
  raw('eq_diff_weeks', 'two-person pair weeks contributing to the equal-volume test', diffW.length, null, null); raw('eq_diff_weeks_one', 'two-person pair weeks in which only one of the two posts is a sample post', diffW.filter(o => o.n === 1).length, null, null);
  eq('_both', 'every tracked original that week is a sample post', T5.filter(r => inc.get(cell(r)) === r.coWk)); }

log('\n== 5c. EXPLORATORY (added after seeing 5): the same two flags on ALL focal posts, so the reference is every other post by the person, including their usual multi-post weeks. This is the baseline the earlier two-writer-week check used (a writer\'s overall past performance).');
{ const A = 'two originals that week, both by this person', B = 'two originals that week, the other by a teammate';
  const feats = [[A, r => r.coWk === 2 && r.ownWkC === 2], [B, r => r.coWk === 2 && r.ownWkC === 1], ['quote repost at the company that week', r => r.coWkQ > 0], ...CT];
  const m = fe(W, feats, [['reactions', L1]], { ...base, cov: true }); const c = m.res.reactions.coef; const d = contrast(m, 'reactions', A, B);
  log(`EQ-ALLREF | per post, both by the same person: ${fx3(c[A])} | N=${m.N}`); num('eqall_same', 'same-person pair per post, reference = all other posts by the person (exploratory)', c[A], m.N, np(W));
  log(`EQ-ALLREF | per post, the other by a teammate: ${fx3(c[B])}`); num('eqall_mate', 'two-person pair per post, reference = all other posts by the person (exploratory)', c[B], m.N, np(W));
  log(`EQ-ALLREF | same-person pair relative to two-person pair, per post: ${fx3(d)}`); num('eqall_ratio', 'same-person pair relative to two-person pair, reference = all other posts (exploratory)', d, m.N, np(W)); }

log('\n== 5b. WEEKLY DOSE, all focal posts: per-post multiplier by how many originals the same person and their teammates posted that week (reference: 1 own, 0 teammate).');
{ const feats = [['own originals that week: 2', r => r.ownWk === 2], ['own originals that week: 3', r => r.ownWk === 3], ['own originals that week: 4-5', r => r.ownWk >= 4 && r.ownWk <= 5], ['own originals that week: 6+', r => r.ownWk >= 6],
    ['teammate originals that week: 1', r => r.coWk - r.ownWkC === 1], ['teammate originals that week: 2-3', r => r.coWk - r.ownWkC >= 2 && r.coWk - r.ownWkC <= 3], ['teammate originals that week: 4-9', r => r.coWk - r.ownWkC >= 4 && r.coWk - r.ownWkC <= 9], ['teammate originals that week: 10+', r => r.coWk - r.ownWkC >= 10],
    ['quote repost at the company that week', r => r.coWkQ > 0], ...CT];
  const run = (id, label, T, opts = {}) => { const m = fe(T, feats, [['reactions', L1]], { ...base, ...opts }); const c = m.res.reactions.coef; const P = np(T); log(`-- ${label}: N=${m.N}, people=${P}, companies=${m.G}`);
    feats.slice(0, 8).forEach(([n, f], j) => { log(`WK ${label} | ${n}: ${fx3(c[n])} | ${pct(T, f)} of posts | N=${m.N}`); num(`wk${id}_${j < 4 ? 'own' : 'mate'}${j % 4}`, n + ' (' + label + ')', c[n], m.N, P); }); };
  run('', 'main', W); run('_h0', 'company half 0', W.filter(r => r.half === 0)); run('_h1', 'company half 1', W.filter(r => r.half === 1)); run('_cm', 'person + company x month effects', W, { fe: [r => r.pid, r => r.cid + '|' + r.mo] }); }

log('\n== 6a. PERSON-WEEK TOTALS: weeks in which every original by the person has a 14+ day count (locked-sample people, first and last observed week dropped). Outcome ln(1 + total reactions that week). Person + month effects, clustered by company. Reference: 1 post that week.');
{ const g = new Map(); for (const r of W) { const k = r.pid + '|' + wk(r.t); let o = g.get(k); if (!o) g.set(k, o = { pid: r.pid, cid: r.cid, w: wk(r.t), k: 0, R: 0, need: r.ownWk, half: r.half }); o.k++; o.R += r.r; }
  const PW = [...g.values()].filter(o => o.k === o.need).map(o => ({ ...o, mo: monthIdx(o.w * 604800 + 345600) }));
  log(`complete person-weeks: ${PW.length} of ${g.size} with a focal post | people ${np(PW)} | by posts that week: 1=${PW.filter(o => o.k === 1).length}, 2=${PW.filter(o => o.k === 2).length}, 3=${PW.filter(o => o.k === 3).length}, 4-5=${PW.filter(o => o.k >= 4 && o.k <= 5).length}, 6+=${PW.filter(o => o.k >= 6).length}`);
  const feats = [['2 posts that week', o => o.k === 2], ['3 posts that week', o => o.k === 3], ['4-5 posts that week', o => o.k >= 4 && o.k <= 5], ['6+ posts that week', o => o.k >= 6]];
  const run = (id, label, T) => { const m = fe(T, feats, [['total', o => Math.log1p(o.R)]], base); const c = m.res.total.coef; feats.forEach(([n], j) => { log(`PW ${label} | weekly total, ${n}: ${fx3(c[n])} | N=${m.N} person-weeks, people=${np(T)}, companies=${m.G}`); num(`pw${id}_${j}`, 'weekly total reactions, ' + n + ' vs 1 post (' + label + ')', c[n], m.N, np(T), { unit: 'person-weeks' }); }); };
  run('', 'main', PW); run('_h0', 'company half 0', PW.filter(o => o.half === 0)); run('_h1', 'company half 1', PW.filter(o => o.half === 1));
  const m = fe(PW.filter(o => o.k >= 1), [['log2 posts that week', o => Math.log2(o.k)]], [['total', o => Math.log1p(o.R)]], base); const c = m.res.total.coef['log2 posts that week']; log(`PW slope | weekly total per doubling of the person's posts that week: ${fx3(c)} | N=${m.N}`); num('pw_double', "weekly total reactions per doubling of the person's posts that week", c, m.N, np(PW), { unit: 'person-weeks' }); }

log('\n== 6b. COMPANY-WEEK TOTALS: company-weeks in which every tracked original has a 14+ day count (all tracked people, including those with fewer than 10 posts; each company\'s first and last observed week dropped). Outcome ln(1 + total reactions). Company + month effects, clustered by company.');
{ const CW = []; let all = 0; for (const [cid, c] of byC) { const ks = [...c.perWk.keys()].sort((a, b) => a - b); const w0 = ks[0], w1 = ks[ks.length - 1];
    for (const [w, o] of c.perWk) { if (!o.rows.length) continue; all++; if (w === w0 || w === w1 || o.young > 0) continue; let R = 0; for (const r of o.rows) R += r.r; CW.push({ pid: cid, cid, w, mo: monthIdx(w * 604800 + 345600), P: o.rows.length, K: o.orig.size, R, half: o.rows[0].half }); } }
  log(`complete company-weeks: ${CW.length} of ${all} with a tracked original | companies ${nco(CW)} | median posts ${CW.map(o => o.P).sort((a, b) => a - b)[CW.length >> 1]}, median people ${CW.map(o => o.K).sort((a, b) => a - b)[CW.length >> 1]}`);
  const y = [['total', o => Math.log1p(o.R)]]; const ob = { fe: [o => o.cid, o => o.mo], cluster: o => o.cid };
  { const m = fe(CW, [['log2 posts', o => Math.log2(o.P)]], y, ob); const c = m.res.total.coef['log2 posts']; log(`CW posts only | weekly total per doubling of posts: ${fx3(c)} | N=${m.N} company-weeks, companies=${m.G}`); num('cw_posts_only', 'company weekly total per doubling of posts (people not held fixed)', c, m.N, null, { unit: 'company-weeks', companies: m.G }); }
  const both = (id, label, T) => { const m = fe(T, [['log2 posts', o => Math.log2(o.P)], ['log2 people', o => Math.log2(o.K)]], y, ob); const c = m.res.total.coef;
    log(`CW ${label} | per doubling of posts with people held fixed: ${fx3(c['log2 posts'])} | N=${m.N} company-weeks, companies=${m.G}`); num('cw_posts' + id, 'company weekly total per doubling of posts, people held fixed (' + label + ')', c['log2 posts'], m.N, null, { unit: 'company-weeks', companies: m.G });
    log(`CW ${label} | per doubling of people posting with posts held fixed: ${fx3(c['log2 people'])}`); num('cw_people' + id, 'company weekly total per doubling of people posting, posts held fixed (' + label + ')', c['log2 people'], m.N, null, { unit: 'company-weeks', companies: m.G }); };
  both('', 'main', CW); both('_h0', 'company half 0', CW.filter(o => o.half === 0)); both('_h1', 'company half 1', CW.filter(o => o.half === 1));
  { const T = CW.filter(o => o.P === 2); const m = fe(T, [['two people', o => o.K === 2]], y, ob); const c = m.res.total.coef['two people']; log(`CW two-post weeks | total when the two posts came from two people vs one person: ${fx3(c)} | N=${m.N} company-weeks (${T.filter(o => o.K === 2).length} two-person, ${T.filter(o => o.K === 1).length} one-person), companies=${m.G}`); num('cw_twopost', 'company-weeks with exactly two originals: total with two people vs one person (no adjustment for who posted)', c, m.N, null, { unit: 'company-weeks', companies: m.G }); } }
save();
