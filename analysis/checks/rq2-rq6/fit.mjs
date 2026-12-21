// Independent estimator. Each observation is a sparse list of active column indexes.
const vec=n=>new Float64Array(n), mat=n=>Array.from({length:n},()=>vec(n));
const dot=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s};
function factor(A){let n=A.length,L=mat(n);for(let i=0;i<n;i++)for(let j=0;j<=i;j++){let v=A[i][j];for(let k=0;k<j;k++)v-=L[i][k]*L[j][k];if(i===j&&!(v>1e-9))throw Error('rank failure '+i);L[i][j]=i===j?Math.sqrt(v):v/L[j][j]}
return z=>{let v=Float64Array.from(z);for(let i=0;i<n;i++){for(let j=0;j<i;j++)v[i]-=L[i][j]*v[j];v[i]/=L[i][i]}for(let i=n-1;i>=0;i--){for(let j=i+1;j<n;j++)v[i]-=L[j][i]*v[j];v[i]/=L[i][i]}return v}}
// Independent tail probability by numerical integration for relevant z values.
function pval(z){z=Math.abs(z);if(z>10)return 0;let s=0,h=(11-z)/400;for(let i=0;i<=400;i++)s+=(i===0||i===400?1:i%2?4:2)*Math.exp(-0.5*(z+i*h)**2);return Math.min(1,s*h/3*Math.sqrt(2/Math.PI))}
export function adjust(t){let p=0;Object.values(t).sort((a,b)=>a.p-b.p).forEach((v,i,a)=>{v.holm=p=Math.max(p,Math.min(1,v.p*(a.length-i)))})}
export function fit(rows,names,get,{count=false,period=false,out=r=>Math.log1p(r.r),grp=r=>r.p}={}){
let months=[...new Set(rows.map(r=>r.mo))].sort(), base=months[0],late=months.find(x=>x>='2025-01');let M=months.filter(x=>x!==base&&(!period||x!==late));let S=names.length,K=S+M.length;let idx=new Map([...names,...M].map((x,i)=>[x,i]));let groups=new Map(),freq=Object.fromEntries(names.map(x=>[x,0]));
for(let r of rows){let id=grp(r)+(period?r.y>=2025?'L':'E':''),g=groups.get(id);if(!g){g={p:r.p,a:[],sum:0};groups.set(id,g)}let x=[];for(let nm of get(r)){let j=idx.get(nm);if(j!=null){x.push(j);freq[nm]++}}if(idx.has(r.mo))x.push(idx.get(r.mo));let y=count?r.r:out(r);g.sum+=y;g.a.push({x,y})}
if(count)for(let [k,g] of groups)if(!g.sum)groups.delete(k);
let N=0;for(let {a} of groups.values())N+=a.length;
let beta=vec(K),solve,iterations=0,maxDelta;
function step(scores){let A=mat(K),rhs=vec(K),sc=new Map();for(let {p,a,sum} of groups.values()){
 let w=0,mu=vec(K),score=sc.get(p);if(!score){score=vec(K);sc.set(p,score)}
 for(let d of a){let f=0;for(let j of d.x)f+=beta[j];d.u=count?Math.exp(f):1;d.f=f;w+=d.u}
 let total=count?sum:a.length;let residual=0;
 for(let d of a){let mass=d.u*total/w,err=d.y-(count?mass:d.f);residual+=err;for(let j of d.x){mu[j]+=mass;score[j]+=err;if(!scores)for(let k of d.x)A[j][k]+=mass}}
 for(let j=0;j<K;j++)if(mu[j]){score[j]-=residual*mu[j]/total;if(!scores)for(let k=0;k<K;k++)A[j][k]-=mu[j]*mu[k]/total}
 }
 if(scores)return sc;for(let v of sc.values())for(let j=0;j<K;j++)rhs[j]+=v[j];solve=factor(A);let delta=solve(rhs);maxDelta=Math.max(...delta.map(Math.abs));let scale=count?Math.min(1,1.5/maxDelta):1;for(let j=0;j<K;j++)beta[j]+=delta[j]*scale;iterations++}
do{step(false)}while(count&&maxDelta>1e-10&&iterations<60);if(count&&maxDelta>1e-8)throw Error('Poisson did not converge');let scores=step(true),G=scores.size,C=mat(S),dof=G/(G-1)*(N-1)/(N-(count?K:S));for(let s of scores.values()){let inf=solve(s);for(let i=0;i<S;i++)for(let j=0;j<S;j++)C[i][j]+=dof*inf[i]*inf[j]}
function contrast(i,j=-1){let b=beta[i]-(j<0?0:beta[j]),se=Math.sqrt(C[i][i]+(j<0?0:C[j][j]-2*C[i][j]));return {b,se,m:Math.exp(b),lo:Math.exp(b-1.96*se),hi:Math.exp(b+1.96*se),p:pval(b/se)}}
let t=Object.fromEntries(names.map((n,i)=>[n,contrast(i)]));adjust(t);let res={N,G,iterations,freq,t};if(period){let ratio={};for(let i=S/2;i<S;i++)ratio[names[i-S/2]]=contrast(i,i-S/2);adjust(ratio);res.ratio=ratio;let f=factor(Array.from({length:S/2},(_,i)=>Array.from({length:S/2},(_,j)=>C[i][j]+C[i+S/2][j+S/2]-C[i][j+S/2]-C[i+S/2][j]))),v=Object.values(ratio).map(x=>x.b);res.wald=dot(v,f(v))}return res}
