// D. Who vs what by year: share of the variance of ln(1+reactions) accounted for by the person, year by year.
// in-sample R2 of person means; HELD-OUT R2 (random half split inside each person-year, both directions); held-out with a FIXED 5+5 posts per person (comparable across years);
// one-way ANOVA intraclass correlation; R2 of the 10 traits alone and within person. Intervals: percentile bootstrap over people (B=500, seed 606), people resampled jointly across years.
import {load,YEARS,pyMin,nP,logger,T,TN,L1,rng,quantile,balancedSet} from './common.mjs';
const L=logger('d_who');const {log,num,done}=L;const R=load();const K=T.length;const ND=10;
const solve=(A,b)=>{const n=b.length;const M=A.map((r,i)=>[...r,b[i]]);for(let i=0;i<n;i++){let p=i;for(let k=i+1;k<n;k++)if(Math.abs(M[k][i])>Math.abs(M[p][i]))p=k;[M[i],M[p]]=[M[p],M[i]];const v=M[i][i];if(Math.abs(v)<1e-10){for(let j=0;j<=n;j++)M[i][j]=0;M[i][i]=1;continue}for(let j=i;j<=n;j++)M[i][j]/=v;for(let k=0;k<n;k++)if(k!==i){const f=M[k][i];if(f)for(let j=i;j<=n;j++)M[k][j]-=f*M[i][j]}}return M.map(r=>r[n])};
function personStat(a,rand,h){const n=a.length;const y=a.map(L1);const X=a.map(r=>T.map(([,f])=>+f(r)||0));let s=0,ss=0;for(const v of y){s+=v;ss+=v*v}
 const idx=[...Array(n).keys()];for(let i=n-1;i>0;i--){const j=Math.floor(rand()*(i+1));[idx[i],idx[j]]=[idx[j],idx[i]]}const nA=Math.floor(n/2);let sA=0,ssA=0,sB=0,ssB=0;idx.forEach((ix,k)=>{const v=y[ix];if(k<nA){sA+=v;ssA+=v*v}else{sB+=v;ssB+=v*v}});
 const fx=[];if(h)for(let d=0;d<ND;d++){const id=[...Array(n).keys()];for(let i=n-1;i>0;i--){const j=Math.floor(rand()*(i+1));[id[i],id[j]]=[id[j],id[i]]}let a1=0,a2=0,b1=0,b2=0;for(let k=0;k<h;k++){const v=y[id[k]];a1+=v;a2+=v*v}for(let k=h;k<2*h;k++){const v=y[id[k]];b1+=v;b2+=v*v}fx.push([a1,a2,b1,b2])}
 // raw cross-products for the trait regressions
 const xs=new Float64Array(K),xx=new Float64Array(K*K),xy=new Float64Array(K);for(let i=0;i<n;i++){for(let a1=0;a1<K;a1++){const v=X[i][a1];if(!v)continue;xs[a1]+=v;xy[a1]+=v*y[i];for(let b1=0;b1<K;b1++)xx[a1*K+b1]+=v*X[i][b1]}}
 return {n,s,ss,nA,sA,ssA,nB:n-nA,sB,ssB,fx,xs,xx,xy}}
function stats(list,h){let N=0,S=0,SS=0,W=0,k=list.length,n2=0;let nA=0,sA=0,nB=0,sB=0,ssA=0,ssB=0;
 const XS=new Float64Array(K),XX=new Float64Array(K*K),XY=new Float64Array(K),WXX=new Float64Array(K*K),WXY=new Float64Array(K);
 for(const p of list){N+=p.n;S+=p.s;SS+=p.ss;W+=p.ss-p.s*p.s/p.n;n2+=p.n*p.n;nA+=p.nA;sA+=p.sA;ssA+=p.ssA;nB+=p.nB;sB+=p.sB;ssB+=p.ssB;
  for(let a=0;a<K;a++){XS[a]+=p.xs[a];XY[a]+=p.xy[a];WXY[a]+=p.xy[a]-p.xs[a]*p.s/p.n;for(let b=0;b<K;b++){XX[a*K+b]+=p.xx[a*K+b];WXX[a*K+b]+=p.xx[a*K+b]-p.xs[a]*p.xs[b]/p.n}}}
 const TSS=SS-S*S/N;const inR2=1-W/TSS;const gA=sA/nA,gB=sB/nB;let sse=0,sst=0;
 for(const p of list){const mA=p.sA/p.nA,mB=p.sB/p.nB;sse+=p.ssB-2*mA*p.sB+p.nB*mA*mA;sst+=p.ssB-2*gA*p.sB+p.nB*gA*gA;sse+=p.ssA-2*mB*p.sA+p.nA*mB*mB;sst+=p.ssA-2*gB*p.sA+p.nA*gB*gB}
 const hoR2=1-sse/sst;let fxR2=NaN;if(h){let e=0,t=0;for(let d=0;d<ND;d++){let a1=0,b1=0;for(const p of list){a1+=p.fx[d][0];b1+=p.fx[d][2]}const ga=a1/(h*k),gb=b1/(h*k);
   for(const p of list){const [A1,A2,B1,B2]=p.fx[d];const mA=A1/h,mB=B1/h;e+=B2-2*mA*B1+h*mA*mA+A2-2*mB*A1+h*mB*mB;t+=B2-2*ga*B1+h*ga*ga+A2-2*gb*A1+h*gb*gb}}fxR2=1-e/t}
 const MSB=(TSS-W)/(k-1),MSW=W/(N-k),n0=(N-n2/N)/(k-1);const icc=(MSB-MSW)/(MSB+(n0-1)*MSW);
 const mat=v=>Array.from({length:K},(_,a)=>Array.from({length:K},(_,b)=>v[a*K+b]));
 const CXX=mat(XX).map((r,a)=>r.map((v,b)=>v-XS[a]*XS[b]/N)),CXY=Array.from(XY,(v,a)=>v-XS[a]*S/N);const b0=solve(CXX,CXY);const trAlone=b0.reduce((s2,v,a)=>s2+v*CXY[a],0)/TSS;
 const bw=solve(mat(WXX),Array.from(WXY));const trWithin=bw.reduce((s2,v,a)=>s2+v*WXY[a],0)/W;const total=1-(1-trWithin)*(1-inR2);
 return {N,k,inR2,hoR2,fxR2,icc,trAlone,trWithin,total}}
