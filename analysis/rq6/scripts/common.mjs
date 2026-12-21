// RQ6 shared helpers. Data = loadBackfill() only. Output helper writes out/<name>.txt with tab-separated rows:
//   @<id> \t value \t lo \t hi \t n_posts \t n_people \t text      (parsed by z_build.mjs into numbers.json)
import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
import {loadBackfill,fe,traits,L1,fx,holm,pNorm,rng,quantile,median} from '../../lib.mjs';
export {fe,traits,L1,fx,holm,pNorm,rng,quantile,median};
const HERE=path.dirname(fileURLToPath(import.meta.url));export const OUT=path.join(HERE,'..','out');
export const YEARS=[2021,2022,2023,2024,2025,2026];
export const LC=r=>Math.log1p(r.c);
export const T=traits({topic:false,tags:false}).filter(([n])=>n!=='format: PDF document'); // PDFs cannot be seen in the backfill (constant column)
export const TN=T.map(t=>t[0]);
export function load(){const rows=loadBackfill();for(const r of rows){delete r.text;r.py=r.pid+'|'+r.yr}return rows}
export const cnt=(rows,k)=>{const m=new Map();for(const r of rows){const v=k(r);m.set(v,(m.get(v)||0)+1)}return m};
/** rows from person-years with n+ posts in that year */
export function pyMin(rows,n=10){const c=cnt(rows,r=>r.py);return rows.filter(r=>c.get(r.py)>=n)}
/** people with n+ posts in every year 2021..2026 */
export function balancedSet(rows,n=5){const c=cnt(rows,r=>r.py);const ppl=new Set(rows.map(r=>r.pid));const s=new Set();for(const p of ppl){if(YEARS.every(y=>(c.get(p+'|'+y)||0)>=n))s.add(p)}return s}
export const nP=rows=>new Set(rows.map(r=>r.pid)).size;
export function logger(name){const L=[];const log=(...a)=>{const s=a.join(' ');L.push(s);console.log(s)};
 const num=(id,value,lo,hi,n_posts,n_people,text)=>{const f=v=>v==null||Number.isNaN(v)?'':(Number.isInteger(v)?String(v):v.toPrecision(6));log(['@'+id,f(value),f(lo),f(hi),n_posts??'',n_people??'',text||''].join('\t'))};
 const done=()=>fs.writeFileSync(path.join(OUT,name+'.txt'),L.join('\n')+'\n');return {log,num,done}}
/** by-year model: returns fe() result for the given rows */
export const fit=(rows,T2=T,opts={})=>fe(rows,T2,[['reactions',L1],['comments',LC]],opts);
/** pooled change test. rows must carry r.late (0/1). feKey = person-by-period (default) or any key. Returns per trait {early,late,ratio} for each outcome */
export function changeTest(rows,T2=T,feKey=r=>r.pid+'|'+r.late){
 const feats=[];for(const [n,f] of T2){feats.push([n,f]);feats.push([n+' x late',r=>f(r)&&r.late===1])}
 const m=fe(rows,feats,[['reactions',L1],['comments',LC]],{fe:[feKey,r=>r.mo],cov:true});const out={N:m.N,G:m.G,res:{}};
 for(const on of ['reactions','comments']){const {coef,cov}=m.res[on];const o={};
  for(const [n] of T2){const i=m.names.indexOf(n),j=m.names.indexOf(n+' x late');if(i<0||j<0){continue}
   const a=coef[n],d=coef[n+' x late'];const bl=a.b+d.b,sl=Math.sqrt(cov[i][i]+cov[j][j]+2*cov[i][j]);
   o[n]={early:{mult:a.mult,lo:a.lo,hi:a.hi,b:a.b,se:a.se},late:{mult:Math.exp(bl),lo:Math.exp(bl-1.96*sl),hi:Math.exp(bl+1.96*sl),b:bl,se:sl},
    ratio:{mult:d.mult,lo:d.lo,hi:d.hi,b:d.b,se:d.se,z:d.z,p:d.p,log10p:d.log10p}}}
  const items=Object.entries(o).map(([name,v])=>({name,log10p:v.ratio.log10p}));holm(items);for(const it of items){o[it.name].ratio.adjP=it.adjP}
  out.res[on]=o}
 return out}
