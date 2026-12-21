// B. Multipliers by year (person + month fixed effects inside each year, people with 10+ posts that year) and the formal 2021-22 vs 2025-26 change test.
import {load,YEARS,cnt,pyMin,nP,logger,fit,changeTest,T,TN,f2,pf,fe,traits,L1,LC,holm} from './common.mjs';
const {log,num,done}=logger('b_multipliers');const R=load();const P=pyMin(R,10);
log('B. MULTIPLIERS BY YEAR. no-topic model, outcome ln(1+reactions), person + calendar-month fixed effects, 95% intervals clustered by person.');
log('Sample: person-years with 10+ posts in that year:',P.length,'posts,',nP(P),'people. Baselines: text only (PDFs sit here), under 300 characters.');
// ---- B1 by year
const Y={};for(const y of YEARS){const a=P.filter(r=>r.yr===y);Y[y]={m:fit(a),n:a.length,g:nP(a),rows:a}}
for(const on of ['reactions','comments']){log(`\nB1. ${on}: multiplier [95% interval] by year`);log('trait'.padEnd(22)+YEARS.map(y=>String(y).padStart(20)).join(''));
 for(const n of TN){log(n.padEnd(22)+YEARS.map(y=>f2(Y[y].m.res[on].coef[n]).padStart(20)).join(''));
  for(const y of YEARS){const c=Y[y].m.res[on].coef[n];if(c)num(`B1.${on}.${n}.${y}`,c.mult,c.lo,c.hi,Y[y].n,Y[y].g,`${on} multiplier, ${n}, year ${y}, people with 10+ posts that year`)}}
 log('posts'.padEnd(22)+YEARS.map(y=>String(Y[y].n).padStart(20)).join(''));log('people'.padEnd(22)+YEARS.map(y=>String(Y[y].g).padStart(20)).join(''));
 log('posts with trait:');for(const [n,f] of T)log('  '+n.padEnd(20)+YEARS.map(y=>String(Y[y].rows.filter(f).length).padStart(20)).join(''));
 log('within-person R2 of the 10 traits (after person + month)'.padEnd(22)+YEARS.map(y=>Y[y].m.res[on].r2within.toFixed(3).padStart(10)).join(''));
 for(const y of YEARS)num(`B1.${on}.r2within.${y}`,Y[y].m.res[on].r2within,null,null,Y[y].n,Y[y].g,`within-person R2 of the 10 traits, ${on}, ${y}`)}
// ---- B2 pooled change test
const per=r=>r.yr<=2022?0:r.yr>=2025?1:-1;
function run(tag,title,rows,feKey,T2=T,families=['reactions','comments']){const a=rows.filter(r=>per(r)>=0);for(const r of a)r.late=per(r);const n0=a.filter(r=>r.late===0),n1=a.filter(r=>r.late===1);
 const both=[...new Set(n0.map(r=>r.pid))].filter(p=>n1.some?true:false);const s1=new Set(n1.map(r=>r.pid));const nb=[...new Set(n0.map(r=>r.pid))].filter(p=>s1.has(p)).length;
 const ct=changeTest(a,T2,feKey);log(`\n${tag}. ${title}`);log(`posts ${ct.N} (2021-22: ${n0.length}, 2025-26: ${n1.length}), people ${ct.G} (2021-22: ${nP(n0)}, 2025-26: ${nP(n1)}, in both: ${nb})`);
 for(const on of families){log(`  outcome ${on}: trait | 2021-22 multiplier | 2025-26 multiplier | ratio late/early | z | p | Holm p (m=${Object.keys(ct.res[on]).length})`);
  for(const [n,v] of Object.entries(ct.res[on])){log('  '+n.padEnd(22)+f2(v.early).padStart(20)+f2(v.late).padStart(20)+f2(v.ratio).padStart(20)+v.ratio.z.toFixed(2).padStart(8)+pf(v.ratio.p).padStart(10)+pf(v.ratio.adjP).padStart(10)+(v.ratio.adjP<0.05?'  MOVED':(v.ratio.lo>=0.8&&v.ratio.hi<=1.25?'  did not move (inside 0.80-1.25)':'  not determined')));
   num(`${tag}.${on}.${n}.early`,v.early.mult,v.early.lo,v.early.hi,n0.length,nP(n0),`${on} multiplier 2021-22, ${n} (${title})`);
   num(`${tag}.${on}.${n}.late`,v.late.mult,v.late.lo,v.late.hi,n1.length,nP(n1),`${on} multiplier 2025-26, ${n} (${title})`);
   num(`${tag}.${on}.${n}.ratio`,v.ratio.mult,v.ratio.lo,v.ratio.hi,ct.N,ct.G,`${on}: ratio of multipliers 2025-26 over 2021-22, ${n} (${title})`);
   num(`${tag}.${on}.${n}.holm`,v.ratio.adjP,null,null,ct.N,ct.G,`${on}: Holm-adjusted p of the change, ${n} (${title})`);
   num(`${tag}.${on}.${n}.z`,v.ratio.z,null,null,ct.N,ct.G,`${on}: z of the change, ${n} (${title})`)}}
 num(`${tag}.N`,ct.N,null,null,ct.N,ct.G,`posts in the pooled change model (${title})`);num(`${tag}.G`,ct.G,null,null,ct.N,ct.G,`people in the pooled change model (${title})`);num(`${tag}.both`,nb,null,null,ct.N,nb,`people with posts in both periods (${title})`);
 num(`${tag}.N0`,n0.length,null,null,n0.length,nP(n0),`posts 2021-22 (${title})`);num(`${tag}.N1`,n1.length,null,null,n1.length,nP(n1),`posts 2025-26 (${title})`);num(`${tag}.G0`,nP(n0),null,null,n0.length,nP(n0),`people 2021-22 (${title})`);num(`${tag}.G1`,nP(n1),null,null,n1.length,nP(n1),`people 2025-26 (${title})`);
 return ct}
