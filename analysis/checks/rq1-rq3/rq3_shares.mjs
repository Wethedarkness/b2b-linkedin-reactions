// Appendix rows "Left, both (%)" and "Left, alternative (%)": ratio of log coefficients with a joint author-score (delta method) interval, all five formats. Own code.
import { load, featList, olsfe, FMT5 } from './replib.mjs';
const { rows } = load(); const pm = [r => r.pid, r => r.mo];
const f1 = olsfe(rows, featList({ topic: false, length: false, flags: false, tags: false }), { fe: pm });
const f6 = olsfe(rows, featList({ topic: false }), { fe: [r => r.pid + '|' + r.cat, r => r.pid + '|' + r.mo] });
const f7 = olsfe(rows, featList(), { fe: [r => r.pid + '|' + r.mo] });
const left = (end, k) => { const b0 = f1.coef[k].b, r = end.coef[k].b / b0; const i0 = f1.IF[k], i1 = end.IF[k]; let s = 0; for (let g = 0; g < i0.length; g++) { const d = (i1[g] - r * i0[g]) / b0; s += d * d; } const se = 100 * Math.sqrt(s); return `${(100 * r).toFixed(1)} [${(100 * r - 1.96 * se).toFixed(1)}, ${(100 * r + 1.96 * se).toFixed(1)}]`; };
for (const v of FMT5) console.log(v.padEnd(13), 'left, both:', left(f6, 'fmt:' + v).padEnd(24), '| left, alternative:', left(f7, 'fmt:' + v));