export const f2=c=>c?`${c.mult.toFixed(2)} [${c.lo.toFixed(2)}, ${c.hi.toFixed(2)}]`:'-';
export const pf=p=>p<0.0001?p.toExponential(1):p.toFixed(4);
export const pct=(a,b)=>(100*a/b).toFixed(1);
// ---------- added after B was run (used by C, D, F, G): printing helpers and an omnibus Wald test
const inv=A=>{const n=A.length,M=A.map((r,i)=>[...r,...r.map((_,j)=>i===j?1:0)]);for(let i=0;i<n;i++){let p=i;for(let k=i+1;k<n;k++)if(Math.abs(M[k][i])>Math.abs(M[p][i]))p=k;[M[i],M[p]]=[M[p],M[i]];const v=M[i][i];for(let j=0;j<2*n;j++)M[i][j]/=v;for(let k=0;k<n;k++)if(k!==i){const f=M[k][i];if(f)for(let j=0;j<2*n;j++)M[k][j]-=f*M[i][j]}}return M.map(r=>r.slice(n))};
/** chi-square upper tail for EVEN df (closed form) */
export const chi2pEven=(x,df)=>{let s=0,t=1;for(let k=0;k<df/2;k++){if(k>0)t*=(x/2)/k;s+=t}return Math.exp(-x/2)*s};
/** omnibus: are all trait x late interactions zero? cluster-robust Wald, chi-square with K df (K must be even here) */
export function omnibus(rows,T2=T,feKey=r=>r.pid+'|'+r.late,outcome=L1){const feats=[];for(const [n,f] of T2){feats.push([n,f]);feats.push([n+' x late',r=>f(r)&&r.late===1])}
 const m=fe(rows,feats,[['y',outcome]],{fe:[feKey,r=>r.mo],cov:true});const ix=m.names.map((n,i)=>n.endsWith(' x late')?i:-1).filter(i=>i>=0);const d=ix.map(i=>m.res.y.coef[m.names[i]].b);const V=ix.map(i=>ix.map(j=>m.res.y.cov[i][j]));const Vi=inv(V);
 let chi2=0;for(let a=0;a<d.length;a++)for(let b=0;b<d.length;b++)chi2+=d[a]*Vi[a][b]*d[b];return {chi2,df:d.length,p:chi2pEven(chi2,d.length),N:m.N,G:m.G}}
export const period=r=>r.yr<=2022?0:r.yr>=2025?1:-1;
/** run + print the pooled change test on rows (any years; only 2021-22 and 2025-26 are used) */
export function printChange(L,tag,title,rows,{feKey=r=>r.pid+'|'+r.late,T2=T,outcomes=['reactions','comments']}={}){const {log,num}=L;const a=rows.filter(r=>period(r)>=0);for(const r of a)r.late=period(r);
 const n0=a.filter(r=>r.late===0),n1=a.filter(r=>r.late===1);const s1=new Set(n1.map(r=>r.pid));const nb=[...new Set(n0.map(r=>r.pid))].filter(p=>s1.has(p)).length;
 log(`\n${tag}. ${title}`);if(nP(n0)<20||nP(n1)<20){log(`  TOO THIN: 2021-22 posts ${n0.length} people ${nP(n0)}; 2025-26 posts ${n1.length} people ${nP(n1)}. Not estimated.`);return null}
 const ct=changeTest(a,T2,feKey);log(`posts ${ct.N} (2021-22: ${n0.length}, 2025-26: ${n1.length}), people ${ct.G} (2021-22: ${nP(n0)}, 2025-26: ${nP(n1)}, in both: ${nb})`);
 for(const on of outcomes){log(`  outcome ${on}: trait | 2021-22 multiplier | 2025-26 multiplier | ratio late/early | z | p | Holm p (m=${Object.keys(ct.res[on]).length})`);
  for(const [n,v] of Object.entries(ct.res[on])){log('  '+n.padEnd(22)+f2(v.early).padStart(20)+f2(v.late).padStart(20)+f2(v.ratio).padStart(20)+v.ratio.z.toFixed(2).padStart(8)+pf(v.ratio.p).padStart(10)+pf(v.ratio.adjP).padStart(10)+(v.ratio.adjP<0.05?'  MOVED':(v.ratio.lo>=0.8&&v.ratio.hi<=1.25?'  did not move (inside 0.80-1.25)':'  not determined')));
   num(`${tag}.${on}.${n}.early`,v.early.mult,v.early.lo,v.early.hi,n0.length,nP(n0),`${on} multiplier 2021-22, ${n} (${title})`);num(`${tag}.${on}.${n}.late`,v.late.mult,v.late.lo,v.late.hi,n1.length,nP(n1),`${on} multiplier 2025-26, ${n} (${title})`);
   num(`${tag}.${on}.${n}.ratio`,v.ratio.mult,v.ratio.lo,v.ratio.hi,ct.N,ct.G,`${on}: ratio of multipliers 2025-26 over 2021-22, ${n} (${title})`);num(`${tag}.${on}.${n}.holm`,v.ratio.adjP,null,null,ct.N,ct.G,`${on}: Holm-adjusted p of the change, ${n} (${title})`);num(`${tag}.${on}.${n}.p`,v.ratio.p,null,null,ct.N,ct.G,`${on}: unadjusted p of the change, ${n} (${title})`)}}
 num(`${tag}.N`,ct.N,null,null,ct.N,ct.G,`posts in the pooled change model (${title})`);num(`${tag}.G`,ct.G,null,null,ct.N,ct.G,`people in the pooled change model (${title})`);num(`${tag}.both`,nb,null,null,ct.N,nb,`people with posts in both periods (${title})`);
 num(`${tag}.N0`,n0.length,null,null,n0.length,nP(n0),`posts 2021-22 (${title})`);num(`${tag}.N1`,n1.length,null,null,n1.length,nP(n1),`posts 2025-26 (${title})`);num(`${tag}.G0`,nP(n0),null,null,n0.length,nP(n0),`people 2021-22 (${title})`);num(`${tag}.G1`,nP(n1),null,null,n1.length,nP(n1),`people 2025-26 (${title})`);
 return ct}
