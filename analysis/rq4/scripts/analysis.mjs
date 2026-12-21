// Run from rq4 with: node scripts/analysis.mjs > out/analysis.txt
import {loadBench,traits,fe,L1,rx,holm,pNorm} from '../../lib.mjs';
import assert from 'node:assert/strict';
const log=o=>console.log(JSON.stringify(o)), F=traits({topic:true,tags:true}), names=F.map(x=>x[0]), key=[5,6,7,15,16,18,4,1,0,2].map(i=>names[i]), B=loadBench();
const types=Object.keys(rx(B[0])), main=['r','c','s'], outcomes=main.concat(types), N=a=>a.length, G=a=>new Set(a.map(r=>r.pid)).size;
const get=(r,k)=>main.includes(k)?r[k]:rx(r)[k], reconciled=r=>Object.values(rx(r)).reduce((a,b)=>a+b,0)===r.r;
const alpha=.05, descriptions={r:'reactions',c:'comments',s:'reposts'}, sample=a=>({n:N(a),g:G(a)});
assert.deepEqual(sample(B),{n:90944,g:2303});assert.equal(names.length,21);assert(B.every(r=>main.every(k=>Number.isInteger(r[k])&&r[k]>=0)));
log({kind:'settings',names,key,types,main,descriptions,alpha,alphaPercent:100*alpha,ci:95,design:{short:300,long:1500,one:1,imgLow:1,imgHigh:2,imgMany:3},threshold:10,per:100,age:30,years:[2025,2026],K:names.length,tests:names.length*2});
const ref=[1.22,1.74,1.16,.98,.69,1.87,2.11,1.83,1.22,1.61,1.15,1.08,1.28,1.17,1.28,1.35,.87,.95,.81,1.15,1.26];
const estimate=(fit,on,t,level=false)=>{const {b,se,mult,lo,hi,z,p,log10p}=fit.res[on].coef[t];assert(Number.isFinite(se)&&se>0);return {t,on,n:fit.N,g:fit.G,b,se,value:level?b:mult,lo:level?b-1.96*se:lo,hi:level?b+1.96*se:hi,z,p,log10p}};
const grid=(fit,lev=false)=>Object.keys(fit.res).flatMap(k=>names.map(t=>estimate(fit,k,t,lev)));
const find=(a,on,t)=>a.find(x=>x.t===t&&x.on===on);
function print(scope,model,rows){holm(rows);for(const row of rows)log({scope,model,...row});}
function tests(scope,model,rows){assert.equal(rows.length,42);print(scope,model,rows);const hits=rows.filter(x=>x.adjP<alpha);const any=names.filter(t=>hits.some(x=>x.t===t)),neither=names.filter(t=>!any.includes(t));const summary={scope,kind:model,m:rows.length,passed:hits.length,comments:hits.filter(x=>x.on==='c').length,reposts:hits.filter(x=>x.on==='s').length,any:any.length,neither:neither.length,nulls:neither};log(summary);return summary;}
function standard(a,scope){
 const rb=a.filter(r=>r.hasRB),big=a.filter(r=>r.r>=10),bt=big.filter(r=>r.hasRB),ok=bt.filter(reconciled);
 const m=fe(a,F,[['r',L1],['c',r=>Math.log1p(r.c)],['s',r=>Math.log1p(r.s)]]);
 if(scope==='all'){let values=names.map(t=>+m.res.r.coef[t].mult.toFixed(2));log({kind:'reference',values,ref});// reference says 1.35; the verified 1.355664...; compare with data/verify.mjs call.
 const confirm=fe(a,traits(),[['reactions',L1]]).res.reactions.coef;assert.deepEqual(m.res.r.coef,confirm);assert.deepEqual(values,ref.map((v,i)=>i===15?1.36:v));assert(Math.abs(confirm[names[15]].mult-1.3556641623167458)<1e-9);}
 log({scope,kind:'samples',all:sample(a),rb:sample(rb),big:sample(big),bt:sample(bt),ok:sample(ok),mismatch:rb.filter(r=>!reconciled(r)).length,missingPositive:a.filter(r=>!r.hasRB&&r.r>0).length,zeros:Object.fromEntries(outcomes.map(k=>[k,(main.includes(k)?a:rb).filter(r=>get(r,k)===0).length]))});
 const A=grid(m).concat(grid(fe(rb,F,types.map(k=>[k,r=>Math.log1p(rx(r)[k])]))));print(scope,'A',A);
 const shares=types.map(k=>[k,r=>100*rx(r)[k]/r.r]);
 const L=grid(fe(big,F,['c','s'].map(k=>[k,r=>100*r[k]/r.r])),true).concat(grid(fe(bt,F,shares),true));print(scope,'B',L);
 if(scope==='all')print(scope,'Bexact',grid(fe(ok,F,shares),true));
 // The paired difference is the interaction contrast in the fully interacted stacked model.
 const C=grid(fe(a,F,['c','s'].map(k=>[k,r=>Math.log1p(r[k])-L1(r)])));
 for(const x of C)assert(Math.abs(x.b-(find(A,x.on,x.t).b-find(A,'r',x.t).b))<1e-8);
 const tally=tests(scope,'C',C);return {A,L,C,tally};
}
const original=standard(B,'all');
const ids0=new Set(B.filter(r=>r.half===0).map(r=>r.pid)),ids1=new Set(B.filter(r=>r.half===1).map(r=>r.pid));
log({kind:'population',...sample(B),distinct:new Set(B.map(r=>r.id)).size,crossHalf:[...ids0].filter(id=>ids1.has(id)).length,tableTraits:key.length});
// Profile each person's intercept out of the Poisson likelihood. Conditional means sum to the observed person total.
// The derivative is sum_i x_i(y_i-mu_i); information = sum_g y_g * Cov_{p_g}(x). Cluster scores retain cross-outcome dependence.
function inverse(A){const n=A.length,M=A.map((r,i)=>Float64Array.from([...r,...Array.from({length:n},(_,j)=>+(i===j))]));
 for(let j=0;j<n;j++){let p=j;for(let i=j+1;i<n;i++)if(Math.abs(M[i][j])>Math.abs(M[p][j]))p=i;[M[j],M[p]]=[M[p],M[j]];
 const d=M[j][j];assert(Math.abs(d)>1e-10,'singular Poisson information');for(let k=0;k<2*n;k++)M[j][k]/=d;
 for(let i=0;i<n;i++)if(i!==j){const v=M[i][j];for(let k=0;k<2*n;k++)M[i][k]-=v*M[j][k];}}
 return M.map(r=>r.slice(n));}
