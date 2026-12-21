// EXPLORATORY: refit prediction models for each whole-author bootstrap draw.
import {loadBench,L1,traits} from '../../lib.mjs';import {split,vec,report,seq,score,labels,weights} from './core.mjs';import assert from 'node:assert/strict';import fs from 'node:fs';
const rows=loadBench(),F=traits({time:true});const ref=Object.fromEntries(fs.readFileSync('out/A.txt','utf8').split('\n').filter(l=>l.startsWith('{')).map(l=>{const x=JSON.parse(l);return [x.id,x.value]}));
for(const h of ['random','last']){
 const [gs,tr,te]=split(rows,h),ms=[...new Set(tr.map(r=>r.mo))],M=ms.length,Y=M+F.length,K=Y+1,L=K*Y;
 const data=gs.map(g=>{const a=vec(L),b=vec(L),s=vec(K),test=[];
 for(const r of g){const mi=ms.indexOf(r.mo);assert.ok(mi>=0);const ix=[0];if(mi)ix.push(mi);for(let j=0;j<F.length;j++)if(F[j][1](r))ix.push(M+j);const y=L1(r);if(r.test){test.push({ix,y});continue}for(const i of ix){s[i]++;for(const j of ix)a[i*K+j]++;a[i*K+Y]+=y}s[Y]+=y}
 for(let i=0;i<Y;i++)for(let j=0;j<K;j++)b[i*K+j]=a[i*K+j]-s[i]*s[j]/s[0];return {a,b,s,test}});
 function solve(a,js){const ind=js.filter(i=>a[i*K+i]>1e-8),n=ind.length,b=vec(Y),z=ind.map(i=>Float64Array.from([...ind,Y],j=>a[i*K+j]));for(let i=0;i<n;i++){assert.ok(z[i][i]>1e-8);for(let j=i+1;j<n;j++){let q=z[j][i]/z[i][i];for(let k=i+1;k<=n;k++)z[j][k]-=q*z[i][k]}}for(let i=n-1;i>=0;i--){let v=z[i][n];for(let j=i+1;j<n;j++)v-=b[ind[j]]*z[i][j];b[ind[i]]=v/z[i][i]}return b}
 function stat(w){const A=vec(L),B=vec(L);for(let i=0;i<w.length;i++){const u=w[i];if(!u)continue;const {a,b}=data[i];for(let j=0;j<L;j++){A[j]+=a[j]*u;B[j]+=b[j]*u}}
 const bs=[solve(A,seq(M)),solve(B,seq(M).slice(1)),solve(A,seq(Y)),solve(B,seq(Y).slice(1)),solve(A,[0,...seq(Y).slice(M)])];for(const b of bs){let mu=0;for(let j=1;j<M;j++)mu+=A[j]*b[j]/A[0];for(let j=1;j<M;j++)if(!A[j])b[j]=mu}
 const v=vec(8);for(let i=0;i<w.length;i++){const u=w[i];if(!u)continue;const {s,test}=data[i];for(const b of [bs[1],bs[3]]){let f=s[Y];for(let j=1;j<Y;j++)f-=s[j]*b[j];b[0]=f/s[0]}
 for(const {ix,y} of test){v[0]+=u;v[1]+=u*y;v[2]+=u*y*y;for(let j=0;j<5;j++){let e=y;for(const k of ix)e-=bs[j][k];v[3+j]+=u*e*e}}}return score(v)}
 const p=stat(weights(gs.length));for(const k of Object.keys(p))assert.ok(Math.abs(p[k]-ref['main_'+h+'_'+k])<1e-8,k);console.log('EXPLORATORY validated against A point predictions',h);
 report('refit_'+h,stat,gs.length,te.length,300,171209,Object.fromEntries(Object.entries(labels).map(([k,x])=>[k,'EXPLORATORY refit: '+x])));
}
