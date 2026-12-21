// Shared library: sample definitions and fixed-effects estimator.
// Data lives in ../data (see data/README.md). Post-level data is not redistributed.
import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const HERE=path.dirname(fileURLToPath(import.meta.url));
export const DATA=process.env.B2B_DATA_DIR||path.join(HERE,'..','data');
export const BACKFILL_DIR=path.join(process.env.B2B_BACKFILL_DIR||path.join(HERE,'..','data','backfill'),path.sep);
export const FORMATS=['text only','1-2 images','3+ images','video','PDF document','link card']; // baseline = text only
export const TOPICS=['industry_insight','personal_story','celebratory','hiring','event','company_update','product_update','customer_highlight','meme']; // baseline = industry_insight
export const OCCASION=['celebratory','event','hiring','personal_story','company_update'];
export const LENS=['<300','300-799','800-1499','1500+']; // baseline = <300 characters
export const WDS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun']; // US Eastern time; baseline = Tue
export const HBS=['0-5','6-8','9-11','12-14','15-17','18-23']; // US Eastern hour bands; baseline = 9-11
export const lenBand=n=>n<300?'<300':n<800?'300-799':n<1500?'800-1499':'1500+';
export const hourBand=h=>h<6?'0-5':h<9?'6-8':h<12?'9-11':h<15?'12-14':h<18?'15-17':'18-23';
export const half=cid=>parseInt(cid.slice(0,8),16)%2; // company split: 0 = first half, 1 = second half
export const monthIdx=t=>{const d=new Date(t*1000);return d.getUTCFullYear()*12+d.getUTCMonth()};
export const yearOf=t=>new Date(t*1000).getUTCFullYear();
// Format, first match wins: (quote repost) > video > PDF > 3+ images > 1-2 images > link card > text only
export const fmtOf=r=>r.rep?'quote repost':(r.vid||r.mt==='video')?'video':(r.doc||r.mt==='document')?'PDF document':(r.ni>=3||r.mt==='carousel')?'3+ images':(r.ni>=1||r.mt==='image')?'1-2 images':r.art?'link card':'text only';
const minPostsFilter=(rows,n)=>{if(!n)return rows;const c=new Map();for(const r of rows)c.set(r.pid,(c.get(r.pid)||0)+1);return rows.filter(r=>c.get(r.pid)>=n)};

/** Benchmark set, people's OWN posts, 2025-01-01..2026-11-20.
 * Default = the LOCKED paper sample: no quote reposts, reactions read 14+ days after posting, 10+ posts per person after all filters.
 * opts.quotes=true keeps quote reposts (fmt 'quote repost'); opts.minAge / opts.minPosts change the other two filters (robustness only). */
export function loadBench(opts={}){const {quotes=false,minAge=14,minPosts=10}=opts;const rows=[];
 for(const l of fs.readFileSync(path.join(DATA,'bench-own.jsonl'),'utf8').trim().split('\n')){const r=JSON.parse(l);
  if(r.rep&&!quotes)continue;if(r.age<minAge)continue;
  r.fmt=fmtOf(r);r.lb=lenBand(r.len);r.hb=hourBand(r.hr);r.mo=monthIdx(r.t);r.yr=yearOf(r.t);r.half=half(r.cid);
  r.linkText=r.url&&r.fmt!=='link card'; // a URL typed in the text of a post that has no link card
  r.tagP=r.nm>0;r.tagC=r.nc>0;r.occ=OCCASION.includes(r.cat);
  r.hasRB=r.rl>=0||r.rp>=0||r.re>=0||r.ri>=0||r.ra>=0||r.rf>=0; // reaction-type breakdown present
  rows.push(r);}
 return minPostsFilter(rows,minPosts);}
/** Reaction types for a row with hasRB (a missing type = 0). LinkedIn API keys: LIKE, PRAISE=celebrate, EMPATHY=love, APPRECIATION=support, INTEREST=insightful, ENTERTAINMENT=funny. */
export const rx=r=>({like:Math.max(r.rl,0),celebrate:Math.max(r.rp,0),love:Math.max(r.re,0),support:Math.max(r.ra,0),insightful:Math.max(r.ri,0),funny:Math.max(r.rf,0)});

