// rq2: Poisson regression with person fixed effects, used by 02_robust.mjs and checked on simulated data by 97_poisson_selftest.mjs
import {pNorm} from '../../lib.mjs';
// Poisson with person fixed effects (concentrated out: exp(a_i) = sum y / sum exp(xb)), calendar-month dummies, Newton, sandwich clustered by person
export function poissonFE(rows,feats){const tot=new Map();for(const r of rows)tot.set(r.pid,(tot.get(r.pid)||0)+r.r);const R=rows.filter(r=>tot.get(r.pid)>0);const N=R.length;
 const months=[...new Set(R.map(r=>r.mo))].sort((a,b)=>a-b);const all=[...feats,...months.slice(1).map(m=>['month '+m,r=>r.mo===m])];
 const cols=all.map(([n,f])=>[n,Float64Array.from(R,r=>+f(r)||0)]).filter(([n,c])=>{let mn=Infinity,mx=-Infinity;for(const v of c){if(v<mn)mn=v;if(v>mx)mx=v}return mx>mn});
 const K=cols.length,names=cols.map(c=>c[0]);const X=new Float64Array(N*K);for(let j=0;j<K;j++){const c=cols[j][1];for(let i=0;i<N;i++)X[i*K+j]=c[i]}
 const gm=new Map();const g=new Int32Array(N);for(let i=0;i<N;i++){let v=gm.get(R[i].pid);if(v===undefined){v=gm.size;gm.set(R[i].pid,v)}g[i]=v}const G=gm.size;
 const y=Float64Array.from(R,r=>r.r);const Y=new Float64Array(G);for(let i=0;i<N;i++)Y[g[i]]+=y[i];
 const solve=(A,bv)=>{const n=bv.length;const M=A.map((r,i)=>[...r,bv[i]]);for(let i=0;i<n;i++){let p=i;for(let k=i+1;k<n;k++)if(Math.abs(M[k][i])>Math.abs(M[p][i]))p=k;[M[i],M[p]]=[M[p],M[i]];const v=M[i][i];if(Math.abs(v)<1e-12)throw new Error('singular');for(let j=i;j<=n;j++)M[i][j]/=v;for(let k=0;k<n;k++)if(k!==i){const f=M[k][i];if(f)for(let j=i;j<=n;j++)M[k][j]-=f*M[i][j]}}return M.map(r=>r[n])};
 const inv=A=>{const n=A.length;const out=Array.from({length:n},()=>new Float64Array(n));for(let j=0;j<n;j++){const e=new Array(n).fill(0);e[j]=1;const s=solve(A,e);for(let i=0;i<n;i++)out[i][j]=s[i]}return out};
 const state=b=>{const eta=new Float64Array(N),mx=new Float64Array(G).fill(-Infinity),S=new Float64Array(G),mu=new Float64Array(N);
  for(let i=0;i<N;i++){let e=0;const o_=i*K;for(let j=0;j<K;j++)e+=X[o_+j]*b[j];eta[i]=e;if(e>mx[g[i]])mx[g[i]]=e}
  for(let i=0;i<N;i++)S[g[i]]+=Math.exp(eta[i]-mx[g[i]]);let ll=0;for(let i=0;i<N;i++){const gi=g[i];mu[i]=Y[gi]*Math.exp(eta[i]-mx[gi])/S[gi];if(y[i]>0)ll+=y[i]*(eta[i]-mx[gi]-Math.log(S[gi]))}return {mu,ll}};
 const grads=mu=>{const sc=new Float64Array(K);const A=Array.from({length:K},()=>new Float64Array(K));const Mg=Array.from({length:G},()=>new Float64Array(K));const Sg=Array.from({length:G},()=>new Float64Array(K));
  for(let i=0;i<N;i++){const o_=i*K,m=mu[i],d=y[i]-m,mg=Mg[g[i]],sg=Sg[g[i]];for(let j=0;j<K;j++){const xj=X[o_+j];if(xj===0)continue;sc[j]+=d*xj;mg[j]+=m*xj;sg[j]+=d*xj;const mxj=m*xj,Aj=A[j];for(let k=0;k<K;k++){const xk=X[o_+k];if(xk!==0)Aj[k]+=mxj*xk}}}
  for(let q=0;q<G;q++){const mg=Mg[q],iy=1/Y[q];for(let j=0;j<K;j++){if(mg[j]===0)continue;const Aj=A[j],v=mg[j]*iy;for(let k=0;k<K;k++)Aj[k]-=v*mg[k]}}return {sc,A,Sg}};
 let b=new Float64Array(K),st=state(b),it=0,conv=false,last=Infinity;const log=[];
 for(it=1;it<=50;it++){const {sc,A}=grads(st.mu);const step=solve(A.map(r=>[...r]),[...sc]);let t=1,nb,ns;for(let h=0;h<30;h++){nb=b.map((v,j)=>v+t*step[j]);ns=state(nb);if(ns.ll>=st.ll-1e-9)break;t/=2}
  last=Math.max(...step.map(v=>Math.abs(v*t)));b=nb;st=ns;log.push(`   step ${it}: logL ${st.ll.toFixed(3)} max|change| ${last.toExponential(2)} step size ${t}`);if(last<1e-8){conv=true;break}}
 const {A,Sg}=grads(st.mu);const Hi=inv(A.map(r=>[...r]));const meat=Array.from({length:K},()=>new Float64Array(K));for(const s of Sg)for(let a=0;a<K;a++){if(s[a]===0)continue;for(let c=0;c<K;c++)meat[a][c]+=s[a]*s[c]}
 const adj=G/(G-1);const c={};names.forEach((n,j)=>{let t=0;for(let a=0;a<K;a++){let w=0;for(let d=0;d<K;d++)w+=meat[a][d]*Hi[d][j];t+=Hi[j][a]*w}const se=Math.sqrt(t*adj),z=b[j]/se;c[n]={b:b[j],se,z,...pNorm(z),mult:Math.exp(b[j]),lo:Math.exp(b[j]-1.96*se),hi:Math.exp(b[j]+1.96*se)}});
 return {N,G,c,conv,it,log,dropped:rows.length-N,ll:st.ll}}
