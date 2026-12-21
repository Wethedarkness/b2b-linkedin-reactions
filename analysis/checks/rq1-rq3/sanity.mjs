// Sample counts + the reference model, with my own loader and estimator.
import { load, olsfe, featList, fitPredict } from './replib.mjs';
const { rows, st } = load();
const cnt = k => new Set(rows.map(r => r[k])).size;
console.log('load stats', JSON.stringify(st));
console.log('posts', rows.length, 'people', cnt('pid'), 'companies', cnt('cid'));
const by = {}; for (const r of rows) by[r.fmt] = (by[r.fmt] || 0) + 1; console.log('formats', JSON.stringify(by));
const bt = {}; for (const r of rows) bt[r.cat] = (bt[r.cat] || 0) + 1; console.log('topics', JSON.stringify(bt));
const yrs = {}; for (const r of rows) yrs[r.yr] = (yrs[r.yr] || 0) + 1; console.log('years', JSON.stringify(yrs));
const m = olsfe(rows, featList());
console.log('standard model (person + month effects absorbed by alternating projection), N', m.N, 'G', m.G, 'K', m.K, 'iterations', m.maxIt);
for (const [k, c] of Object.entries(m.coef)) console.log(k.padEnd(26), c.mult.toFixed(4), '[' + c.lo.toFixed(4) + ', ' + c.hi.toFixed(4) + ']', 'b', c.b.toFixed(6), 'se', c.se.toFixed(6));
// second route: exact author means + explicit month dummies
const f2 = fitPredict(rows, featList(), { person: true, month: true });
const names = Object.keys(m.coef); let mx = 0; names.forEach((n, j) => { mx = Math.max(mx, Math.abs(m.coef[n].b - f2.b[f2.nM + j])); });
console.log('max |b| difference between my two routes (absorbed vs explicit month dummies):', mx.toExponential(2));