const dot=(x,y)=>{let s=0;for(let j=0;j<x.length;j++)s+=x[j]*y[j];return s};
function poisson(rows,on,qa=false){
 const months=[...new Set(rows.map(r=>r.mo))].sort((a,b)=>a-b).slice(1),features=[...F,...months.map(m=>['m'+m,r=>m===r.mo])],K=features.length,vector=()=>new Float64Array(K);
 const by=new Map();for(const r of rows){let g=by.get(r.pid);if(!g){g={id:r.pid,total:0,obs:[]};by.set(r.pid,g)}
 const y=get(r,on),x=[];for(let j=0;j<K;j++){const v=+features[j][1](r);assert(v===0||v===1);if(v)x.push(j)}g.total+=y;g.obs.push({x,y,e:0});}
 const groups=[...by.values()].filter(g=>g.total>0),n=groups.reduce((s,g)=>s+g.obs.length,0),ng=groups.length;
 function deriv(b,full=true){let ll=0;const H=Array.from({length:K},vector),u=vector(),scores=new Map();
 for(const g of groups){const {obs,total}=g;let top=-Infinity;for(const z of obs){let eta=0;for(const j of z.x)eta+=b[j];z.e=eta;top=Math.max(eta,top);ll+=z.y*eta;}
 let den=0;for(const z of obs){z.e=Math.exp(z.e-top);den+=z.e;}ll-=total*(Math.log(den)+top);if(!full)continue;
 const muX=vector(),score=vector();for(const z of obs){const mu=total*z.e/den;for(const j of z.x){muX[j]+=mu;score[j]+=z.y-mu;const row=H[j];for(const k of z.x)row[k]+=mu;}}
 for(let j=0;j<K;j++){u[j]+=score[j];if(muX[j])for(let k=0;k<K;k++)H[j][k]-=muX[j]*muX[k]/total;}scores.set(g.id,score);}
 return {H,u,ll,scores};}
 let b=vector(),s,inv,it=0,step;
 for(;it<50;it++){s=deriv(b);inv=inverse(s.H);const d=inv.map(row=>dot(row,s.u));step=Math.max(...d.map(Math.abs));if(step<1e-9)break;
 let factor=1;for(;;){const cand=b.map((x,j)=>x+factor*d[j]);if(step<1e-5||deriv(cand,false).ll>=s.ll-1e-7){b=cand;break;}factor*=.5;assert(factor>1e-9);}}
 const scoreMax=Math.max(...s.u.map(Math.abs));assert(it<50&&scoreMax<.01,`Poisson ${on} failed convergence: ${step} ${scoreMax}`);
 log({scope:qa?'synthetic':'all',kind:qa?'test-fit':'ppml',on,n,g:ng,K,zeroTotalPeople:by.size-ng,singletons:groups.filter(g=>g.obs.length===1).length,iterations:it,step,scoreMax});
 const infl=new Map(),adj=Math.sqrt(ng/(ng-1)*(n-1)/(n-K));for(const [id,v] of s.scores)infl.set(id,inv.slice(0,names.length).map(row=>dot(row,v)*adj));
 return {b,n,g:ng,infl};}
