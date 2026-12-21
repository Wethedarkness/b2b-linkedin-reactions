// RQ2 A. Main table: standard model with timing on the locked sample. Holm across all rows.
import {loadBench,fe,traits,L1,holm} from '../../lib.mjs';
import {mkOut,ci,pfmt,people,traitCounts} from './_out.mjs';
const o=mkOut('01_main');const B=loadBench();const nP=people(B),nC=new Set(B.map(r=>r.cid)).size;
let ln=o.p(`LOCKED sample (loadBench()): posts ${B.length} | people ${nP} | companies ${nC}`);
o.num('sample.posts',{text:'posts in the locked sample',value:B.length,n_posts:B.length,n_people:nP},ln);o.num('sample.people',{text:'people in the locked sample',value:nP,n_posts:B.length,n_people:nP},ln);o.num('sample.companies',{text:'companies in the locked sample',value:nC,n_posts:B.length,n_people:nP},ln);
const y25=B.filter(r=>r.yr===2025).length,y26=B.filter(r=>r.yr===2026).length;ln=o.p(`by year: 2025 ${y25} | 2026 ${y26} | first post ${new Date(Math.min(...B.map(r=>r.t))*1000).toISOString().slice(0,10)} | last post ${new Date(Math.max(...B.map(r=>r.t))*1000).toISOString().slice(0,10)}`);
const rs=B.map(r=>r.r).sort((a,b)=>a-b);ln=o.p(`reactions per post: median ${rs[Math.floor(rs.length/2)]} | mean ${(rs.reduce((a,b)=>a+b,0)/rs.length).toFixed(1)} | p90 ${rs[Math.floor(rs.length*0.9)]} | p99 ${rs[Math.floor(rs.length*0.99)]} | max ${rs[rs.length-1]} | zero ${rs.filter(x=>x===0).length}`);
o.num('sample.median_r',{text:'median reactions per post',value:rs[Math.floor(rs.length/2)],n_posts:B.length,n_people:nP},ln);
const fm={};B.forEach(r=>fm[r.fmt]=(fm[r.fmt]||0)+1);o.p('format mix '+JSON.stringify(fm));

// ---- gate: the no-timing standard model must reproduce the reference values
const REF={'format: 1-2 images':1.22,'format: 3+ images':1.74,'format: video':1.16,'format: PDF document':0.98,'format: link card':0.69,'topic: personal_story':1.87,'topic: celebratory':2.11,'topic: hiring':1.83,'topic: company_update':1.61,'topic: event':1.22,'topic: meme':1.28,'topic: product_update':1.15,'topic: customer_highlight':1.08,'length: 300-799':1.17,'length: 800-1499':1.28,'length: 1500+':1.35,'ends with ?':0.87,'hashtags':0.95,'link in text':0.81,'tags a person':1.15,'tags a company':1.26};
o.p('');o.p('== GATE: standard model WITHOUT timing (traits()) vs reference values');
const m0=fe(B,traits(),[['reactions',L1]]);const c0=m0.res.reactions.coef;let bad=0;
for(const n of m0.names){const d=c0[n].mult-REF[n];const ok=Math.abs(d)<0.0101;if(!ok)bad++;o.p(`  ${n.padEnd(28)} ${ci(c0[n])}  ref ${REF[n].toFixed(2)}  diff ${d>=0?'+':''}${d.toFixed(3)}  ${ok?'ok':'MISMATCH'}`)}
o.p(`GATE ${bad?'FAILED: '+bad+' rows off by more than 0.01':'PASSED: all '+m0.names.length+' rows within 0.01 of the reference'} (N ${m0.N}, people ${m0.G})`);
if(bad){o.done();process.exit(1)}

