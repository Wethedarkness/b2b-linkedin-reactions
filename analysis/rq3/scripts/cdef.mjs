import {loadBench,fe,traits,L1,FORMATS,TOPICS,OCCASION,holm,rng,quantile} from '../../lib.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
assert(fs.readFileSync('out/b.txt','utf8').includes('"share7_5"'));
const R=loadBench(), IM=FORMATS.slice(1,3),emit=x=>console.log(JSON.stringify(x));
const testFamily=(array,family)=>{assert.equal(array.length,family);for(const x of holm(array)){assert(Number.isFinite(x.mult)&&x.se>0);emit({...x,family})}};
const fit=(a,X)=>fe(a,X,[['reactions',L1]]).res.reactions.coef;
const support=(a,k,base,term)=>{
 const B=new Set(),T=new Set();let nb=0,nt=0;
 for(const row of a){if(row[k]===base){nb++;B.add(row.pid)}else if(row[k]===term){nt++;T.add(row.pid)}}
 return {posts:a.length,people:new Set(a.map(r=>r.pid)).size,basePosts:nb,formatPosts:nt,overlap:[...T].filter(p=>B.has(p)).length};
};
const imageFits=(id,label,a,topic=true)=>{const c=fit(a,traits({topic}));return IM.map((fmt,i)=>({id:id+'_'+(i+1),label,fmt,...support(a,'fmt','text only',fmt),...c['format: '+fmt]}))};
const non=TOPICS.filter(k=>!OCCASION.includes(k));assert.equal(non.length,4);
const C=TOPICS.flatMap((topic,j)=>imageFits('c'+j,topic,R.filter(r=>r.cat===topic),false));
C.push(...imageFits('c9','non-occasion',R.filter(r=>non.includes(r.cat))));testFamily(C,20);
const order=(x,y)=>x<y?-1:x>y?1:0;
const windowDays=30, B=5000, seed=3172026;
function pair(img){
 const cells=new Map();for(const r of R){if(!r.cat||!(img.includes(r.fmt)||r.fmt==='text only'))continue;
 const k=JSON.stringify([r.pid,r.cat,r.lb]);if(!cells.has(k))cells.set(k,[[],[]]);cells.get(k)[+(r.fmt==='text only')].push(r)}
 const pairs=[],used=new Set();let eligible=0;
 for(const [images,texts] of cells.values()){
 const edges=[];for(const i of images)for(const t of texts){const gap=Math.abs(i.t-t.t);if(gap<=windowDays*86400)edges.push({i,t,gap})}
 eligible+=edges.length;edges.sort((a,b)=>a.gap-b.gap||order(String(a.i.id),String(b.i.id))||order(String(a.t.id),String(b.t.id)));
 for(const {i,t} of edges){if(used.has(i.id)||used.has(t.id))continue;
 assert(i.pid===t.pid&&i.cat===t.cat&&i.lb===t.lb&&Math.abs(i.t-t.t)<=windowDays*86400&&img.includes(i.fmt)&&t.fmt==='text only');
 pairs.push({pid:i.pid,raw:t.r?i.r/t.r:null,plus:(i.r+1)/(t.r+1),win:+(i.r>t.r),tie:+(i.r===t.r)});used.add(i.id);used.add(t.id)}
 }
 assert.equal(used.size,2*pairs.length);return {pairs,eligible};
}
function pairsStats(img,j){const {pairs,eligible}=pair(img),random=rng(seed),ids=new Map();
 for(const q of pairs){if(!ids.has(q.pid))ids.set(q.pid,ids.size);q.g=ids.get(q.pid)}
 const n=ids.size, raw=pairs.filter(q=>q.raw!==null).sort((a,b)=>a.raw-b.raw),plus=[...pairs].sort((a,b)=>a.plus-b.plus);
 const rawPeople=new Set(raw.map(q=>q.pid)).size;
 const size=new Int32Array(n),wins=new Int32Array(n),zero=new Int32Array(n);for(const q of pairs){size[q.g]++;wins[q.g]+=q.win;zero[q.g]+=+(q.raw===null)}
 const weights=new Int32Array(n);weights.fill(1);
 // Weighted order statistics are exactly equivalent to concatenating all sampled clusters then sorting.
 const mid=(arr,k,len)=>{let cum=0,left=null;const lo=Math.floor((len-1)/2),hi=Math.floor(len/2);for(const q of arr){cum+=weights[q.g];if(cum>lo&&left===null)left=q[k];if(cum>hi)return (left+q[k])/2}throw Error('bootstrap empty')};
 const compute=()=>{let s=0,w=0,z=0;for(let i=0;i<n;i++){s+=weights[i]*size[i];w+=weights[i]*wins[i];z+=weights[i]*zero[i]}
 return [mid(raw,'raw',s-z),100*w/s,mid(plus,'plus',s)]};
 const base=compute(),sims=[[],[],[]];assert.equal(base[0],quantile(raw.map(q=>q.raw),.5));assert.equal(base[2],quantile(plus.map(q=>q.plus),.5));
 for(let b=0;b<B;b++){weights.fill(0);for(let i=0;i<n;i++)weights[Math.floor(random()*n)]++;
 const values=compute();for(let m=0;m<3;m++)sims[m].push(values[m]);}
 const summary={id:'d'+j,label:img.join(' or '),windowDays,B,seed,eligible,posts:2*pairs.length,people:n,pairs:pairs.length,rawPairs:raw.length,rawPeople,zeroText:pairs.length-raw.length,wins:pairs.filter(q=>q.win).length,ties:pairs.filter(q=>q.tie).length};
 for(const [idx,k] of ['raw','win','plus'].entries())summary[k]={value:base[idx],lo:quantile(sims[idx],.025),hi:quantile(sims[idx],.975)};emit(summary);
}
pairsStats(IM,0);pairsStats([IM[0]],1);pairsStats([IM[1]],2);
const text=R.filter(r=>r.fmt==='text only'),c=fit(text,traits().filter(([k])=>!k.startsWith('format: ')));
testFamily(TOPICS.slice(1,4).map((topic,i)=>({id:'e'+i,label:topic,...support(text,'cat',TOPICS[0],topic),...c['topic: '+topic]})),3);
const splits=[['company 0',r=>r.half===0],['company 1',r=>r.half===1],['2025',r=>r.yr===2025],['2026',r=>r.yr===2026],['tagged',r=>r.tagP||r.tagC],['untagged',r=>!r.tagP&&!r.tagC]];
const F=splits.flatMap(([label,f],i)=>imageFits('f'+i,label,R.filter(f)));for(let i=0;i<12;i+=4)assert.equal(F[i].posts+F[i+2].posts,R.length);testFamily(F,12);
