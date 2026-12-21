// F. Break tests: the B2 change test inside each company half and inside each cohort (posted in 2021 vs first post 2022 or later).
import {load,YEARS,pyMin,nP,logger,changeTest,printChange,printTrend,omnibus,period,pf,pct,median,TN,f2,balancedSet} from './common.mjs';
const L=logger('f_break');const {log,num,done}=L;const R=load();const P=pyMin(R,10);const in21=new Set(R.filter(r=>r.yr===2021).map(r=>r.pid));
log('F. BREAK TESTS. Selection rule applied to out/b_multipliers.txt: no row moved after Holm, so there is no "clearest changed" multiplier.');
log('I test (a) the row closest to a change = largest |z| in B2 = format: link card, plus the other four rows with unadjusted p < 0.05; (b) the clearest "did not change" = hashtags (narrowest ratio interval); (c) the habit changes of A, which are the clearest "it changed" finding overall.');
const S={half0:P.filter(r=>r.half===0),half1:P.filter(r=>r.half===1),cohort2021:P.filter(r=>in21.has(r.pid)),later:P.filter(r=>!in21.has(r.pid))};
log('\nsplit sizes (person-years with 10+ posts): '+Object.entries(S).map(([k,a])=>`${k}: ${a.length} posts, ${nP(a)} people`).join(' | '));
const C={};for(const [k,a] of Object.entries(S))C[k]=printChange(L,'F.'+k,`change test in ${k}`,a,{outcomes:['reactions']});
const Tr={};for(const [k,a] of Object.entries(S))Tr[k]=printTrend(L,'Ft.'+k,`trend in ${k}`,a,['reactions']);
log('\nF summary, reactions. ratio of multipliers 2025-26 over 2021-22 by split (later entrants: 2021-22 = their 2022 posts only)');log('trait'.padEnd(22)+Object.keys(S).map(k=>k.padStart(20)).join(''));
for(const n of TN)log(n.padEnd(22)+Object.keys(S).map(k=>(C[k]?f2(C[k].res.reactions[n].ratio):'-').padStart(20)).join(''));
log('\nF summary, reactions. 2025-26 multipliers by split');log('trait'.padEnd(22)+Object.keys(S).map(k=>k.padStart(20)).join(''));
for(const n of TN)log(n.padEnd(22)+Object.keys(S).map(k=>(C[k]?f2(C[k].res.reactions[n].late):'-').padStart(20)).join(''));
log('\nF summary, reactions. fitted trend ratio 2026 over 2021 (person-by-year fixed effects) by split');log('trait'.padEnd(22)+Object.keys(S).map(k=>k.padStart(20)).join(''));
for(const n of TN)log(n.padEnd(22)+Object.keys(S).map(k=>f2(Tr[k].res.reactions.coef[n+' x trend']).padStart(20)).join(''));
// difference between halves in the change (z of the difference of two independent estimates)
log('\nF. do the two company halves disagree about the change? z of (half1 change - half0 change), independent samples');
for(const n of TN){const a=C.half0.res.reactions[n].ratio,b=C.half1.res.reactions[n].ratio;const z=(b.b-a.b)/Math.sqrt(a.se*a.se+b.se*b.se);log('  '+n.padEnd(22)+'z = '+z.toFixed(2));num(`F.halfdiff.${n}.z`,z,null,null,null,null,`z of the difference between company halves in the change, ${n}`)}
// omnibus (EXPLORATORY)
log('\nF-omnibus (EXPLORATORY, added after seeing B): Wald test that all 10 trait x period interactions are zero (reactions)');
for(const [k,a0] of [['main (10+ posts)',P],['all posts',R],...Object.entries(S)]){const a=a0.filter(r=>period(r)>=0);for(const r of a)r.late=period(r);const o=omnibus(a);log(`  ${k.padEnd(18)} chi2(${o.df}) = ${o.chi2.toFixed(1)}  p = ${pf(o.p)}  posts ${o.N} people ${o.G}`);num(`F.omnibus.${k}.chi2`,o.chi2,null,null,o.N,o.G,`EXPLORATORY omnibus chi2(10), ${k}`);num(`F.omnibus.${k}.p`,o.p,null,null,o.N,o.G,`EXPLORATORY omnibus p, ${k}`)}
// (c) habits by split
log('\nF-habits (added after B: the rule found no changed multiplier, so the habit change of A is the clearest change to test). the habit change inside each split (all posts): % with hashtags | % link card | % under 300 characters | median length, 2021 -> 2026 (later entrants: first column = 2022)');
const SA={half0:R.filter(r=>r.half===0),half1:R.filter(r=>r.half===1),cohort2021:R.filter(r=>in21.has(r.pid)),later:R.filter(r=>!in21.has(r.pid))};
for(const [k,a] of Object.entries(SA)){const y0=k==='later'?2022:2021;const e=a.filter(r=>r.yr===y0),l=a.filter(r=>r.yr===2026);const sh=(x,f)=>100*x.filter(f).length/x.length;
 log(`  ${k.padEnd(12)} hashtags ${sh(e,r=>r.hash).toFixed(1)} -> ${sh(l,r=>r.hash).toFixed(1)} | link card ${sh(e,r=>r.fmt==='link card').toFixed(1)} -> ${sh(l,r=>r.fmt==='link card').toFixed(1)} | <300 ${sh(e,r=>r.lb==='<300').toFixed(1)} -> ${sh(l,r=>r.lb==='<300').toFixed(1)} | median length ${median(e.map(r=>r.len))} -> ${median(l.map(r=>r.len))} | posts ${e.length} -> ${l.length}, people ${nP(e)} -> ${nP(l)}`);
 num(`F.habit.${k}.hash.first`,sh(e,r=>r.hash),null,null,e.length,nP(e),`% of posts with hashtags, ${y0}, ${k}`);num(`F.habit.${k}.hash.2026`,sh(l,r=>r.hash),null,null,l.length,nP(l),`% of posts with hashtags, 2026, ${k}`);
 num(`F.habit.${k}.card.first`,sh(e,r=>r.fmt==='link card'),null,null,e.length,nP(e),`% link card, ${y0}, ${k}`);num(`F.habit.${k}.card.2026`,sh(l,r=>r.fmt==='link card'),null,null,l.length,nP(l),`% link card, 2026, ${k}`);
 num(`F.habit.${k}.medlen.first`,median(e.map(r=>r.len)),null,null,e.length,nP(e),`median length, ${y0}, ${k}`);num(`F.habit.${k}.medlen.2026`,median(l.map(r=>r.len)),null,null,l.length,nP(l),`median length, 2026, ${k}`)}