function ppmlRows(fit,on,base=null){const ids=new Set([...fit.infl.keys(),...(base?.infl.keys()??[])]);const pairedN=base?B.filter(r=>ids.has(r.pid)).length:fit.n;return names.map((t,j)=>{const b=fit.b[j]-(base?.b[j]??0);let v=0;for(const id of ids)v+=((fit.infl.get(id)?.[j]??0)-(base?.infl.get(id)?.[j]??0))**2;
 const se=Math.sqrt(v),z=b/se;assert(Number.isFinite(z));return {t,on,n:pairedN,g:ids.size,b,se,z,...pNorm(z),value:Math.exp(b),lo:Math.exp(b-1.96*se),hi:Math.exp(b+1.96*se)};});}
const D=[],DC=[],rb=B.filter(r=>r.hasRB);let base;
for(const on of outcomes){const fit=poisson(main.includes(on)?B:rb,on);if(on==='r')base=fit;D.push(...ppmlRows(fit,on));if(['c','s'].includes(on))DC.push(...ppmlRows(fit,on,base));}
for(const x of D){const y=find(original.A,x.on,x.t);x.flip=Math.sign(y.b)!==Math.sign(x.b);x.key=key.includes(x.t);}
print('all','D',D);const rawTally=tests('all','DC',DC);
const flips=D.filter(x=>x.flip&&x.key);log({kind:'reversals',m:9*key.length,flips:flips.length,bothHolm:flips.filter(x=>x.adjP<alpha&&find(original.A,x.on,x.t).adjP<alpha).length,byTrait:Object.fromEntries(key.map(t=>[t,flips.filter(x=>x.t===t).map(x=>x.on)]))});
const checks=[];for(const [scope,subset] of [['half0',r=>r.half===0],['half1',r=>r.half===1],['2025',r=>r.yr===2025],['2026',r=>r.yr===2026],['age30',r=>r.age>=30]])checks.push(standard(B.filter(subset),scope));
log({kind:'checks',splits:checks.length,direct:checks.map(a=>[find(a.L,'s',key[0]),find(a.L,'c',key[4]),find(a.L,'insightful',key[3]),find(a.L,'celebrate',key[1])].map(x=>[x.value,x.adjP]))});
// Pure computational test: binary one-hot design with known means and month shift, plus an all-zero person.
const synthetic=[];for(const id of [0,1,2,3,4])for(const mo of [0,1])for(let j=-1;j<21;j++){
 const row={pid:String(id),mo,fmt:'text only',cat:'industry_insight',lb:'<300',q:false,hash:false,linkText:false,tagP:false,tagC:false};
 if(j>=0){const [type,v]=names[j].split(': ');if(v)row[({format:'fmt',topic:'cat',length:'lb'})[type]]=v;else row[['q','hash','linkText','tagP','tagC'][j-16]]=true;}
 assert.deepEqual(F.map(([k,f])=>+f(row)),F.map((_,i)=>+(i===j)));
 row.r=id*(mo?3:1)*(j<0?2:j%2?1:4);synthetic.push(row);
}
const toy=poisson(synthetic,'r',true);const maxError=Math.max(...toy.b.map((b,j)=>Math.abs(b-Math.log(j===21?3:j%2?.5:2))));assert(maxError<1e-8&&toy.g===4&&toy.n===176);
log({kind:'test',name:'Known person effects, month multiplier 3, 21 alternating multipliers 2 and 0.5; one zero-total person dropped',maxError});
