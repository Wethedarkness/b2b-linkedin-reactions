import {loadBench,fe,traits,L1,FORMATS,holm,fx} from '../../lib.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
assert(fs.readFileSync('out/a.txt','utf8').includes('"referenceCheck","ok":true'));
const R=loadBench(),N=R.length, fmt=FORMATS.slice(1), pt=r=>r.pid+'|'+r.cat,pm=r=>r.pid+'|'+r.mo, month=r=>r.mo, person=r=>r.pid;
const specs=[['format',traits().slice(0,5),[person,month]],['topic',traits().slice(0,13),[person,month]],['length',traits().slice(0,16),[person,month]],['flags',traits(),[person,month]],['person-topic',traits({topic:false}),[pt,month]],['both',traits({topic:false}),[pt,pm]],['person-month alone',traits(),[pm]]];
const emit=x=>console.log(JSON.stringify(x));
const ids=f=>{const map=new Map();const ix=Int32Array.from(R,r=>{const k=f(r);if(!map.has(k))map.set(k,map.size);return map.get(k)});const cnt=new Int32Array(map.size);for(const i of ix)cnt[i]++;return {ix,cnt}};
const {ix:pid,cnt:people}=ids(person), G=people.length;
// Independent cluster influence calculation for covariance across specifications.
// Absorb FE once more, form the OLS score for each author, solve with Cholesky,
// use same finite sample adjustment as fe, check every resulting SE against fe.
const influence=(X,keys,coef)=>{
 const groups=keys.map(ids);let maxIt=0;
 const within=f=>{const v=Float64Array.from(R,r=>+f(r)||0);for(let it=1;it<=2000;it++){
 let e=0;for(const {ix,cnt} of groups){const s=new Float64Array(cnt.length);for(let i=0;i<N;i++)s[ix[i]]+=v[i];for(let j=0;j<cnt.length;j++){s[j]/=cnt[j];e=Math.max(e,Math.abs(s[j]));}for(let i=0;i<N;i++)v[i]-=s[ix[i]];}
 if(e<1e-10||groups.length===1){maxIt=Math.max(it,maxIt);return v;}}
 throw Error('projection did not converge')};
 const K=X.length,V=X.map(([,f])=>within(f)),u=within(L1);for(let j=0;j<K;j++){const b=coef[X[j][0]].b;for(let i=0;i<N;i++)u[i]-=b*V[j][i]}
 const L=Array.from({length:K},()=>new Float64Array(K));for(let j=0;j<K;j++)for(let k=0;k<=j;k++){let a=0;for(let i=0;i<N;i++)a+=V[j][i]*V[k][i];for(let l=0;l<k;l++)a-=L[j][l]*L[k][l];L[j][k]=j===k?Math.sqrt(a):a/L[k][k]}
 const scores=Array.from({length:G},()=>new Float64Array(K));for(let j=0;j<K;j++)for(let i=0;i<N;i++)scores[pid[i]][j]+=V[j][i]*u[i];
 for(const s of scores){for(let j=0;j<K;j++){for(let l=0;l<j;l++)s[j]-=L[j][l]*s[l];s[j]/=L[j][j]}
 for(let j=K-1;j>=0;j--){for(let l=j+1;l<K;l++)s[j]-=L[l][j]*s[l];s[j]/=L[j][j]}}
 const adj=Math.sqrt(G/(G-1)*(N-1)/(N-K));const columns=X.map((_,j)=>Float64Array.from(scores,s=>s[j]*adj));
 const seError=Math.max(...X.map(([name],j)=>Math.abs(coef[name].se-Math.hypot(...columns[j]))));assert(seError<1e-8);
 return {columns,seError,maxIt};
};
const table=[], infl=new Map();
for(const [ix,[name,X,keys]] of specs.entries()){
 const step=ix+1;const m=fe(R,X,[['reactions',L1]],{fe:keys}), c=m.res.reactions.coef;assert.equal(m.K,X.length);assert.equal(m.G,G);
 if([1,2,6,7].includes(step)){const {columns,seError,maxIt}=influence(X,keys,c);infl.set(step,columns);emit({id:'audit'+step,maxIt,seError,posts:N,people:G});}
 for(const [j,f] of fmt.entries())table.push({id:`b${step}_${j+1}`,step,name,fmt:f,posts:N,people:G,...c['format: '+f]});
}
assert.equal(table.length,35);holm(table).forEach(x=>emit({...x,family:35}));
for(const step of [2,6,7])for(const [j,f] of fmt.entries()){
 if(step===2&&j>=2)continue;
 const base=table[j], end=table[(step-1)*5+j], ratio=end.b/base.b;
 const d=infl.get(step)[j].map((x,g)=>(x-ratio*infl.get(1)[j][g])/base.b);
 const se=100*Math.hypot(...d),value=100*(step===2?1-ratio:ratio);
 emit({id:`share${step}_${j+1}`,step,fmt:f,measure:step===2?'% removed by adding topic':'% left',posts:N,people:G,value,se,lo:value-1.96*se,hi:value+1.96*se,baselineCrossesZero:base.lo<=1&&base.hi>=1});
}
