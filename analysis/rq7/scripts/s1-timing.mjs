// RQ7 comparison 1-4: does a post get fewer reactions when another post lands within 24 hours, by the same person or by a teammate?
// node scripts/s1-timing.mjs  -> out/s1-timing.txt, out/s1-timing.numbers.json
import { build, fe, traits, L1, holm, D1, H, INF, logger, fx3, np, nco, loadBench } from './util.mjs';
const { ALL, byC, F, S } = build();
const { log, num, raw, save } = logger('s1-timing');
const mn = Math.min;
const ownO = r => mn(r.oPO, r.oNO) < D1, mateO = r => mn(r.mPO, r.mNO) < D1, ownQ = r => mn(r.oPQ, r.oNQ) < D1, mateQ = r => mn(r.mPQ, r.mNQ) < D1;
const X = [['own original within 24h', ownO], ['teammate original within 24h', mateO], ['own quote repost within 24h', ownQ], ['teammate quote repost within 24h', mateQ]];
const ID = ['own24', 'mate24', 'ownq24', 'mateq24'];
const CT = traits({ time: true });
const base = { fe: [r => r.pid, r => r.mo], cluster: r => r.cid };
const pct = (T, f) => (100 * T.filter(f).length / T.length).toFixed(1) + '%';
const TAB = {};
const LB = loadBench();
log(`RQ7 timing test. Run ${new Date().toISOString()}. Locked sample from loadBench(): ${LB.length} posts, ${np(LB)} people, ${nco(LB)} companies. Rebuilt here as focal rows: ${F.length} (must match).`);
if (LB.length !== F.length) throw new Error('focal rows do not match the locked sample');
log(`All own rows used as neighbours: ${ALL.length} (${ALL.filter(r => !r.rep).length} originals, ${ALL.filter(r => r.rep).length} quote reposts) by ${np(ALL)} people at ${nco(ALL)} companies. The originals were written by ${np(ALL.filter(r => !r.rep))} people.`);
raw('n_all_rows', 'own rows used as neighbours (originals + quote reposts, any read age)', ALL.length, ALL.length, np(ALL), { companies: nco(ALL), originals: ALL.filter(r => !r.rep).length, quote_reposts: ALL.filter(r => r.rep).length }); raw('n_all_people', 'tracked people with any own row', np(ALL), ALL.length, np(ALL)); raw('n_orig', 'original posts among all own rows, used as neighbours', ALL.filter(r => !r.rep).length, null, null); raw('n_orig_people', 'tracked people with at least one original post', np(ALL.filter(r => !r.rep)), null, null);
log(`Focal posts after dropping each person's first and last row: ${S.length} posts, ${np(S)} people, ${nco(S)} companies.`);
raw('n_focal', 'focal posts in the timing test', S.length, S.length, np(S), { companies: nco(S) }); raw('n_focal_people', 'people in the timing test', np(S), S.length, np(S)); raw('n_focal_companies', 'companies in the timing test', nco(S), S.length, np(S));
log(`Share of focal posts with an own original within 24h: ${pct(S, ownO)}`); raw('share_own24', 'share of focal posts with an own original within 24h (percent)', 100 * S.filter(ownO).length / S.length, S.length, np(S));
log(`Share of focal posts with a teammate original within 24h: ${pct(S, mateO)}`); raw('share_mate24', 'share of focal posts with a teammate original within 24h (percent)', 100 * S.filter(mateO).length / S.length, S.length, np(S));
log(`Share with an own quote repost within 24h: ${pct(S, ownQ)} | with a teammate quote repost within 24h: ${pct(S, mateQ)}`);
log(`Focal posts at companies with 2+ tracked people: ${S.filter(r => r.teamN >= 2).length} (${nco(S.filter(r => r.teamN >= 2))} companies); 5+ tracked people: ${S.filter(r => r.teamN >= 5).length} (${nco(S.filter(r => r.teamN >= 5))} companies). Median tracked people per company: ${(() => { const a = [...byC.values()].map(c => c[0].teamN).sort((x, y) => x - y); return a[a.length >> 1]; })()}`);
function run(label, T, opts = {}, feats = X, ctrl = CT, outcome = ['reactions', L1], quiet = false) {
  let m; try { m = fe(T, [...feats, ...ctrl], [outcome], { ...base, ...opts }); } catch (e) { log(`${label} | FAILED: ${e.message}`); return null; }
  const c = m.res[outcome[0]].coef; c.__N = m.N; c.__P = np(T); c.__G = m.G;
  if (!quiet) log(`${label} | ` + feats.map(([n]) => `${n} ${fx3(c[n])}`).join(' | ') + ` | N=${m.N} people=${np(T)} clusters=${m.G}`);
  return c;
}
log('\n== 1. MAIN: person + calendar-month effects, standard traits with weekday and hour, intervals clustered by company. Multipliers on 1+reactions.');
{ const c = run('main', S, {}, X, CT, ['reactions', L1], true); const items = X.map(([n]) => ({ name: n, log10p: c[n].log10p })); holm(items);
  TAB[''] = c;
  X.forEach(([n], j) => { log(`MAIN ${n}: ${fx3(c[n])} | z=${c[n].z.toFixed(2)} | Holm-adjusted p (4 tests) = ${items[j].adjP.toExponential(2)} | N=${c.__N}, people=${c.__P}, companies=${c.__G}`); num(ID[j], n + ' (main model)', c[n], c.__N, c.__P, { holm_p: items[j].adjP }); }); }
{ const c = run('main, clustered by person instead', S, { cluster: r => r.pid }); TAB['_pcl'] = c; num('own24_pcl', 'own original within 24h, clustered by person', c[X[0][0]], c.__N, c.__P); num('mate24_pcl', 'teammate original within 24h, clustered by person', c[X[1][0]], c.__N, c.__P); }
log('\n== 4. STRICTER COMPARISONS AND SPLITS (same four flags)');
const spec = (id, label, T, opts, ctrl = CT, outcome) => { const c = run(label, T, opts, X, ctrl, outcome); TAB['_' + id] = c; if (c) { num('own24_' + id, 'own original within 24h, ' + label, c[X[0][0]], c.__N, c.__P); num('mate24_' + id, 'teammate original within 24h, ' + label, c[X[1][0]], c.__N, c.__P); } return c; };
spec('noctl', 'no trait controls', S, {}, []);
spec('pm', 'person x month effects', S, { fe: [r => r.pid + '|' + r.mo] });
spec('pw', 'person x week effects', S, { fe: [r => r.pid + '|' + Math.floor((r.t - 345600) / 604800)] });
spec('cw', 'person + company x week effects', S, { fe: [r => r.pid, r => r.cid + '|' + Math.floor((r.t - 345600) / 604800)] });
spec('h0', 'company half 0', S.filter(r => r.half === 0)); spec('h1', 'company half 1', S.filter(r => r.half === 1));
spec('y25', '2025 posts', S.filter(r => r.yr === 2025)); spec('y26', '2026 posts', S.filter(r => r.yr === 2026));
spec('team2', 'companies with 2+ tracked people', S.filter(r => r.teamN >= 2)); spec('team5', 'companies with 5+ tracked people', S.filter(r => r.teamN >= 5));
spec('text', 'text-only focal posts', S.filter(r => r.fmt === 'text only')); spec('nonocc', 'focal posts outside the occasion topics', S.filter(r => !r.occ));
spec('insight', 'focal posts labeled industry insight', S.filter(r => r.cat === 'industry_insight'));
spec('age30', 'counts read 30+ days after posting', S.filter(r => r.age >= 30));
spec('comments', 'COMMENTS as the outcome', S, {}, CT, ['comments', r => Math.log1p(r.c)]);
spec('reposts', 'REPOSTS as the outcome', S, {}, CT, ['reposts', r => Math.log1p(r.s)]);
{ // earlier definition: quote reposts counted as posts, as focal posts and as neighbours
  const c2 = new Map(); for (const r of ALL) if (r.age >= 14) c2.set(r.pid, (c2.get(r.pid) || 0) + 1);
  const T = ALL.filter(r => r.age >= 14 && c2.get(r.pid) >= 10 && !r.edge);
  const XA = [['own post of any kind within 24h', r => mn(r.oPO, r.oNO, r.oPQ, r.oNQ) < D1], ['teammate post of any kind within 24h', r => mn(r.mPO, r.mNO, r.mPQ, r.mNQ) < D1]];
  const c = run('QUOTE REPOSTS COUNTED AS POSTS (focal and neighbour)', T, {}, XA, traits({ time: true, quote: true }));
  if (c) { num('own24_withquotes', 'own post of any kind within 24h, quote reposts counted as posts', c[XA[0][0]], c.__N, c.__P); num('mate24_withquotes', 'teammate post of any kind within 24h, quote reposts counted as posts', c[XA[1][0]], c.__N, c.__P); } }
