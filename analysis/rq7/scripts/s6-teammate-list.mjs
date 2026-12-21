// RQ7: the list behind the sentence "Across the 58 per-post teammate estimates I ran ..." in the main text.
// Fits nothing itself: it reads the numbers written by s1, s2, s4 and s5 (run those first), lists each estimate with its interval and counts how the intervals sit against 1.
// IN the list: every estimate in this folder of how ONE post's reactions go with a teammate's ORIGINAL post nearby
//   (within 24 hours, by distance to the nearest teammate post up to four days, or in the same Monday-to-Sunday week), under every specification and split that was run.
// NOT in the list (all reported in the appendix): comments or reposts as the outcome, the teammate QUOTE-repost flag, the placebo companies, and weekly totals for a person or a company.
// node scripts/s6-teammate-list.mjs -> out/s6-teammate-list.txt, out/s6-teammate-list.numbers.json
import fs from 'fs'; import path from 'path';
import { logger, OUT } from './util.mjs';
const N = {}; for (const f of ['s1-timing', 's2-weeks', 's4-dupcheck', 's5-top-person']) for (const n of JSON.parse(fs.readFileSync(path.join(OUT, f + '.numbers.json'), 'utf8'))) N[n.id] = n;
const MATE = ['mate24', 'mate24_pcl', 'mate24_noctl', 'mate24_pm', 'mate24_pw', 'mate24_cw', 'mate24_h0', 'mate24_h1', 'mate24_y25', 'mate24_y26', 'mate24_team2', 'mate24_team5', 'mate24_text', 'mate24_nonocc', 'mate24_insight', 'mate24_age30', 'mate24_match', 'mate24_withquotes', 'mate24_no10min', 'mate24_light', 'mate24_heavy', 'mate_next', 'mate_prev',
  'gap_mate_0', 'gap_mate_1', 'gap_mate_2', 'gap_mate_3', 'dose_mate1', 'dose_mate23', 'dose_mate4', 'eq_mate', 'eq_mate_team2', 'eq_mate_h0', 'eq_mate_h1', 'eq_mate_nonocc', 'eq_mate_both', 'eqall_mate',
  ...['', '_h0', '_h1', '_cm'].flatMap(s => [0, 1, 2, 3].map(j => `wk${s}_mate${j}`)), 'others_topnear', 'others_othernear', 'top_matenear', 'mate_locked', 'mate_thin'];
if (new Set(MATE).size !== MATE.length) throw new Error('duplicate id in the list');
const { log, raw, save } = logger('s6-teammate-list');
log(`RQ7 list of per-post teammate estimates on reactions. Run ${new Date().toISOString()}. Multipliers on 1+reactions with 95% intervals, copied at full precision from the out/*.numbers.json files and printed at three decimals.`);
log('In the list: a teammate\'s ORIGINAL post nearby (within 24h, by distance up to four days, or in the same week), every specification and split. Not in the list: comments or reposts as the outcome, the teammate quote-repost flag, placebo companies, weekly totals.');
let incl = 0, above = 0, below = 0, min = null, max = null;
MATE.forEach((id, i) => { const n = N[id]; if (!n) throw new Error('missing estimate ' + id); if (!(n.lo <= n.value && n.value <= n.hi)) throw new Error('bad interval ' + id);
  const cls = n.lo > 1 ? 'lies above 1' : n.hi < 1 ? 'lies below 1' : 'includes 1'; if (n.lo > 1) above++; else if (n.hi < 1) below++; else incl++;
  if (!min || n.value < min.value) min = n; if (!max || n.value > max.value) max = n;
  const edge = (Math.abs(n.lo - 1) < 0.0005 || Math.abs(n.hi - 1) < 0.0005) ? ` (ends at six decimals: ${n.lo.toFixed(6)}, ${n.hi.toFixed(6)})` : '';
  log(`${String(i + 1).padStart(2, '0')} | ${id} | ${n.text} | ${n.value.toFixed(3)}x [${n.lo.toFixed(3)}, ${n.hi.toFixed(3)}] | interval ${cls}${edge} | N=${n.n_posts} | ${n.source}`); });
const TXT = 'per-post estimates of a teammate\'s original post nearby, on reactions (list in out/s6-teammate-list.txt)';
log(`SUMMARY | number of per-post teammate estimates: ${MATE.length}`); raw('n_mate_estimates', 'number of ' + TXT, MATE.length, null, null, { ids: MATE });
log(`SUMMARY | lowest estimate: ${min.value.toFixed(3)}x (${min.id})`); raw('mate_est_min', 'lowest of the ' + TXT + ': ' + min.id, min.value, min.n_posts, min.n_people);
log(`SUMMARY | highest estimate: ${max.value.toFixed(3)}x (${max.id})`); raw('mate_est_max', 'highest of the ' + TXT + ': ' + max.id, max.value, max.n_posts, max.n_people);
log(`SUMMARY | intervals that include 1: ${incl}`); raw('n_mate_incl1', 'intervals that include 1, among the ' + TXT, incl, null, null);
log(`SUMMARY | intervals that lie above 1: ${above}`); raw('n_mate_above1', 'intervals that lie above 1, among the ' + TXT, above, null, null);
log(`SUMMARY | intervals that lie below 1: ${below}`); raw('n_mate_below1', 'intervals that lie below 1, among the ' + TXT, below, null, null);
save();
