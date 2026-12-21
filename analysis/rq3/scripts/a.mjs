import {loadBench,fe,traits,L1,fx,FORMATS,TOPICS,OCCASION,LENS} from '../../lib.mjs';
import assert from 'node:assert/strict';
const rows=loadBench(), n=(a,k)=>new Set(a.map(r=>r[k])).size;
const emit=o=>console.log(JSON.stringify(o));
assert.deepEqual([rows.length,n(rows,'pid'),n(rows,'cid')],[90944,2303,587]);
assert(rows.every(r=>r.age>=14&&!r.rep&&r.len>0&&r.r>=0&&(TOPICS.includes(r.cat)||r.cat==='')&&FORMATS.includes(r.fmt)&&r.occ===OCCASION.includes(r.cat)));
assert.equal(rows.filter(r=>r.cat==='').length,1);assert.equal(n(rows,'id'),rows.length);
emit({id:'sample',blank:rows.filter(r=>r.cat==='').length,posts:rows.length,people:n(rows,'pid'),companies:n(rows,'cid'),bands:LENS,topics:TOPICS,occasion:OCCASION,years:[...new Set(rows.map(r=>r.yr))].sort()});
const byFmt=FORMATS.map((fmt,i)=>{
 const a=rows.filter(r=>r.fmt===fmt), posts=a.length, people=n(a,'pid');
 const stats={};for(const label of ['occ','tagP','tagC',...TOPICS]){
 const f=TOPICS.includes(label)?r=>r.cat===label:r=>r[label];
 const count=a.filter(f).length,p=count/posts, s=new Map();
 for(const r of a)s.set(r.pid,(s.get(r.pid)||0)+Number(f(r))-p);
 const se=Math.sqrt([...s.values()].reduce((m,x)=>m+x*x,0)*people/(people-1))/posts;
 stats[label]={count,value:100*p,lo:Math.max(0,100*(p-1.96*se)),hi:Math.min(100,100*(p+1.96*se))};
 }
 assert.equal(TOPICS.reduce((m,x)=>m+stats[x].count,0),posts-a.filter(r=>!r.cat).length);assert.equal(OCCASION.reduce((m,x)=>m+stats[x].count,0),stats.occ.count);
 emit({id:`a${i}`,fmt,posts,people,blank:a.filter(r=>!r.cat).length,stats});return posts;
});assert.deepEqual(byFmt,[20041,39498,5579,10164,1163,14499]);
const model=fe(rows,traits(),[['reactions',L1]]), c=model.res.reactions.coef;
const expected=[1.22,1.74,1.16,0.98,0.69,1.87,2.11,1.83,1.22,1.61,1.15,1.08,1.28,1.17,1.28,1.35,0.87,0.95,0.81,1.15,1.26];
const intervals={0:[1.19,1.25],1:[1.68,1.80],2:[1.11,1.21],3:[.92,1.05],4:[.67,.71],5:[1.81,1.93],16:[.84,.90],17:[.93,.98],18:[.78,.83]};
for (const [j,name] of model.names.entries())emit({id:`reference${j}`,name,estimate:fx(c[name]),exact:c[name].mult,expected:expected[j],limits:intervals[j]});
assert.deepEqual(model.names.map(k=>+c[k].mult.toFixed(2)),expected.map((v,i)=>i===15?1.36:v));
for(const [j,ci] of Object.entries(intervals))assert.deepEqual(['lo','hi'].map(k=>+c[model.names[j]][k].toFixed(2)),ci);
emit({id:'referenceCheck',ok:true,exception:'length 1500+ rounds to 1.36 vs 1.35 in reference, other 20 values and 9 intervals match'});
const omit=fe(rows.filter(r=>r.cat),traits(),[['reactions',L1]]);emit({id:'blankDiagnostic',label:'EXPLORATORY: excluding single empty topic',posts:omit.N,people:omit.G,estimate:omit.res.reactions.coef['length: 1500+']});
