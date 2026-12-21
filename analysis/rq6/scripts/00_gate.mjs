// Step 0: loader counts and the backfill reference values. Stop if this does not reproduce.
import {loadBackfill} from '../../lib.mjs';
import {fe,traits,L1,fx,logger,cnt} from './common.mjs';
const {log,num,done}=logger('00_gate');const t0=Date.now();
const F=loadBackfill();log('BACKFILL locked: posts',F.length,'people',new Set(F.map(r=>r.pid)).size,'| load ms',Date.now()-t0);
const by=cnt(F,r=>r.yr);log('by year',JSON.stringify([...by].sort((a,b)=>a[0]-b[0])));
log('fmt mix',JSON.stringify([...cnt(F,r=>r.fmt)]));log('rep flags',F.filter(r=>r.rep).length,'| half null',F.filter(r=>r.half==null).length,'| cid null',F.filter(r=>!r.cid).length);
const c=cnt(F.filter(r=>r.yr>=2025),r=>r.pid);const F2=F.filter(r=>r.yr>=2025&&c.get(r.pid)>=10);
const m=fe(F2,traits({topic:false,tags:false}),[['reactions',L1]]);log('backfill 2025-26 (10+ posts) N',m.N,'G',m.G);
for(const n of m.names)log('  ',n.padEnd(28),fx(m.res.reactions.coef[n]));
for(const n of m.names){const k=m.res.reactions.coef[n];num('gate.ref.'+n,k.mult,k.lo,k.hi,m.N,m.G,'backfill 2025-26, people with 10+ posts in 2025-26, reactions multiplier, '+n+' (reference check)')}
num('gate.ref.N',m.N,null,null,m.N,m.G,'posts in the 2025-26 reference check');num('gate.ref.G',m.G,null,null,m.N,m.G,'people in the 2025-26 reference check');
log('EXPECT: 63611 posts 1117 ppl | link card 0.70 [0.67,0.74] | hashtags 0.90 [0.86,0.93] | ends ? 0.78 [0.74,0.82] | link in text 0.80 [0.76,0.84] | 1-2 images 1.31 [1.25,1.37] | 3+ images 1.87 [1.77,1.98]');
num('gate.posts',F.length,null,null,F.length,new Set(F.map(r=>r.pid)).size,'backfill posts, locked filters');
num('gate.people',new Set(F.map(r=>r.pid)).size,null,null,F.length,new Set(F.map(r=>r.pid)).size,'backfill people');
done();
