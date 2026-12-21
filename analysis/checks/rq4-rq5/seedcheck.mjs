// How much do the percentile-bootstrap interval ends of person-level medians move with the seed? Run: node seedcheck.mjs > out/seedcheck.txt
import fs from 'node:fs';
const ROOT = new URL('../..', import.meta.url).pathname.replace(/\/$/,'');
const kept = []; for (const l of fs.readFileSync((process.env.B2B_DATA_DIR || new URL('../../../data', import.meta.url).pathname) + '/bench-own.jsonl', 'utf8').split('\n')) { if (!l.trim()) continue; const r = JSON.parse(l); if (r.rep === true || !(r.age >= 14)) continue; kept.push(r); }
const n = new Map(); for (const r of kept) n.set(r.pid, (n.get(r.pid) || 0) + 1); const D = kept.filter(r => n.get(r.pid) >= 10);
const quant = (a, q) => { const s = [...a].sort((x, y) => x - y); const p = (s.length - 1) * q, lo = Math.floor(p), hi = Math.ceil(p); return s[lo] + (s[hi] - s[lo]) * (p - lo); }; const med = a => quant(a, 0.5);
const by = new Map(); for (const r of D) { let a = by.get(r.pid); if (!a) { a = []; by.set(r.pid, a); } a.push(r); }
const P = [...by.values()].map(a => { a.sort((x, y) => x.t - y.t); const last = a[a.length - 1]; return { fc: last.fc, emp: last.emp, cfc: last.cfc, med: med(a.map(r => r.r)) }; });
const W = P.filter(p => p.fc != null), N = P.filter(p => p.fc == null); const cut = [quant(W.map(p => p.fc), 1 / 3), quant(W.map(p => p.fc), 2 / 3)];
function xorshift(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const boot = (v, seed, B = 5000) => { const R = xorshift(seed), s = [], d = new Array(v.length); for (let b = 0; b < B; b++) { for (let i = 0; i < v.length; i++) d[i] = v[Math.floor(R() * v.length)]; s.push(med(d)); } return [quant(s, 0.025), quant(s, 0.975)]; };
const sets = { 'median of person medians, with follower count (paper [45.50, 55.00])': W.map(p => p.med), 'median of person medians, without (paper [23.50, 27.00])': N.map(p => p.med), 'employees, with count (paper [149, 216])': W.map(p => p.emp).filter(x => x != null), 'employees, without (paper [596, 683])': N.map(p => p.emp).filter(x => x != null), 'page followers, with count (paper [22,566, 31,812])': W.map(p => p.cfc).filter(x => x != null),
  'per-1,000 rate, middle third (paper [6.36, 7.97])': W.filter(p => p.fc > cut[0] && p.fc <= cut[1]).map(p => p.med * 1000 / p.fc), 'per-1,000 rate, top third (paper [3.73, 5.08])': W.filter(p => p.fc > cut[1]).map(p => p.med * 1000 / p.fc) };
for (const [k, v] of Object.entries(sets)) { const r = []; for (let s = 1; s <= 10; s++) r.push(boot(v, 1000 + 37 * s)); console.log(k, '| point', med(v), '| lower ends over 10 seeds:', [...new Set(r.map(x => +x[0].toFixed(2)))].sort((a, b) => a - b).join(', '), '| upper ends:', [...new Set(r.map(x => +x[1].toFixed(2)))].sort((a, b) => a - b).join(', ')); }