const KEYS=[['inR2','person share, in-sample R2'],['hoR2','person share, HELD-OUT R2 (half split)'],['fxR2','person share, held-out, fixed 5+5 posts per person'],['icc','person share, intraclass correlation (ANOVA)'],['trAlone','10 traits alone, R2 (in-sample)'],['trWithin','10 traits, share of WITHIN-person variance (in-sample, person fixed effects only)'],['total','person + 10 traits, in-sample R2']];
function analyze(tag,title,rows,h,B=500){const people=[...new Set(rows.map(r=>r.pid))].sort();const ix=new Map(people.map((p,i)=>[p,i]));const rand=rng(606);
 const st=YEARS.map(()=>new Array(people.length).fill(null));YEARS.forEach((y,yi)=>{const g=new Map();for(const r of rows)if(r.yr===y){let a=g.get(r.pid);if(!a){a=[];g.set(r.pid,a)}a.push(r)}for(const p of people){const a=g.get(p);if(a)st[yi][ix.get(p)]=personStat(a,rand,h)}});
 const point=YEARS.map((y,yi)=>stats(st[yi].filter(Boolean),h));const rb=rng(607);const boot=[];
 for(let b=0;b<B;b++){const draw=Array.from({length:people.length},()=>Math.floor(rb()*people.length));boot.push(YEARS.map((y,yi)=>{const l=[];for(const d of draw){const s=st[yi][d];if(s)l.push(s)}return stats(l,h)}))}
 log(`\n${tag}. ${title}. people ${people.length}. intervals: percentile bootstrap over people, B=${B}`);log('measure'.padEnd(52)+YEARS.map(y=>String(y).padStart(22)).join('')+'   2025-26 mean minus 2021-22 mean');
 log('posts'.padEnd(52)+point.map(p=>String(p.N).padStart(22)).join(''));log('people'.padEnd(52)+point.map(p=>String(p.k).padStart(22)).join(''));
 for(const [k,lab] of KEYS){if(k==='fxR2'&&!h)continue;const cells=YEARS.map((y,yi)=>{const v=point[yi][k];const bs=boot.map(b=>b[yi][k]);const lo=quantile(bs,0.025),hi=quantile(bs,0.975);num(`${tag}.${k}.${y}`,v,lo,hi,point[yi].N,point[yi].k,`${lab}, ${y} (${title})`);return `${v.toFixed(3)} [${lo.toFixed(3)}, ${hi.toFixed(3)}]`});
  const dv=(point[4][k]+point[5][k])/2-(point[0][k]+point[1][k])/2;const db=boot.map(b=>(b[4][k]+b[5][k])/2-(b[0][k]+b[1][k])/2);const dlo=quantile(db,0.025),dhi=quantile(db,0.975);
  num(`${tag}.${k}.early`,(point[0][k]+point[1][k])/2,quantile(boot.map(b=>(b[0][k]+b[1][k])/2),0.025),quantile(boot.map(b=>(b[0][k]+b[1][k])/2),0.975),point[0].N+point[1].N,null,`${lab}, mean of 2021 and 2022 (${title})`);
  num(`${tag}.${k}.late`,(point[4][k]+point[5][k])/2,quantile(boot.map(b=>(b[4][k]+b[5][k])/2),0.025),quantile(boot.map(b=>(b[4][k]+b[5][k])/2),0.975),point[4].N+point[5].N,null,`${lab}, mean of 2025 and 2026 (${title})`);
  num(`${tag}.${k}.diff`,dv,dlo,dhi,null,people.length,`${lab}: 2025-26 mean minus 2021-22 mean (${title})`);
  log(lab.padEnd(52)+cells.map(c=>c.padStart(22)).join('')+`   ${dv>=0?'+':''}${dv.toFixed(3)} [${dlo.toFixed(3)}, ${dhi.toFixed(3)}]`)}
 log('variance of ln(1+reactions)'.padEnd(52)+YEARS.map((y,yi)=>{const l=st[yi].filter(Boolean);let N=0,S=0,SS=0;for(const p of l){N+=p.n;S+=p.s;SS+=p.ss}const v=(SS-S*S/N)/(N-1);num(`${tag}.var.${y}`,v,null,null,N,l.length,`variance of ln(1+reactions), ${y} (${title})`);return v.toFixed(3).padStart(22)}).join(''))}
log('D. WHO VS WHAT BY YEAR. outcome ln(1+reactions). "person share" = how much of the post-to-post variation in a year is between people.');
log('in-sample R2 is biased up when people have few posts; held-out R2 predicts a post from the same person\'s OTHER posts that year; the fixed 5+5 version gives every person the same weight of evidence in every year.');
analyze('D1','people with 10+ posts in the year',pyMin(R,10),5);
const bal=balancedSet(R,5);analyze('D2','balanced panel (same 266 people every year, 5+ posts a year)',R.filter(r=>bal.has(r.pid)),null);
done();
