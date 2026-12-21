import {rng,traits,quantile,L1,fe} from '../../lib.mjs';
import assert from 'node:assert/strict';
export const vec=n=>new Float64Array(n),seq=n=>Array.from({length:n},(_,i)=>i);
const hash=s=>[...String(s)].reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619),171201)>>>0;
export function shuffle(a,R){for(let i=a.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
export function people(rows){return Object.values(Object.groupBy(rows,r=>r.pid)).map(g=>g.sort((a,b)=>a.t-b.t||String(a.id).localeCompare(String(b.id))))}
export function ranks(rows,fn){const a=[...rows].sort((a,b)=>a.r-b.r);for(let i=0,j;i<a.length;i=j){j=i+1;while(j<a.length&&a[j].r===a[i].r)j++;for(let k=i;k<j;k++)fn(a[k],(i+j)/2/a.length)}}
export function weights(G,R){const w=new Int32Array(G);if(!R)return w.fill(1);for(let i=0;i<G;i++)w[Math.floor(R()*G)]++;return w}
export function report(prefix,stat,G,N,B,seed,labels={},ns={}){const R=rng(seed),p=stat(weights(G)),draw=seq(B).map(()=>stat(weights(G,R)));console.log('BOOT',prefix,'B',B,'seed',seed,'posts',N,'people',G);for(const [k,value] of Object.entries(p)){const a=draw.map(x=>x[k]);assert.ok(Number.isFinite(value)&&a.every(Number.isFinite),prefix+k);const mean=a.reduce((x,y)=>x+y)/B,se=Math.sqrt(a.reduce((x,y)=>x+(y-mean)**2,0)/(B-1));const [n_posts,n_people]=ns[k]??[N,G];console.log(JSON.stringify({id:prefix+'_'+k,text:labels[k]??k,value,lo:quantile(a,.025),hi:quantile(a,.975),n_posts,n_people,se}))}}
export function count(id,text,value,n_posts,n_people){console.log(JSON.stringify({id,text,value,lo:null,hi:null,n_posts,n_people}))}
export function split(rows,how){const gs=people(rows);for(const g of gs){const order=seq(g.length);if(how==='random')shuffle(order,rng(hash(g[0].pid)));const n=how==='all'?0:Math.round(g.length/5);for(let i=0;i<g.length;i++)g[order[i]].test=i>=g.length-n}return [gs,rows.filter(r=>!r.test),rows.filter(r=>r.test)]}
// Joint least squares: estimate group averages conditional on the remaining predictors.
// Solve once via the full normal equations after partialling out author (or firm) means.
export function fit(tr,features=[],key=null,month=true,verify=false){
 const ms=month?[...new Set(tr.map(r=>r.mo))].sort():[0],m=ms.length,Y=m+features.length,K=Y+1;
 const X=Array.from({length:Y},()=>vec(K)),stats=new Map();
 function design(r){const x=vec(K),i=month?ms.indexOf(r.mo):0;x[0]=1;if(i>0)x[i]=1;for(let j=0;j<features.length;j++)x[m+j]=+features[j][1](r)||0;x[Y]=r.y;return x}
 for(const r of tr){const x=design(r),id=key?r[key]:0;let s=stats.get(id);if(!s)stats.set(id,s=vec(K));for(let j=0;j<K;j++){if(!x[j])continue;s[j]+=x[j];if(j<Y)for(let l=0;l<K;l++)X[j][l]+=x[j]*x[l]}}
 const grand=X[0].slice();if(key)for(const s of stats.values())for(let i=0;i<Y;i++)for(let j=0;j<K;j++)X[i][j]-=s[i]*s[j]/s[0];
 const start=key?1:0,b=vec(Y);for(let i=start;i<Y;i++){assert.ok(X[i][i]>1e-7,'singular '+i);for(let j=i+1;j<Y;j++){const v=X[j][i]/X[i][i];for(let k=i+1;k<K;k++)X[j][k]-=v*X[i][k]}}
 for(let i=Y-1;i>=start;i--){let s=X[i][Y];for(let j=i+1;j<Y;j++)s-=b[j]*X[i][j];b[i]=s/X[i][i]}
 function alpha(s){let x=s[Y];for(let j=1;j<Y;j++)x-=s[j]*b[j];return x/s[0]}
 let avg=0;for(let j=1;j<m;j++)avg+=grand[j]*b[j]/grand[0];
 if(verify){const ref=fe(tr,features,[['y',r=>r.y]]).res.y.coef;let max=0;for(let j=0;j<features.length;j++)max=Math.max(max,Math.abs(ref[features[j][0]].b-b[m+j]));assert.ok(max<1e-7);console.log('Solver max absolute difference vs shared fe',max)}
 return r=>{const x=design(r);let f=key?alpha(stats.get(r[key])??grand):b[0];if(month&&!ms.includes(r.mo))f+=avg;for(let j=1;j<Y;j++)f+=x[j]*b[j];return f};
}
export function aggregate(v,w){const a=vec(v[0].length);for(let i=0;i<w.length;i++)if(w[i])for(let j=0;j<a.length;j++)a[j]+=w[i]*v[i][j];return a}
export function errors(gs,fs){return gs.map(g=>{const a=vec(3+fs.length);for(const r of g)if(r.test){a[0]++;a[1]+=r.y;a[2]+=r.y*r.y;fs.forEach((f,j)=>a[j+3]+=(r.y-f(r))**2)}return a})}
export function score([n,sy,syy,M,P,T,F,O]){const V=syy-sy**2/n;return {month:1-M/V,person:1-P/V,traits:1-T/V,full:1-F/V,alone:1-O/V,who:1-P/M,what:(P-F)/M,left:F/M,rawWho:(M-P)/V,rawWhat:(P-F)/V,rawLeft:F/V,gap:(T-P)/V}}
export const labels={month:'Month-only test R2',person:'Month + author test R2',traits:'Month + post traits test R2',full:'Month + author + post traits test R2',alone:'Post traits test R2 without month',who:'Share of month error removed by author',what:'Share of month error further removed by features',left:'Fraction of month error left',rawWho:'Author increment (test R2)',rawWhat:'Trait increment given author (test R2)',rawLeft:'One minus full test R2',gap:'R2 advantage of author over features with month'};
export function runA(rows,name,features=traits({time:true}),outcome=L1,verify=false){for(const r of rows)r.y=outcome(r);for(const how of ['random','last']){const [gs,tr,te]=split(rows,how),G=gs.length,id=name+'_'+how,ms=new Set(tr.map(r=>r.mo));count(id+'_n','Held-out posts',te.length,rows.length,G);count(id+'_train','Training posts',tr.length,rows.length,G);count(id+'_new','Test posts in unseen months',te.filter(r=>!ms.has(r.mo)).length,te.length,G);const fs=[fit(tr),fit(tr,[],'pid'),fit(tr,features),fit(tr,features,'pid',true,verify),fit(tr,features,null,false)],v=errors(gs,fs);report(id,w=>score(aggregate(v,w)),G,te.length,2000,171202,labels)}}
