import {loadBench,L1,traits} from '../../lib.mjs';import {split,fit,report,errors,aggregate,count} from './core.mjs';import assert from 'node:assert/strict';
const rows=loadBench();for(const r of rows)r.y=L1(r);
for(const kind of ['followers','exploratory'])for(const how of ['random','last']){
 const follower=kind==='followers',sample=follower?rows.filter(r=>r.fc>0):rows;
 const [gs,tr,te]=split(sample,how),G=gs.length,id=kind+'_'+how;
 if(follower){assert.equal(G,637);assert.ok(gs.every(g=>new Set(g.map(r=>r.fc)).size===1))}
 const fs=follower?[fit(tr),fit(tr,[],'pid'),fit(tr,[['log followers',r=>Math.log(r.fc)]])]:[fit(tr,[],null,false),fit(tr,[],'pid',false),fit(tr,traits({time:true}),'pid',false)];
 const v=errors(gs,fs);count(id+'_n','Test posts',te.length,sample.length,G);
 report(id,w=>{const [n,s,q,m,p,c]=aggregate(v,w);return follower?{fraction:(m-c)/(m-p),author:1-p/m,followers:1-c/m}:{who:1-p/m,what:(p-c)/m,left:c/m,baseline:1-m/(q-s*s/n),author:1-p/(q-s*s/n),full:1-c/(q-s*s/n)}},G,te.length,2000,171208,follower?{fraction:'Fraction of author gain captured by log current followers',author:'Share removed by author on follower subset',followers:'Share removed by log followers'}:{who:'EXPLORATORY author gain vs training mean',what:'EXPLORATORY feature gain vs training mean',left:'EXPLORATORY remainder vs training mean',baseline:'EXPLORATORY training mean test R2',author:'EXPLORATORY author only test R2',full:'EXPLORATORY author and traits test R2 without month'});
}
