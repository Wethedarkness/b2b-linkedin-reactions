// checks/rq7/rep6_batchshare.mjs -- exact share behind "43% of them from 20 people" (appendix, batches paragraph)
import fs from 'fs';
const rows = fs.readFileSync((process.env.B2B_DATA_DIR || new URL('../../../data', import.meta.url).pathname) + '/bench-own.jsonl', 'utf8').trim().split('\n').map(l => JSON.parse(l)).filter(r => !r.rep);
rows.sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1)); const byP = new Map(); for (const r of rows) { let a = byP.get(r.pid); if (!a) byP.set(r.pid, a = []); a.push(r); }
let pairs = 0; const per = new Map(); for (const [pid, a] of byP) for (let i = 1; i < a.length; i++) if (a[i].t - a[i - 1].t < 600) { pairs++; per.set(pid, (per.get(pid) || 0) + 1); }
const s = [...per.values()].sort((x, y) => y - x); const top = s.slice(0, 20).reduce((a, b) => a + b, 0);
console.log('pairs', pairs, 'people', per.size, 'top-20 pairs', top, 'share', (100 * top / pairs).toFixed(4) + '%');
