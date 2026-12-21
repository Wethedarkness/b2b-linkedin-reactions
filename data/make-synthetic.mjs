// Generate simulated posts for the README example. The paper-specific checks expect the original sample.
// Usage: node data/make-synthetic.mjs [people=400] [postsPerPerson=30] [seed=1]
import fs from 'node:fs';
const [P = 400, K = 30, SEED = 1] = process.argv.slice(2).map(Number);
let s = SEED >>> 0; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const norm = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
const pick = (a) => a[Math.floor(rnd() * a.length)];
const hex = (n) => [...Array(n)].map(() => Math.floor(rnd() * 16).toString(16)).join('');
const uuid = () => `${hex(8)}-${hex(4)}-${hex(4)}-${hex(4)}-${hex(12)}`;
const CATS = ['industry_insight', 'personal_story', 'celebratory', 'hiring', 'event', 'company_update', 'product_update', 'customer_highlight', 'meme'];
const ROLES = ['ceo', 'cofounder', 'cto', 'cxo', 'head_of_marketing', 'other'];
const INDS = ['Dev Tools & Infrastructure', 'Fintech', 'Sales & Marketing Tech', 'Security & Compliance', 'AI Infrastructure'];
const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const companies = [...Array(Math.ceil(P / 4))].map(() => ({ id: uuid(), ind: pick(INDS), cfc: Math.round(Math.exp(8 + 2 * rnd())), emp: Math.round(Math.exp(3 + 2 * rnd())) }));
const out = fs.createWriteStream(new URL('./bench-own.jsonl', import.meta.url), { flags: 'wx' });
const t0 = Date.UTC(2025, 0, 1) / 1000, span = Date.UTC(2026, 10, 20) / 1000 - t0;
for (let i = 0; i < P; i++) {
  const pid = uuid(), co = pick(companies), base = 3 + 1.2 * norm();
  const fc = rnd() < 0.3 ? Math.round(Math.exp(7 + 1.5 * rnd())) : null;
  for (let j = 0; j < K; j++) {
    const ni = rnd() < 0.45 ? (rnd() < 0.12 ? 3 + Math.floor(rnd() * 5) : 1) : 0;
    const vid = ni === 0 && rnd() < 0.1, doc = ni === 0 && !vid && rnd() < 0.02, art = ni === 0 && !vid && !doc && rnd() < 0.15;
    const cat = pick(CATS), len = Math.round(Math.exp(5.5 + 0.9 * norm()));
    const mu = base + (ni >= 3 ? 0.55 : ni ? 0.2 : 0) + (art ? -0.37 : 0) + (['celebratory', 'personal_story', 'hiring'].includes(cat) ? 0.6 : 0) + 0.8 * norm();
    const r = Math.max(0, Math.round(Math.exp(mu) - 1));
    const t = Math.round(t0 + rnd() * span), d = new Date(t * 1000);
    out.write(JSON.stringify({ id: String(7e18 + Math.floor(rnd() * 1e15)), pid, cid: co.id, t, r, c: Math.round(r * 0.08 * rnd()), s: Math.round(r * 0.03 * rnd()),
      age: 14 + Math.floor(rnd() * 400), len, cat, mt: vid ? 'video' : ni ? 'image' : 'text_only', ni, nm: rnd() < 0.25 ? 1 : 0, nc: rnd() < 0.4 ? 1 : 0, nl: 0,
      art, doc, vid, rep: false, q: rnd() < 0.04, hash: rnd() < 0.25, url: rnd() < 0.15,
      rl: r, rp: -1, re: -1, ri: -1, ra: -1, rf: -1, wd: WD[(d.getUTCDay() + 6) % 7], hr: d.getUTCHours(),
      fc, rc: pick(ROLES), ind: co.ind, cfc: co.cfc, emp: co.emp }) + '\n');
  }
}
out.end(() => console.log(`wrote ${P * K} synthetic posts by ${P} people to data/bench-own.jsonl`));