// ---- main table
o.p('');o.p('== A. MAIN TABLE: standard model WITH timing, traits({time:true}); OLS of ln(1+reactions), person + calendar-month fixed effects, intervals clustered by person');
const F=traits({time:true});const m=fe(B,F,[['reactions',L1]]);const c=m.res.reactions.coef;const tc=traitCounts(B,F);
const items=m.names.map(n=>({name:n,log10p:c[n].log10p}));holm(items);const adj=Object.fromEntries(items.map(i=>[i.name,i]));
o.p(`N ${m.N} posts | ${m.G} people | ${m.names.length} rows | within R2 ${m.res.reactions.r2within.toFixed(4)} | Holm across all ${m.names.length} rows`);
o.p(`${'row'.padEnd(28)} ${'multiplier [95% interval]'.padEnd(28)} ${'b'.padStart(8)} ${'se'.padStart(7)} ${'z'.padStart(7)} ${'p'.padStart(10)} ${'Holm p'.padStart(10)} pass  ${'posts'.padStart(6)} ${'ppl both'.padStart(8)}`);
const fail=[];
for(const n of m.names){const x=c[n],a=adj[n];const pass=a.adjLog10p<Math.log10(0.05);if(!pass)fail.push(n);
 ln=o.p(`${n.padEnd(28)} ${ci(x).padEnd(28)} ${x.b.toFixed(4).padStart(8)} ${x.se.toFixed(4).padStart(7)} ${x.z.toFixed(2).padStart(7)} ${pfmt(x.log10p).padStart(10)} ${pfmt(a.adjLog10p).padStart(10)} ${pass?'yes ':'NO  '}  ${String(tc[n].posts).padStart(6)} ${String(tc[n].peopleBoth).padStart(8)}`);
 o.num('main.'+n,{text:`main model (with timing), ${n}: multiplier on 1+reactions vs baseline; ${tc[n].posts} posts have the trait, ${tc[n].peopleBoth} people have posts with and without it; Holm p ${pfmt(a.adjLog10p)} (${pass?'passes':'does not pass'})`,value:x.mult,lo:x.lo,hi:x.hi,n_posts:m.N,n_people:m.G,b:x.b,se:x.se,log10p:x.log10p,holmLog10p:a.adjLog10p,pass,traitPosts:tc[n].posts,traitPeople:tc[n].peopleBoth},ln)}
o.p('');ln=o.p(`ROWS PASSING Holm (adjusted p < 0.05): ${m.names.length-fail.length} of ${m.names.length}`);
o.num('main.npass',{text:'rows of the main table with Holm-adjusted p < 0.05',value:m.names.length-fail.length,n_posts:m.N,n_people:m.G},ln);o.num('main.nrows',{text:'rows in the main table (Holm family size)',value:m.names.length,n_posts:m.N,n_people:m.G},ln);
ln=o.p(`ROWS NOT PASSING (${fail.length}): ${fail.join(' | ')}`);o.num('main.nfail',{text:'rows of the main table that do not pass Holm: '+fail.join(', '),value:fail.length,n_posts:m.N,n_people:m.G},ln);
const content=m.names.filter(n=>!/^(day|hour)/.test(n));const cf=fail.filter(n=>!/^(day|hour)/.test(n));
ln=o.p(`of the ${content.length} non-timing rows, ${content.length-cf.length} pass; not passing: ${cf.join(' | ')||'none'}`);
o.num('main.content.npass',{text:'non-timing rows passing Holm',value:content.length-cf.length,n_posts:m.N,n_people:m.G},ln);o.num('main.content.nrows',{text:'non-timing rows',value:content.length,n_posts:m.N,n_people:m.G},ln);
o.p('');o.p('== adding timing changed the non-timing rows by (multiplier with timing minus without):');
let mx=0;for(const n of m0.names){const d=c[n].mult-c0[n].mult;if(Math.abs(d)>mx)mx=Math.abs(d);o.p(`  ${n.padEnd(28)} ${c0[n].mult.toFixed(3)} -> ${c[n].mult.toFixed(3)}  (${d>=0?'+':''}${d.toFixed(3)})`)}
ln=o.p(`largest change from adding timing: ${mx.toFixed(3)}`);o.num('main.timing_shift_max',{text:'largest change in any non-timing multiplier when weekday and hour rows are added',value:mx,n_posts:m.N,n_people:m.G},ln);
o.done();
