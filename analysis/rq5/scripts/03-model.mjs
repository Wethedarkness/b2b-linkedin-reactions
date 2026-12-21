import {keys,cuts,groups,sample,counts,emit} from './common.mjs';import {traits,fe,L1,pNorm,holm} from '../../lib.mjs';import assert from 'node:assert/strict';
const base=traits(),focus=[1,0,2,4,5,6,7,15,16,18,17,19].map(i=>base[i]),extra=base.filter(x=>!focus.includes(x));
const result=(b,se)=>({b,se,...pNorm(b/se),value:Math.exp(b),lo:Math.exp(b-1.96*se),hi:Math.exp(b+1.96*se)});
function fit(k,tag='full',keep=r=>true,continuous=false,company=false){
 const src=sample(k).filter(keep),a=continuous?src.filter(r=>r[k]>0):src,g=groups[k],Z=continuous?[['slope',r=>Math.log(r[k])/Math.LN2]]:(k==='role'?[2]:[1,2]).map(i=>[String(i),r=>+(g(r)===i)]);
 const features=[...base];const mains=[];const multi=Map.groupBy(a.filter(r=>r.multi),r=>r.pid);let d=[];
 for(const [name,h] of Z){for(const [n,f] of focus)features.push([name+n,r=>h(r)*f(r)]);
 // Main effects are absorbed unless the post's company changes within a person. Keep an independent basis of within-person size changes.
 const u=[];for(const ar of multi.values())for(const r of ar)u.push(h(r)-h(ar[0]));const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);for(const v of d){const t=dot(u,v)/dot(v,v);u.forEach((x,i)=>u[i]-=t*v[i])}if(dot(u,u)>1e-12){features.push(['main'+name,h]);mains.push(name);d.push(u)}}
 const m=fe(a,features,[['y',L1]],{cov:true,...(company?{cluster:r=>r.cid}:{})}),{coef:c,cov:V}=m.res.y;
 assert.equal(m.names.length,features.length);const table=focus.map(([n],i)=>{const l=c[n],t=(continuous?'slope':'2')+n,h=c[t],j=m.names.indexOf(n),q=m.names.indexOf(t);const z={i,n,...result(h.b,h.se)};if(!continuous){z.low=result(l.b,l.se);z.high=result(l.b+h.b,Math.sqrt(V[j][j]+V[q][q]+2*V[j][q]))}return z});holm(table);
 const size=counts(a),meta={...size,k,tag,cut:cuts[k],continuous,company,mains,excluded:counts(src.filter(r=>continuous&&r[k]<=0)),groups:[0,1,2].map(i=>counts(a.filter(r=>g(r)===i))),survive:table.filter(t=>t.adjP<.05).length};const prefix=k+'.'+tag;emit(prefix,meta);for(const t of table)emit(prefix+'.'+t.i,{...size,...t});return table.map(t=>({...t,k}))}
const fits=keys.map(k=>fit(k));const byTrait=focus.map(([n],i)=>{const a=fits.map(f=>f[i]),dir=a.map(x=>x.b>0?'+':'-').join(''),ok=a.filter(x=>x.adjP<.05).map(x=>x.k);return {i,n,dir,ok,min:Math.min(...a.map(x=>x.log10p))}}).sort((a,b)=>b.ok.length-a.ok.length||a.min-b.min);
const best=fits.flat().filter(x=>x.k!=='role').sort((a,b)=>a.log10p-b.log10p)[0];emit('ranking',{best:best.k,index:best.i,byTrait,unanimous:byTrait.filter(t=>new Set(t.dir).size===1).map(t=>t.i),survive:fits.map(a=>a.filter(x=>x.adjP<.05).length)});
for(const k of new Set([best.k,'fc','prior'])){for(const i of [0,1])fit(k,'half'+i,r=>r.half===i);for(const i of [2025,2026])fit(k,'year'+i,r=>r.yr===i);fit(k,'log',r=>true,true);fit(k,'cluster',r=>true,false,true);for(const i of [0,1])fit(k,'exploratory'+i,r=>r.half===i&&!r.multi)}