log('\n== 2. DISTANCE AND DOSE (main model)');
{ const XD = [['own NEXT original within 24h', r => r.oNO < D1], ['own PREVIOUS original within 24h', r => r.oPO < D1], ['teammate NEXT original within 24h', r => r.mNO < D1], ['teammate PREVIOUS original within 24h', r => r.mPO < D1], X[2], X[3]];
  const c = run('direction', S, {}, XD, CT, ['reactions', L1], true); ['own_next', 'own_prev', 'mate_next', 'mate_prev'].forEach((id, j) => { log(`DIRECTION ${XD[j][0]}: ${fx3(c[XD[j][0]])}`); num(id, XD[j][0], c[XD[j][0]], c.__N, c.__P); }); }
{ const go = r => mn(r.oPO, r.oNO), gm = r => mn(r.mPO, r.mNO);
  // EXPLORATORY split added after out/s4-dupcheck.txt: own originals under 10 minutes apart are batches by a few heavy posters, so they get their own bin
  const OB = [['under 10 minutes', 0, 600, 'u10'], ['10 minutes to 6h', 600, 6 * H, '0'], ['6-24h', 6 * H, D1, '1'], ['1-2 days', D1, 2 * D1, '2'], ['2-4 days', 2 * D1, 4 * D1, '3'], ['4-7 days', 4 * D1, 7 * D1, '4']], MB = [['under 6h', 0, 6 * H], ['6-24h', 6 * H, D1], ['1-2 days', D1, 2 * D1], ['2-4 days', 2 * D1, 4 * D1]];
  const XG = [...OB.map(([n, lo, hi]) => ['own gap ' + n, r => go(r) >= lo && go(r) < hi]), ...MB.map(([n, lo, hi]) => ['teammate gap ' + n, r => gm(r) >= lo && gm(r) < hi]), X[2], X[3]];
  const c = run('gap', S, {}, XG, CT, ['reactions', L1], true);
  log('Gap to the nearest OWN original, either side (reference: none within 7 days):');
  OB.forEach(([n, lo, hi, id]) => { log(`GAP own ${n}: ${fx3(c['own gap ' + n])} | ${pct(S, r => go(r) >= lo && go(r) < hi)} of focal posts`); num('gap_own_' + id, 'nearest own original ' + n, c['own gap ' + n], c.__N, c.__P, { share_pct: 100 * S.filter(r => go(r) >= lo && go(r) < hi).length / S.length }); });
  log(`(reference group, no own original within 7 days: ${pct(S, r => go(r) >= 7 * D1)} of focal posts)`);
  log('Gap to the nearest TEAMMATE original, either side (reference: none within 4 days):');
  MB.forEach(([n, lo, hi], j) => { log(`GAP teammate ${n}: ${fx3(c['teammate gap ' + n])} | ${pct(S, r => gm(r) >= lo && gm(r) < hi)} of focal posts`); num('gap_mate_' + j, 'nearest teammate original ' + n, c['teammate gap ' + n], c.__N, c.__P); });
  log(`(reference group, no teammate original within 4 days: ${pct(S, r => gm(r) >= 4 * D1)} of focal posts)`); }
{ const XN = [['1 other own original within 24h', r => r.oN24 === 1], ['2+ other own originals within 24h', r => r.oN24 >= 2], ['1 teammate with an original within 24h', r => r.mP24 === 1], ['2-3 teammates', r => r.mP24 >= 2 && r.mP24 <= 3], ['4+ teammates', r => r.mP24 >= 4], X[2], X[3]];
  const c = run('dose', S, {}, XN, CT, ['reactions', L1], true); ['dose_own1', 'dose_own2', 'dose_mate1', 'dose_mate23', 'dose_mate4'].forEach((id, j) => { log(`DOSE ${XN[j][0]}: ${fx3(c[XN[j][0]])} | ${pct(S, XN[j][1])} of focal posts`); num(id, XN[j][0], c[XN[j][0]], c.__N, c.__P); }); }
