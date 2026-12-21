// RQ2 self-test of the Poisson fixed-effects estimator (scripts/_poisson.mjs) on simulated data with known multipliers.
import {rng} from '../../lib.mjs';import {poissonFE} from './_poisson.mjs';import {mkOut} from './_out.mjs';
const o=mkOut('97_poisson_selftest');const TRUE={a:0.5,b:-0.3,c:0.0};
const pois=(mu,R)=>{if(mu<30){const L=Math.exp(-mu);let k=0,p=1;do{k++;p*=R()}while(p>L);return k-1}const u=Math.sqrt(-2*Math.log(R()))*Math.cos(2*Math.PI*R());return Math.max(0,Math.round(mu+Math.sqrt(mu)*u))};
o.p('== Poisson with person fixed effects: simulated data, true multipliers a = exp(0.5) = 1.649, b = exp(-0.3) = 0.741, c = 1.000 (a null row)');
let cover={a:0,b:0,c:0};const REPS=40;const rows0=[];
for(let rep=0;rep<REPS;rep++){const R=rng(1000+rep);const rows=[];for(let i=0;i<300;i++){const ai=Math.log(5+200*R()*R());const pa=0.1+0.6*R(),pb=0.1+0.5*R();const n=10+Math.floor(50*R());const od=0.5+R();
  for(let t=0;t<n;t++){const mo=Math.floor(12*R());const a=R()<pa,b=R()<pb,c=R()<0.3;const noise=Math.exp(od*(R()+R()+R()-1.5));const mu=Math.exp(ai+0.05*mo+TRUE.a*a+TRUE.b*b+TRUE.c*c)*noise;rows.push({pid:'p'+i,mo,a,b,c,r:pois(mu,R)})}}
 const m=poissonFE(rows,[['a',r=>r.a],['b',r=>r.b],['c',r=>r.c]]);for(const k of ['a','b','c']){const t=Math.exp(TRUE[k]);if(m.c[k].lo<=t&&t<=m.c[k].hi)cover[k]++}
 if(rep<5)o.p(`rep ${rep}: N ${m.N}, people ${m.G}, converged ${m.conv} in ${m.it} steps | a ${m.c.a.mult.toFixed(3)} [${m.c.a.lo.toFixed(3)}, ${m.c.a.hi.toFixed(3)}] | b ${m.c.b.mult.toFixed(3)} [${m.c.b.lo.toFixed(3)}, ${m.c.b.hi.toFixed(3)}] | c ${m.c.c.mult.toFixed(3)} [${m.c.c.lo.toFixed(3)}, ${m.c.c.hi.toFixed(3)}]`);rows0.push([m.c.a.mult,m.c.b.mult,m.c.c.mult])}
const mean=j=>rows0.reduce((s,x)=>s+x[j],0)/REPS;
o.p(`over ${REPS} simulated data sets (with extra post-level noise, so counts are overdispersed): mean estimate a ${mean(0).toFixed(3)} (true 1.649) | b ${mean(1).toFixed(3)} (true 0.741) | c ${mean(2).toFixed(3)} (true 1.000)`);
o.p(`95% intervals that contain the truth: a ${cover.a}/${REPS} | b ${cover.b}/${REPS} | c ${cover.c}/${REPS} (expect about ${Math.round(0.95*REPS)})`);
o.done();