/** Backfill: the same kind of people, their OWN posts back to 2021 (Monid pull, counts read Dec 17 2026; posts before Dec 3 2026 so every count is 14+ days old).
 * No topic labels, no tags, no reaction types, and PDF posts cannot be seen (they show up as text only). Formats: video, 3+ images, 1-2 images, link card, text only.
 * Default = locked: own author handle, non-empty text, no reposts of any kind. opts.reposts=true keeps reposts-with-text (rep=true). opts.fromYear default 2021. */
export function loadBackfill(opts={}){const {reposts=false,fromYear=2021,minPosts=0}=opts;const dir=BACKFILL_DIR;
 const hnd=u=>decodeURIComponent((u||'').replace(/[?#].*$/,'').replace(/\/+$/,'').split('/in/')[1]||'').toLowerCase();
 const bp=JSON.parse(fs.readFileSync(dir+'people.json','utf8'));const hOf=Object.fromEntries(bp.map(p=>[p.pid,hnd(p.url)]));const cOf=Object.fromEntries(bp.map(p=>[p.pid,p.cid]));
 const fmtET=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',hour:'numeric',hour12:false});
 const cut=Date.parse('2026-12-03')/1000,start=Date.parse(fromYear+'-01-01')/1000;const rows=[];const seen=new Set();
 for(const f of fs.readdirSync(dir+'raw')){const a=JSON.parse(fs.readFileSync(dir+'raw/'+f,'utf8'));const pid=f.replace('.json','');
  for(const p of a){if(seen.has(p.id))continue;seen.add(p.id);if(!p.createdUtc||p.createdUtc>=cut||p.createdUtc<start||!p.engagement||p.engagement.reactions==null)continue;
   const h=decodeURIComponent(p.author?.handle||'').toLowerCase();if(!h||h!==hOf[pid])continue;const t=(p.text||'').trim();if(!t.length)continue;
   const rep=!!(p.repostId||p.repostText||p.repostUrl);if(rep&&!reposts)continue;const ni=(p.images||[]).length;
   const parts=fmtET.formatToParts(new Date(p.createdUtc*1000));const wd=parts.find(x=>x.type==='weekday').value;let hr=+parts.find(x=>x.type==='hour').value;if(hr===24)hr=0;
   const fmt=rep?'quote repost':p.videoUrl?'video':ni>=3?'3+ images':ni>=1?'1-2 images':p.articleUrl?'link card':'text only';
   const url=/https?:\/\//.test(t);
   rows.push({id:p.id,pid,cid:cOf[pid],t:p.createdUtc,r:p.engagement.reactions,c:p.engagement.comments??0,s:p.engagement.reposts??0,len:t.length,lb:lenBand(t.length),fmt,rep,ni,
    hash:/(^|\s)#[A-Za-z]/.test(t),q:/\?\s*$/.test(t),url,linkText:url&&fmt!=='link card',wd,hr,hb:hourBand(hr),mo:monthIdx(p.createdUtc),yr:yearOf(p.createdUtc),half:cOf[pid]?half(cOf[pid]):null,text:t});}}
 return minPostsFilter(rows,minPosts);}

// ---------- estimator: OLS with absorbed fixed effects, cluster-robust 95% intervals
const erfc=x=>{const z=Math.abs(x),t=2/(2+z);const ty=4*t-2;const c=[-1.3026537197817094,6.4196979235649026e-1,1.9476473204185836e-2,-9.561514786808631e-3,-9.46595344482036e-4,3.66839497852761e-4,4.2523324806907e-5,-2.0278578112534e-5,-1.624290004647e-6,1.303655835580e-6,1.5626441722e-8,-8.5238095915e-8,6.529054439e-9,5.059343495e-9,-9.91364156e-10,-2.27365122e-10,9.6467911e-11,2.394038e-12,-6.886027e-12,8.94487e-13,3.13092e-13,-1.12708e-13,3.81e-16,7.106e-15,-1.523e-15,-9.4e-17,1.21e-16,-2.8e-17];let d=0,dd=0;for(let j=c.length-1;j>0;j--){const tmp=d;d=ty*d-dd+c[j];dd=tmp}const v=t*Math.exp(-z*z+0.5*(c[0]+ty*d)-dd);return x>=0?v:2-v};
/** two-sided normal p for a z score; log10p stays finite when p underflows */
export function pNorm(z){const a=Math.abs(z);const p=erfc(a/Math.SQRT2);const log10p=a<8?Math.log10(Math.max(p,1e-320)):(-a*a/2-Math.log(a)-0.5*Math.log(2*Math.PI)+Math.log(2)+Math.log1p(-1/(a*a)))/Math.LN10;return {p,log10p}}
/** Holm step-down. items: [{name, log10p}] -> same items with adjLog10p (capped at 0) and adjP */
export function holm(items){const m=items.length;const s=[...items].sort((a,b)=>a.log10p-b.log10p);let run=-Infinity;s.forEach((it,i)=>{const v=Math.min(0,it.log10p+Math.log10(m-i));run=Math.max(run,v);it.adjLog10p=run;it.adjP=Math.pow(10,run)});return items}
/**
 * fe(rows, feats, outcomes, opts)
 *  feats:    [[name, row=>number|boolean], ...]   (constant columns are dropped)
 *  outcomes: [[name, row=>number], ...]           e.g. ['reactions', r=>Math.log1p(r.r)]
 *  opts.fe:  array of key functions to absorb, default [r=>r.pid, r=>r.mo]  (person + calendar month)
 *  opts.cluster: key function for the clustered intervals, default r=>r.pid
 * returns {N, G, names, res:{[outcome]: {coef:{[name]:{b,se,z,p,log10p,mult,lo,hi}}, r2within}}}
 *  mult = exp(b) = the multiplier on (1+outcome) when the outcome is a log1p; lo/hi = its 95% interval.
 */
export function fe(rows,feats,outcomes,opts={}){const N=rows.length;const keys=opts.fe||[r=>r.pid,r=>r.mo];const ck=opts.cluster||(r=>r.pid);
 const idx=f=>{const m=new Map();const a=new Int32Array(N);for(let i=0;i<N;i++){const k=f(rows[i]);let v=m.get(k);if(v===undefined){v=m.size;m.set(k,v)}a[i]=v}return [a,m.size]};
 const FE=keys.map(idx);const CL=idx(ck);
 const demean=v=>{for(let it=0;it<2000;it++){let mx=0;for(const [ix,n] of FE){const s=new Float64Array(n),k=new Float64Array(n);for(let i=0;i<N;i++){s[ix[i]]+=v[i];k[ix[i]]++}for(let i=0;i<N;i++){const d=s[ix[i]]/k[ix[i]];v[i]-=d;const a=Math.abs(d);if(a>mx)mx=a}}if(mx<1e-10||FE.length<2)break}return v};
 let cols=feats.map(([n,f])=>[n,Float64Array.from(rows,r=>+f(r)||0)]).filter(([n,c])=>{let mn=Infinity,mx=-Infinity;for(const v of c){if(v<mn)mn=v;if(v>mx)mx=v}return mx>mn});
 const names=cols.map(c=>c[0]);const Xd=cols.map(c=>demean(c[1]));const K=Xd.length;
 const XtX=Xd.map(a=>Xd.map(b=>{let s=0;for(let i=0;i<N;i++)s+=a[i]*b[i];return s}));
 const inv=Am=>{const n=Am.length,Mx=Am.map((r,i)=>[...r,...r.map((_,j)=>i==j?1:0)]);for(let i=0;i<n;i++){let p=i;for(let k=i+1;k<n;k++)if(Math.abs(Mx[k][i])>Math.abs(Mx[p][i]))p=k;[Mx[i],Mx[p]]=[Mx[p],Mx[i]];const v=Mx[i][i];if(Math.abs(v)<1e-12)throw new Error('singular design (collinear features): '+names[i]);for(let j=0;j<2*n;j++)Mx[i][j]/=v;for(let k=0;k<n;k++)if(k!=i){const f=Mx[k][i];if(f)for(let j=0;j<2*n;j++)Mx[k][j]-=f*Mx[i][j]}}return Mx.map(r=>r.slice(n))};
 const Bi=K?inv(XtX):[];const G=CL[1];const res={};
 for(const [on,of] of outcomes){const y=demean(Float64Array.from(rows,of));const Xty=Xd.map(a=>{let s=0;for(let i=0;i<N;i++)s+=a[i]*y[i];return s});
  const b=Bi.map(r=>r.reduce((s,v,j)=>s+v*Xty[j],0));let rss=0,tss=0;const u=new Float64Array(N);for(let i=0;i<N;i++){let f=0;for(let j=0;j<K;j++)f+=Xd[j][i]*b[j];u[i]=y[i]-f;rss+=u[i]*u[i];tss+=y[i]*y[i]}
  const S=Array.from({length:G},()=>new Float64Array(K));for(let i=0;i<N;i++){const g=CL[0][i];for(let j=0;j<K;j++)S[g][j]+=Xd[j][i]*u[i]}
  const meat=Array.from({length:K},()=>new Float64Array(K));for(const s of S)for(let a=0;a<K;a++)for(let c=0;c<K;c++)meat[a][c]+=s[a]*s[c];
  const adj=G/(G-1)*(N-1)/(N-K);const coef={};names.forEach((n,j)=>{let t=0;for(let a=0;a<K;a++){let w=0;for(let d=0;d<K;d++)w+=meat[a][d]*Bi[d][j];t+=Bi[j][a]*w}const se=Math.sqrt(t*adj);const z=b[j]/se;coef[n]={b:b[j],se,z,...pNorm(z),mult:Math.exp(b[j]),lo:Math.exp(b[j]-1.96*se),hi:Math.exp(b[j]+1.96*se)}});
  res[on]={coef,r2within:1-rss/tss,cov:opts.cov?(()=>{const V=Array.from({length:K},()=>new Float64Array(K));for(let i=0;i<K;i++)for(let j=0;j<K;j++){let t=0;for(let a=0;a<K;a++){let w=0;for(let d=0;d<K;d++)w+=meat[a][d]*Bi[d][j];t+=Bi[i][a]*w}V[i][j]=t*adj}return V})():undefined};}
 return {N,G,K,names,res};}
/** the standard trait list of the main model. opt: {topic=true, tags=true, time=false, quote=false} */
export function traits(o={}){const {topic=true,tags=true,time=false,quote=false}=o;const F=[];
 for(const v of ['1-2 images','3+ images','video','PDF document','link card',...(quote?['quote repost']:[])])F.push(['format: '+v,r=>r.fmt===v]);
 if(topic)for(const v of TOPICS.slice(1))F.push(['topic: '+v,r=>r.cat===v]);
 for(const v of LENS.slice(1))F.push(['length: '+v,r=>r.lb===v]);
 F.push(['ends with ?',r=>r.q],['hashtags',r=>r.hash],['link in text',r=>r.linkText]);
 if(tags)F.push(['tags a person',r=>r.tagP],['tags a company',r=>r.tagC]);
 if(time){for(const v of WDS.filter(x=>x!=='Tue'))F.push(['day: '+v,r=>r.wd===v]);for(const v of HBS.filter(x=>x!=='9-11'))F.push(['hour: '+v,r=>r.hb===v])}
 return F;}
export const L1=r=>Math.log1p(r.r);
export const fx=c=>c?`${c.mult.toFixed(2)}x [${c.lo.toFixed(2)}, ${c.hi.toFixed(2)}]`:'-';
/** deterministic RNG (mulberry32) */
export function rng(seed=12345){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
/** cluster bootstrap by person: stat(rowsResampled)->number|number[]; returns array of B stats. Resampled people get fresh ids so fixed effects stay separate. */
export function bootPeople(rows,stat,B=200,seed=7){const by=new Map();for(const r of rows){let a=by.get(r.pid);if(!a){a=[];by.set(r.pid,a)}a.push(r)}const ids=[...by.keys()];const R=rng(seed);const out=[];
 for(let b=0;b<B;b++){const s=[];for(let i=0;i<ids.length;i++){const g=by.get(ids[Math.floor(R()*ids.length)]);for(const r of g)s.push({...r,pid:'b'+i})}out.push(stat(s))}return out}
export const quantile=(a,q)=>{const s=[...a].sort((x,y)=>x-y);const p=(s.length-1)*q;const lo=Math.floor(p),hi=Math.ceil(p);return s[lo]+(s[hi]-s[lo])*(p-lo)};
export const median=a=>quantile(a,0.5);