log('\n== 3. PLACEBO: fake teammates = the originals of another company of similar volume (next company in the list sorted by row count, shifted by k)');
{ const comps = [...byC.entries()].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1)).map(e => e[0]); const pos = new Map(comps.map((c, i) => [c, i]));
  const near = (r, list) => { let lo = 0, hi = list.length; while (lo < hi) { const m = (lo + hi) >> 1; if (list[m].t <= r.t - D1) lo = m + 1; else hi = m; } for (let j = lo; j < list.length && list[j].t < r.t + D1; j++) if (!list[j].rep) return true; return false; };
  for (const shift of [1, 3, 7]) { for (const r of S) r.fake = near(r, byC.get(comps[(pos.get(r.cid) + shift) % comps.length]));
    // planned comparison 3: the fake flag REPLACES the real teammate flag
    const XP = [X[0], X[2], ['FAKE teammate original within 24h', r => r.fake], X[3]]; const c = run('placebo', S, {}, XP, CT, ['reactions', L1], true);
    log(`PLACEBO shift ${shift}: fake teammate original within 24h, replacing the real teammate flag ${fx3(c[XP[2][0]])} (flag on for ${pct(S, r => r.fake)} of focal posts) | own ${fx3(c[X[0][0]])}`); num('placebo_' + shift, `fake teammate original within 24h, replacing the real flag (shift ${shift})`, c[XP[2][0]], c.__N, c.__P);
    const XA = [X[0], X[1], ['FAKE teammate original within 24h', r => r.fake], X[2], X[3]]; const c2 = run('placebo', S, {}, XA, CT, ['reactions', L1], true);
    log(`   (same, with the fake flag ADDED next to the real one: fake ${fx3(c2[XA[2][0]])} | real teammate ${fx3(c2[X[1][0]])})`); } }
