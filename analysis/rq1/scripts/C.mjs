import {loadBench,quantile,median,rng} from '../../lib.mjs';import {people,report,count,weights} from './core.mjs';
const rows=loadBench(),gs=people(rows),G=gs.length,R=rng(171204);
const authors=gs.map((g,i)=>({i,med:median(g.map(r=>r.r)),tie:R()})).sort((a,b)=>b.med-a.med||b.tie-a.tie);
const top=rows.map(r=>({r,tie:R()})).sort((a,b)=>b.r.r-a.r.r||b.tie-a.tie);
// For a sorted n-vector, q without position k is interpolated in the n-1 remaining values.
for(let i=0;i<G;i++){
 const a=[...gs[i]].sort((a,b)=>a.r-b.r);
 for(let k=0;k<a.length;k++){
  const get=j=>a[j+(j>=k?1:0)].r;const q=p=>{const t=p*(a.length-2),l=Math.floor(t),h=Math.ceil(t);return get(l)+(get(h)-get(l))*(t-l)};
  const r=a[k];r.i=i;r.below=r.r<q(.5);r.q3=r.r<q(.75);r.hit=r.r>=q(.9);
 }
}
for(const pct of [10,1]){
 const id='tail'+pct,n=Math.round(rows.length*pct/100),g=new Set(top.slice(0,n).map(o=>o.r.pid)).size;
 count(id+'_n','Top '+pct+'% posts',n,n,g);count(id+'_g','Distinct authors of these posts',g,n,g);count(id+'_cut','Reactions at sample cutoff',top[n-1].r.r,n,g);
 const stat=w=>{
  const hi=new Float64Array(G);let k=Math.round(.1*G),total=0;
  for(const {i} of authors){const use=Math.min(w[i],k);if(use)hi[i]=use/w[i];k-=use;total+=w[i]*gs[i].length}
  const take=Math.round(total*pct/100);let left=take,b=0,q=0,h=0,u=0;
  for(const {r} of top){const z=Math.min(w[r.i],left);if(!z)continue;b+=z*r.below;q+=z*r.q3;h+=z*r.hit;u+=z*hi[r.i];left-=z;if(!left)break}
  return {below:b/take,q75:q/take,hit:h/take,elite:u/take};
 };
 report(id,stat,G,n,2000,171205,{below:'Share below own leave-one-out median',q75:'Share below own leave-one-out 75th percentile',hit:'Share at or above own leave-one-out 90th percentile',elite:'Share written by authors with highest 10% of medians'},Object.fromEntries(['below','q75','hit','elite'].map(k=>[k,[n,g]])));
}
count('elite_n','Number of highest-median authors',Math.round(G*.1),rows.length,G);
