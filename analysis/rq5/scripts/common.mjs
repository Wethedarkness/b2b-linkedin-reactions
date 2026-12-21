import {loadBench,median,quantile,rng} from '../../lib.mjs';import assert from 'node:assert/strict';
export const R=loadBench(), by=Map.groupBy(R,r=>r.pid), co=new Map(R.map(r=>[r.cid,r])), emit=(key,d)=>console.log(JSON.stringify({key,...d})),P=[];
for(const [pid,a] of by){a.sort((x,y)=>x.t-y.t||String(x.id).localeCompare(String(y.id)));const {rc,fc,emp,cfc,cid}=a.at(-1),n=a.length,k=n>>1,prior=median(a.slice(0,k).map(x=>x.r)),med=median(a.map(x=>x.r)),role=+(['ceo','cofounder','cto','cxo'].includes(rc)||(rc??'').startsWith('head_of_')),multi=new Set(a.map(x=>x.cid)).size>1;
assert.ok(rc==null||rc==='other'||role);P.push({rc,pid,cid,fc,emp,cfc,prior,med,n,role,multi,rate:fc>0?med*1000/fc:null});a.forEach((r,i)=>Object.assign(r,{prior,role,multi,later:i>=k}));}
export const keys=['fc','prior','role','emp','cfc'],cuts={},groups={};for(const key of keys){const v=(['emp','cfc'].includes(key)?[...co.values()]:P).map(r=>r[key]).filter(x=>x!=null);const [a,b]=cuts[key]=key==='role'?[0,0]:[quantile(v,1/3),quantile(v,2/3)];groups[key]=r=>r[key]<=a?0:r[key]<=b?1:2;}
export const sample=k=>R.filter(r=>r[k]!=null&&(k!=='prior'||r.later));
export function counts(rows){return {n_posts:rows.length,n_people:new Set(rows.map(r=>r.pid)).size,n_companies:new Set(rows.map(r=>r.cid)).size}}
export function pc(a){return {n_posts:a.reduce((s,r)=>s+r.n,0),n_people:a.length,n_companies:new Set(a.map(r=>r.cid)).size}}
export function boot(a,f,seed,B=5000){const random=rng(seed),draw=new Array(a.length),s=[];for(let i=0;i<B;i++){for(let j=0;j<a.length;j++)draw[j]=a[Math.floor(random()*a.length)];s.push(f(draw))}return {value:f(a),lo:quantile(s,.025),hi:quantile(s,.975)}}
