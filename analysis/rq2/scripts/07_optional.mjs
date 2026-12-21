// RQ2 OPTIONAL. Number of people tagged (1, 2-4, 5+) and number of images (1, 2, 3-4, 5+), main model with those rows swapped in.
import {loadBench,fe,traits,L1} from '../../lib.mjs';
import {mkOut} from './_out.mjs';
const o=mkOut('07_optional');const B=loadBench();const fxs=x=>`${x.mult.toFixed(3)} [${x.lo.toFixed(3)}, ${x.hi.toFixed(3)}]`;
const stepsOf=(m,names)=>{const c=m.res.reactions.coef,V=m.res.reactions.cov,ix=Object.fromEntries(m.names.map((n,i)=>[n,i]));return names.map((a,i)=>{if(!i)return null;const b=names[i-1];const d=c[a].b-c[b].b,se=Math.sqrt(V[ix[a]][ix[a]]+V[ix[b]][ix[b]]-2*V[ix[a]][ix[b]]);return {mult:Math.exp(d),lo:Math.exp(d-1.96*se),hi:Math.exp(d+1.96*se)}})};
o.p('== OPTIONAL 1. NUMBER OF PEOPLE TAGGED (baseline: tags no person). Main model with "tags a person" replaced by three rows.');
{const tb=n=>n>=5?'5+':n>=2?'2-4':n>=1?'1':'0';const names=['people tagged: 1','people tagged: 2-4','people tagged: 5+'];const F=[...traits({time:true}).filter(([n])=>n!=='tags a person'),...['1','2-4','5+'].map(v=>['people tagged: '+v,r=>tb(r.nm)===v])];const m=fe(B,F,[['reactions',L1]],{cov:true});const c=m.res.reactions.coef;const st=stepsOf(m,names);
 o.p(`N ${m.N} posts, ${m.G} people | posts: none ${B.filter(r=>tb(r.nm)==='0').length} | 1: ${B.filter(r=>tb(r.nm)==='1').length} | 2-4: ${B.filter(r=>tb(r.nm)==='2-4').length} | 5+: ${B.filter(r=>tb(r.nm)==='5+').length}`);
 names.forEach((n,i)=>{const ln=o.p(`  ${n.padEnd(20)} ${fxs(c[n])}${st[i]?'   vs the row above: '+fxs(st[i]):''}`);o.num('opt.'+n,{text:`${n} vs no person tagged, main model`,value:c[n].mult,lo:c[n].lo,hi:c[n].hi,n_posts:m.N,n_people:m.G},ln);if(st[i])o.num('opt.step.'+n,{text:`${n} vs the row below it in count`,value:st[i].mult,lo:st[i].lo,hi:st[i].hi,n_posts:m.N,n_people:m.G},ln)})}
o.p('');o.p('== OPTIONAL 2. NUMBER OF IMAGES (baseline: text only). Main model with the two image-format rows replaced by image-count rows.');
{const isImg=r=>r.fmt==='1-2 images'||r.fmt==='3+ images';const ib=r=>!isImg(r)?null:r.ni>=5?'5+':r.ni>=3?'3-4':r.ni===2?'2':r.ni===1?'1':'count not recorded';const labs=['1','2','3-4','5+','count not recorded'];const cnt={};for(const r of B){const k=ib(r);if(k)cnt[k]=(cnt[k]||0)+1}
 const F=[...traits({time:true}).filter(([n])=>n!=='format: 1-2 images'&&n!=='format: 3+ images'),...labs.map(v=>['images: '+v,r=>ib(r)===v])];const m=fe(B,F,[['reactions',L1]],{cov:true});const c=m.res.reactions.coef;const names=labs.slice(0,4).map(v=>'images: '+v).filter(n=>c[n]);const st=stepsOf(m,names);
 o.p(`N ${m.N} posts, ${m.G} people | image posts by count: ${labs.map(v=>v+': '+(cnt[v]||0)).join(' | ')}`);
 names.forEach((n,i)=>{const ln=o.p(`  ${n.padEnd(20)} ${fxs(c[n])}${st[i]?'   vs the row above: '+fxs(st[i]):''}`);o.num('opt.'+n,{text:`${n} vs text only, main model`,value:c[n].mult,lo:c[n].lo,hi:c[n].hi,n_posts:m.N,n_people:m.G},ln);if(st[i])o.num('opt.step.'+n,{text:`${n} vs the row below it in count`,value:st[i].mult,lo:st[i].lo,hi:st[i].hi,n_posts:m.N,n_people:m.G},ln)});
 if(c['images: count not recorded'])o.p(`  images: count not recorded  ${fxs(c['images: count not recorded'])}`)}
o.done();