log('\n== 4b. EXPLORATORY, added after the initial analysis: compare only inside cells of the same person, week, format and topic label (cells with 2+ focal posts). Format and topic controls drop out.');
{ const key = r => r.pid + '|' + Math.floor((r.t - 345600) / 604800) + '|' + r.fmt + '|' + r.cat; const n = new Map(); for (const r of S) n.set(key(r), (n.get(key(r)) || 0) + 1);
  const T = S.filter(r => n.get(key(r)) >= 2); log(`matched cells: ${new Set(T.map(key)).size} cells, ${T.length} posts, ${np(T)} people, ${nco(T)} companies`);
  spec('match', 'person x week x format x topic cells', T, { fe: [key] }, CT.filter(([nm]) => !nm.startsWith('format: ') && !nm.startsWith('topic: '))); }
log('\n== 4c. Holm across the 12 rows of the appendix table, separately for each flag (added after the initial analysis)');
{ const rows = ['', '_pcl', '_noctl', '_pm', '_pw', '_cw', '_h0', '_h1', '_y25', '_y26', '_nonocc', '_match'];
  for (const [nm, tag] of [[X[0][0], 'own'], [X[1][0], 'mate']]) { const items = rows.map(k => ({ name: k || '_main', log10p: TAB[k][nm].log10p })); holm(items);
    for (const it of items) { log(`HOLM12 ${tag} ${it.name}: adjusted p = ${it.adjP.toExponential(2)}`); raw(`holm12_${tag}${it.name}`, `Holm-adjusted p across the 12 appendix-table rows, ${nm}, row ${it.name}`, it.adjP, null, null); } } }
save();
