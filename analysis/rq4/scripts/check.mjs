// From rq4: node scripts/check.mjs > out/check.txt
import fs from 'node:fs';import assert from 'node:assert/strict';
const read=p=>fs.readFileSync(p,'utf8'),records=read('out/analysis.txt').trim().split('\n').map(JSON.parse),ledger=JSON.parse(read('numbers.json')),meta=records[0];
const orig=records.find(x=>x.kind==='samples'&&x.scope==='all'),pp=records.filter(x=>x.kind==='ppml');assert.deepEqual([orig.all.n,orig.all.g,orig.big.n,orig.bt.n,orig.rb.n],[90944,2303,70058,70047,87611]);assert.equal(pp.length,9);assert(pp.every(x=>x.step<1e-9&&x.scoreMax<.01));assert(records.at(-1).maxError<1e-8);console.log('PASS: locked samples, nine solver convergence tests and exact known-parameter check',records.at(-1).maxError);
const get=(scope,model,t,on)=>records.find(x=>x.scope===scope&&x.model===model&&x.t===t&&x.on===on);
const scopes=['all','half0','half1','2025','2026','age30'];let estimates=0;
for(const scope of scopes){const agg={A:189,B:168,C:42,...scope==='all'?{Bexact:126,D:189,DC:42}:{}};
 for(const [model,m] of Object.entries(agg)){
 const a=records.filter(x=>x.scope===scope&&x.model===model);assert.equal(a.length,m);assert.equal(new Set(a.map(x=>x.t+'|'+x.on)).size,m);estimates+=m;
 let p=0;for(const [j,x] of a.sort((u,v)=>u.p-v.p).entries()){
 p=Math.min(1,Math.max(p,x.p*(m-j)));assert.equal(x.adjP<.05,p<.05);assert(x.lo<x.value&&x.value<x.hi);const scale=model.startsWith('B')?v=>v:Math.exp;
 assert(Math.abs(x.lo-scale(x.b-1.96*x.se))<1e-10);assert(Math.abs(x.hi-scale(x.b+1.96*x.se))<1e-10);
 if(model==='C'||model==='DC'){let src=model==='C'?'A':'D';assert(Math.abs(x.value-get(scope,src,x.t,x.on).value/get(scope,src,x.t,'r').value)<1e-8);}
 }
 if(model==='C'||model==='DC'){const yes=a.filter(x=>x.adjP<.05),q=records.find(x=>x.scope===scope&&x.kind===model);assert.equal(yes.length,q.passed);assert.equal(new Set(yes.map(x=>x.t)).size,q.any);assert.equal(q.any+q.neither,21);if(scope==='all')assert.deepEqual([q.passed,q.any],model==='C'?[34,21]:[22,18]);}
 }
 if(scope!=='all'){for(const [j,k,d] of [[0,'s',-1],[4,'c',1],[3,'insightful',1],[1,'celebrate',1]]){const x=get(scope,'B',meta.key[j],k);assert(x.value*d>0&&x.adjP<.05);}assert(get(scope,'A',meta.key[4],'c').adjP>=.05);}
}
console.log('PASS:',estimates,'estimates, intervals and independently checked Holm decisions, paired identities, five sensitivity checks');
const flips=records.filter(x=>x.flip&&x.key);assert.equal(flips.length,5);assert(flips.every(x=>x.adjP>=.05||get('all','A',x.t,x.on).adjP>=.05));
let nEst=0;
assert.equal(new Set(ledger.map(x=>x.id)).size,ledger.length);
for(const row of ledger){assert.deepEqual(Object.keys(row),['id','text','value','lo','hi','n_posts','n_people','source']);assert.match(row.source,/^out\/analysis\.txt:\d+$/);const r=records[+row.source.split(':')[1]-1];assert(r);
 if(row.lo!==null){nEst++;assert.deepEqual([row.value,row.lo,row.hi,row.n_posts,row.n_people],[r.value,r.lo,r.hi,r.n,r.g]);}
 else {assert(JSON.stringify(r).includes(String(row.value)));}
}
assert.equal(nEst,65);console.log('PASS:',ledger.length,'ledger rows linked to output lines;',nEst,'estimates cited; all five reversal flags present');
