import {loadBench,L1,traits,median,rng} from '../../lib.mjs';import {people,fit,report,count,shuffle,ranks,vec} from './core.mjs';import assert from 'node:assert/strict';
const rows=loadBench(),gs=people(rows),G=gs.length,N=rows.length-G,R=rng(171206),J=250;
for(const r of rows)r.y=L1(r);const f=fit(rows,traits({time:true}),'pid',true,true);
const sums=[],hit=[];let nh=0,gh=0,mx=0;
for(const g of gs){
 const v=g.map(r=>r.y-f(r));mx=Math.max(mx,Math.abs(v.reduce((x,y)=>x+y)/v.length));
 const a=vec(4*(J+1));for(let j=0;j<=J;j++){
  if(j)shuffle(v,R);let x=0,y=0,xx=0,xy=0;
  for(let i=1;i<v.length;i++){x+=v[i-1];y+=v[i];xx+=v[i-1]**2;xy+=v[i-1]*v[i]}
  a[4*j]=x;a[4*j+1]=y;a[4*j+2]=xx;a[4*j+3]=xy;
 }sums.push(a);
 ranks(g,(r,p)=>r.rank=p);const sorted=g.map(r=>r.r).sort((a,b)=>a-b),h=[];
 for(let i=0;i<g.length-1;i++){const z=g[i].r,ix=sorted.indexOf(z),q=.9*(g.length-2),l=Math.floor(q),u=Math.ceil(q),x=sorted[l+(l>=ix?1:0)],y=sorted[u+(u>=ix?1:0)];if(z>=x+(q-l)*(y-x))h.push(g[i+1].rank*100)}
 hit.push(h);nh+=h.length;gh+=+(h.length>0);
}
assert.ok(mx<1e-9);console.log('Max abs within-person mean residual',mx,'permutations',J,'seed',171206);
count('pairs','Adjacent pairs',N,rows.length,G);count('next_n','Posts after own top-decile post',nh,nh,gh);count('next_g','People with a next post after own top-decile post',gh,nh,gh);
report('lag',w=>{let n=0;const s=vec(4*(J+1)),h=[];for(let i=0;i<G;i++){const u=w[i];if(!u)continue;n+=u*(gs[i].length-1);const a=sums[i];for(let k=0;k<s.length;k++)s[k]+=u*a[k];for(let j=0;j<u;j++)h.push(...hit[i])}
 const slope=k=>(s[k+3]-s[k]*s[k+1]/n)/(s[k+2]-s[k]**2/n);const actual=slope(0);let perm=0;for(let j=1;j<=J;j++)perm+=slope(4*j)/J;return {actual,perm,gap:actual-perm,next:median(h)}
},G,rows.length,1000,171207,{actual:'OLS slope of next residual on current',perm:'Mean slope over 250 within-author shuffles',gap:'Observed minus average shuffled slope',next:'Median within-author percentile after own top-decile reaction count'},{next:[nh,gh]});