/** by-year models + print */
export function printByYear(L,tag,title,rows,outcomes=['reactions','comments']){const {log,num}=L;const Y={};for(const y of YEARS){const a=rows.filter(r=>r.yr===y);Y[y]={m:fit(a),n:a.length,g:nP(a)}}
 for(const on of outcomes){log(`\n${tag}. ${title}. ${on}: multiplier [95% interval] by year`);log('trait'.padEnd(22)+YEARS.map(y=>String(y).padStart(20)).join(''));
  for(const n of TN){log(n.padEnd(22)+YEARS.map(y=>f2(Y[y].m.res[on].coef[n]).padStart(20)).join(''));for(const y of YEARS){const c=Y[y].m.res[on].coef[n];if(c)num(`${tag}.${on}.${n}.${y}`,c.mult,c.lo,c.hi,Y[y].n,Y[y].g,`${on} multiplier, ${n}, year ${y} (${title})`)}}
  log('posts'.padEnd(22)+YEARS.map(y=>String(Y[y].n).padStart(20)).join(''));log('people'.padEnd(22)+YEARS.map(y=>String(Y[y].g).padStart(20)).join(''));
  log('within-person R2 of the 10 traits'.padEnd(22)+YEARS.map(y=>Y[y].m.res[on].r2within.toFixed(3).padStart(10)).join(''))}
 for(const y of YEARS){num(`${tag}.n.${y}`,Y[y].n,null,null,Y[y].n,Y[y].g,`posts ${y} (${title})`)}
 return Y}
/** linear trend over all six years (person-by-year + month FE): fitted ratio of multipliers 2026 over 2021 */
export function printTrend(L,tag,title,rows,outcomes=['reactions']){const {log,num}=L;const feats=[];for(const [n,f] of T){feats.push([n,f]);feats.push([n+' x trend',r=>f(r)?(r.yr-2021)/5:0])}
 const m=fe(rows,feats,[['reactions',L1],['comments',LC]],{fe:[r=>r.py,r=>r.mo]});log(`\n${tag}. ${title}: linear trend, person-by-year + month fixed effects. posts ${m.N}, people ${m.G}`);
 for(const on of outcomes){const items=TN.map(n=>({name:n,log10p:m.res[on].coef[n+' x trend'].log10p}));holm(items);log('  outcome '+on+': trait | fitted 2021 multiplier | fitted ratio 2026/2021 | p | Holm p (m=10)');
  for(const it of items){const c=m.res[on].coef[it.name+' x trend'];log('  '+it.name.padEnd(22)+f2(m.res[on].coef[it.name]).padStart(20)+f2(c).padStart(20)+pf(c.p).padStart(10)+pf(it.adjP).padStart(10));
   num(`${tag}.${on}.${it.name}.trend`,c.mult,c.lo,c.hi,m.N,m.G,`${on}: fitted ratio of multipliers 2026 over 2021 from a linear trend, ${it.name} (${title})`);num(`${tag}.${on}.${it.name}.holm`,it.adjP,null,null,m.N,m.G,`${on}: Holm p of the trend, ${it.name} (${title})`)}}
 return m}