// within-person habit change with a person-level bootstrap interval: balanced panel, change in each person's own share 2021 -> 2026
{const bal=balancedSet(R,5);const per=new Map();for(const r of R){if(!bal.has(r.pid)||(r.yr!==2021&&r.yr!==2026))continue;let o=per.get(r.pid);if(!o){o={2021:[],2026:[]};per.set(r.pid,o)}o[r.yr].push(r)}
 log('\nF-habits within person (added after B, same reason; balanced panel, '+per.size+' people): mean of each person\'s own change 2021 -> 2026, 95% interval = t interval across people');
 for(const [n,f] of [['% with hashtags',r=>r.hash?100:0],['% link card',r=>r.fmt==='link card'?100:0],['% under 300 characters',r=>r.lb==='<300'?100:0],['% 1-2 images',r=>r.fmt==='1-2 images'?100:0],['% ends with ?',r=>r.q?100:0],['mean ln(length)',r=>Math.log(r.len)]]){
  const d=[...per.values()].map(o=>o[2026].reduce((s,r)=>s+f(r),0)/o[2026].length-o[2021].reduce((s,r)=>s+f(r),0)/o[2021].length);const m=d.reduce((s,x)=>s+x,0)/d.length;const sd=Math.sqrt(d.reduce((s,x)=>s+(x-m)*(x-m),0)/(d.length-1));const se=sd/Math.sqrt(d.length);
  log(`  ${n.padEnd(24)} mean change ${m.toFixed(2)} [${(m-1.96*se).toFixed(2)}, ${(m+1.96*se).toFixed(2)}]  share of people who went down: ${pct(d.filter(x=>x<0).length,d.length)}%`);num(`F.within.${n}`,m,m-1.96*se,m+1.96*se,[...per.values()].reduce((s,o)=>s+o[2021].length+o[2026].length,0),per.size,`balanced panel: mean within-person change 2021 to 2026, ${n}`);
  num(`F.within.${n}.down`,100*d.filter(x=>x<0).length/d.length,null,null,null,per.size,`balanced panel: % of people whose own value went down 2021 to 2026, ${n}`)}}
// F.now: inside 2025-26, people who only appear after 2021 vs people who posted in 2021 (same period, different people)
{const rows=P.filter(r=>r.yr>=2025);for(const r of rows)r.late=in21.has(r.pid)?0:1;const ct=changeTest(rows,undefined,r=>r.pid);const a=rows.filter(r=>r.late===0),b=rows.filter(r=>r.late===1);
 log(`\nF.now (EXPLORATORY, added after seeing the F splits). 2025-26 only: people who posted in 2021 (${a.length} posts, ${nP(a)} people) vs people who only appear later (${b.length} posts, ${nP(b)} people). person + month fixed effects, trait x later-entrant interactions, Holm m=10`);
 log("  trait | posted in 2021 | only appear later | ratio later/2021 cohort | p | Holm p");
 for(const [n,v] of Object.entries(ct.res.reactions)){log("  "+n.padEnd(22)+f2(v.early).padStart(20)+f2(v.late).padStart(20)+f2(v.ratio).padStart(20)+pf(v.ratio.p).padStart(10)+pf(v.ratio.adjP).padStart(10)+(v.ratio.adjP<0.05?"  DIFFERENT":""));
  num(`F.now.${n}.cohort2021`,v.early.mult,v.early.lo,v.early.hi,a.length,nP(a),`reactions multiplier in 2025-26, people who posted in 2021, ${n}`);num(`F.now.${n}.later`,v.late.mult,v.late.lo,v.late.hi,b.length,nP(b),`reactions multiplier in 2025-26, people who only appear after 2021, ${n}`);
  num(`F.now.${n}.ratio`,v.ratio.mult,v.ratio.lo,v.ratio.hi,ct.N,ct.G,`2025-26: ratio of multipliers, later entrants over the 2021 cohort, ${n}`);num(`F.now.${n}.holm`,v.ratio.adjP,null,null,ct.N,ct.G,`2025-26: Holm p of the cohort difference, ${n}`)}
 num("F.now.N.later",b.length,null,null,b.length,nP(b),"posts in 2025-26 by people who only appear after 2021 (10+ posts in the year)");num("F.now.G.later",nP(b),null,null,b.length,nP(b),"people who only appear after 2021 with 10+ posts in a year of 2025-26");
 num("F.now.N.cohort2021",a.length,null,null,a.length,nP(a),"posts in 2025-26 by people who posted in 2021 (10+ posts in the year)");num("F.now.G.cohort2021",nP(a),null,null,a.length,nP(a),"people who posted in 2021 with 10+ posts in a year of 2025-26")}
done();