const main=run('B2','MAIN change test: person-years with 10+ posts, person-by-period + month fixed effects',P,r=>r.pid+'|'+r.late);
// ---- B3 specification checks
const s1=run('B3i','check: person-by-YEAR fixed effects',P,r=>r.py,T,['reactions']);
const s2=run('B3ii','check: all posts, no 10+ rule',R,r=>r.pid+'|'+r.late,T,['reactions']);
const TT=traits({topic:false,tags:false,time:true}).filter(([n])=>n!=='format: PDF document');
const s3=run('B3iii','check: weekday and hour-band rows added (21 rows; Holm column here is across all 21)',P,r=>r.pid+'|'+r.late,TT,['reactions']);
log('\nB3 summary. ratio (2025-26 over 2021-22) for reactions under each specification');log('trait'.padEnd(22)+'main'.padStart(20)+'person-by-year FE'.padStart(20)+'all posts'.padStart(20)+'+ timing rows'.padStart(20));
for(const n of TN)log(n.padEnd(22)+[main,s1,s2,s3].map(c=>f2(c.res.reactions[n].ratio).padStart(20)).join(''));
// timing rows: own Holm family (m = 11)
{const o=s3.res.reactions;const items=Object.keys(o).filter(n=>n.startsWith('day:')||n.startsWith('hour:')).map(n=>({name:n,log10p:o[n].ratio.log10p}));holm(items);
 log('\nB3iii timing rows (secondary family, Holm m='+items.length+'): 2021-22 | 2025-26 | ratio | Holm p');for(const it of items){const v=o[it.name];log('  '+it.name.padEnd(22)+f2(v.early).padStart(20)+f2(v.late).padStart(20)+f2(v.ratio).padStart(20)+pf(it.adjP).padStart(10));num(`B3iii.timing.${it.name}.holm`,it.adjP,null,null,s3.N,s3.G,`Holm p (m=11 timing rows) of the change, ${it.name}`)}}
// ---- B3iv linear trend, all six years, person-by-year FE
{const feats=[];for(const [n,f] of T){feats.push([n,f]);feats.push([n+' x trend',r=>f(r)?(r.yr-2021)/5:0])}
 const m=fe(P,feats,[['reactions',L1],['comments',LC]],{fe:[r=>r.py,r=>r.mo]});log(`\nB3iv. linear trend, all six years, person-by-year + month fixed effects. posts ${m.N}, people ${m.G}. Column = fitted multiplier ratio 2026 over 2021 (trend x 5 years)`);
 for(const on of ['reactions','comments']){const items=TN.map(n=>({name:n,log10p:m.res[on].coef[n+' x trend'].log10p}));holm(items);log('  outcome '+on+': trait | fitted 2021 multiplier | ratio 2026/2021 from trend | Holm p (m=10)');
  for(const it of items){const c=m.res[on].coef[it.name+' x trend'];log('  '+it.name.padEnd(22)+f2(m.res[on].coef[it.name]).padStart(20)+f2(c).padStart(20)+pf(it.adjP).padStart(10));
   num(`B3iv.${on}.${it.name}.trend`,c.mult,c.lo,c.hi,m.N,m.G,`${on}: fitted ratio of multipliers 2026 over 2021 from a linear trend, ${it.name}`);num(`B3iv.${on}.${it.name}.holm`,it.adjP,null,null,m.N,m.G,`${on}: Holm p of the linear trend, ${it.name}`)}}}
// ---- rule-based pick for F
{const o=main.res.reactions;const sig=Object.entries(o).filter(([n,v])=>v.ratio.adjP<0.05).sort((a,b)=>Math.abs(b[1].ratio.z)-Math.abs(a[1].ratio.z));const ns=Object.entries(o).filter(([n,v])=>v.ratio.adjP>=0.05).sort((a,b)=>(a[1].ratio.hi/a[1].ratio.lo)-(b[1].ratio.hi/b[1].ratio.lo));
 log('\nPICK FOR F (prespecified rule): clearest changed =',sig.length?sig[0][0]:'NONE','| clearest did not change =',ns.length?ns[0][0]:'NONE');
 log('moved after Holm:',sig.map(x=>x[0]).join('; ')||'none');log('not moved after Holm:',ns.map(x=>x[0]+(x[1].ratio.lo>=0.8&&x[1].ratio.hi<=1.25?' (inside 0.80-1.25)':' (not determined)')).join('; ')||'none')}
done();
