// RQ2 C. Second data source: no-topic, no-tags model on the backfill 2025-26 next to the same model on the benchmark.
import {loadBench,loadBackfill,fe,traits,L1} from '../../lib.mjs';
import {mkOut,people} from './_out.mjs';
const o=mkOut('03_backfill');const T=traits({topic:false,tags:false});
const BF=loadBackfill({fromYear:2025,minPosts:10});const B=loadBench();
const Bpdf=B.map(r=>r.fmt==='PDF document'?{...r,fmt:'text only'}:r); // what the backfill would see: PDF posts show up as text only
const run=(rows,desc,key)=>{const m=fe(rows,T,[['reactions',L1]]);return {key,desc,N:m.N,G:m.G,c:m.res.reactions.coef}};
const cols=[run(BF,'backfill 2025-26, loadBackfill({fromYear:2025,minPosts:10})','bf'),run(B,'benchmark locked sample, same model (PDF as its own format)','bench'),run(Bpdf,'benchmark locked sample, PDF posts recoded to text only (as the backfill sees them)','benchpdf')];
o.p('== C. SECOND DATA SOURCE. Model: traits({topic:false,tags:false}) = format, length, ends with ?, hashtags, link in text; person + calendar-month fixed effects; no topic, no tags, no timing');
for(const c of cols){const ln=o.p(`column ${c.key.padEnd(9)} ${c.desc}: N ${c.N} posts, ${c.G} people`);o.num(`bf.${c.key}.N`,{text:'posts, '+c.desc,value:c.N,n_posts:c.N,n_people:c.G},ln);o.num(`bf.${c.key}.G`,{text:'people, '+c.desc,value:c.G,n_posts:c.N,n_people:c.G},ln)}
const bp=new Set(BF.map(r=>r.pid)),pp=new Set(B.map(r=>r.pid));let both=0;for(const p of bp)if(pp.has(p))both++;
let ln=o.p(`people overlap by person id (not a post match): ${both} of the ${bp.size} backfill people are also in the benchmark locked sample (${pp.size} people)`);o.num('bf.overlap_people',{text:'backfill 2025-26 people who are also in the benchmark locked sample (same person id)',value:both,n_posts:BF.length,n_people:bp.size},ln);
o.p(`backfill window: ${new Date(Math.min(...BF.map(r=>r.t))*1000).toISOString().slice(0,10)} to ${new Date(Math.max(...BF.map(r=>r.t))*1000).toISOString().slice(0,10)} | benchmark window: ${new Date(Math.min(...B.map(r=>r.t))*1000).toISOString().slice(0,10)} to ${new Date(Math.max(...B.map(r=>r.t))*1000).toISOString().slice(0,10)}`);
const fm={};BF.forEach(r=>fm[r.fmt]=(fm[r.fmt]||0)+1);o.p('backfill format mix '+JSON.stringify(fm));
o.p('');const cell=(c,n)=>{const x=c.c[n];return x?`${x.mult.toFixed(3)} [${x.lo.toFixed(3)}, ${x.hi.toFixed(3)}]`:'- (not visible)'};
o.p(`${'row'.padEnd(24)}${'backfill'.padEnd(24)}${'benchmark'.padEnd(24)}${'benchmark, PDF as text'.padEnd(24)} same side of 1.00 | intervals overlap (backfill vs benchmark PDF-as-text)`);
const names=Object.keys(cols[1].c);let same=0,ov=0,cmp=0;const dis=[];
for(const n of names){const a=cols[0].c[n],b=cols[2].c[n];let s='-',v='-';if(a&&b){cmp++;const ss=Math.sign(a.b)===Math.sign(b.b);const oo=a.lo<=b.hi&&b.lo<=a.hi;if(ss)same++;if(oo)ov++;else dis.push(n);s=ss?'yes':'NO';v=oo?'yes':'NO'}
 ln=o.p(`${n.padEnd(24)}${cell(cols[0],n).padEnd(24)}${cell(cols[1],n).padEnd(24)}${cell(cols[2],n).padEnd(24)} ${s.padEnd(18)} ${v}`);
 for(const c of cols){const x=c.c[n];if(x)o.num(`bf.${c.key}.${n}`,{text:`${c.desc}; row ${n}`,value:x.mult,lo:x.lo,hi:x.hi,n_posts:c.N,n_people:c.G},ln)}}
o.p('');ln=o.p(`rows compared ${cmp}: same side of 1.00 in ${same}; 95% intervals overlap in ${ov}; intervals do NOT overlap for: ${dis.join(' | ')||'none'}`);
o.num('bf.ncmp',{text:'rows compared between backfill and benchmark',value:cmp,n_posts:cols[0].N,n_people:cols[0].G},ln);o.num('bf.nsame',{text:'rows on the same side of 1.00 in both sources',value:same,n_posts:cols[0].N,n_people:cols[0].G},ln);o.num('bf.noverlap',{text:'rows whose 95% intervals overlap between the two sources; not overlapping: '+(dis.join(', ')||'none'),value:ov,n_posts:cols[0].N,n_people:cols[0].G},ln);
const sig=names.filter(n=>cols[0].c[n]&&(cols[0].c[n].lo>1||cols[0].c[n].hi<1));ln=o.p(`backfill rows whose own 95% interval excludes 1.00: ${sig.length} of ${cmp} (${sig.join(' | ')})`);o.num('bf.nsig',{text:'backfill rows whose 95% interval excludes 1.00',value:sig.length,n_posts:cols[0].N,n_people:cols[0].G},ln);
o.p('');o.p('SAME POSTS IN BOTH SOURCES: see out/historical.txt, lines 3 and 4 (32,795 posts by 782 people matched by activity id: the same model gives 0.75 vs 0.75 link card, 0.91 vs 0.91 hashtags, 0.76 vs 0.76 ends with ?, 1.87 vs 1.88 3+ images).');
o.done();
