import {loadBench,L1} from '../../lib.mjs';import {split,fit,report,errors,aggregate,count} from './core.mjs';
const rows=loadBench();for(const r of rows)r.y=L1(r);
for(const how of ['random','last']){
 const [gs,tr,te]=split(rows,how),G=gs.length,id='firm_'+how;
 const M=fit(tr),P=fit(tr,[],'pid'),C=fit(tr,[],'cid'),v=errors(gs,[M,P,C]);
 report(id,w=>{const [n,s,q,m,p,c]=aggregate(v,w);return {r2:1-c/(q-s*s/n),firm:1-c/m,within:(c-p)/m,fraction:(m-c)/(m-p),gain:(c-p)/(q-s*s/n)}},G,te.length,2000,171202,{r2:'Month + company test R2',firm:'Company share of month error',within:'Further share of month error removed by switching to author',fraction:'Fraction of author gain captured by company',gain:'R2 advantage of author over firm'});
 // Pool only training posts of other people at the same firm, removing pooled calendar means first.
 const companies=new Map(),pairs=new Map(),pair=r=>r.pid+'|'+r.cid;
 for(const r of tr)for(const [a,k] of [[companies,r.cid],[pairs,pair(r)]]){if(!a.has(k))a.set(k,[0,0]);const z=a.get(k);z[0]++;z[1]+=r.y-M(r)}
 const peers=r=>{const [n,v]=companies.get(r.cid)??[0,0],[a,b]=pairs.get(pair(r))??[0,0];return n>a?(v-b)/(n-a):null};
 const sub=gs.map(g=>g.filter(r=>r.test&&peers(r)!=null)).filter(g=>g.length);const V=errors(sub,[M,P,r=>M(r)+peers(r)]),N=sub.reduce((n,g)=>n+g.length,0);
 count(id+'_peer_n','Test posts with teammate training rows',N,N,sub.length);count(id+'_peer_g','Authors with an eligible test post',sub.length,N,sub.length);count(id+'_unseen','Test posts with no firm training data',te.filter(r=>!companies.has(r.cid)).length,te.length,G);
 report(id+'_peer',w=>{const [n,s,q,m,p,c]=aggregate(V,w);return {share:1-c/m,person:1-p/m,fraction:(m-c)/(m-p)}},sub.length,N,2000,171203,{share:'Month error removed by peer-only adjustment',person:'Month error removed by author on matched subset',fraction:'Fraction of person gain captured by peer adjustment'});
}
