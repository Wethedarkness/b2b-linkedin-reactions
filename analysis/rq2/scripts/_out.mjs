// rq2 output helper: every printed line is kept, every reported number remembers the line it was printed on.
import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const HERE=path.dirname(fileURLToPath(import.meta.url));
export const OUT=path.join(HERE,'..','out');
export function mkOut(name){const lines=[];const nums={};
 const p=(s='')=>{for(const l of String(s).split('\n')){lines.push(l);console.log(l)}return lines.length};
 const num=(key,o,line)=>{if(nums[key])throw new Error('duplicate key '+key);nums[key]={...o,source:`out/${name}.txt:${line??lines.length}`}};
 const done=()=>{fs.writeFileSync(path.join(OUT,name+'.txt'),lines.join('\n')+'\n');if(Object.keys(nums).length)fs.writeFileSync(path.join(OUT,name+'.json'),JSON.stringify(nums,null,1))};
 return {p,num,done,nums,lines}}
export const f2=x=>x.toFixed(2);export const f3=x=>x.toFixed(3);
export const ci=c=>`${c.mult.toFixed(3)} [${c.lo.toFixed(3)}, ${c.hi.toFixed(3)}]`;
export const pfmt=l=>l<-300?'<1e-300':l<-4?'1e'+l.toFixed(1):Math.pow(10,l).toFixed(4);
export const people=rows=>new Set(rows.map(r=>r.pid)).size;
// posts with the trait, and people who have both kinds of post (the only people the row is estimated from)
export function traitCounts(rows,feats){const out={};for(const [n,f] of feats){let k=0;const yes=new Set(),no=new Set();for(const r of rows){if(f(r)){k++;yes.add(r.pid)}else no.add(r.pid)}let both=0;for(const x of yes)if(no.has(x))both++;out[n]={posts:k,peopleBoth:both}}return out}
// chi-square upper tail (regularised incomplete gamma), returns log10 p
export function chi2log10p(x,k){const a=k/2,xx=x/2;const lg=z=>{const g=7,c=[0.99999999999980993,676.5203681218851,-1259.1392167224028,771.32342877765313,-176.61502916214059,12.507343278686905,-0.13857109526572012,9.9843695780195716e-6,1.5056327351493116e-7];z-=1;let s=c[0];for(let i=1;i<g+2;i++)s+=c[i]/(z+i);const t=z+g+0.5;return 0.5*Math.log(2*Math.PI)+(z+0.5)*Math.log(t)-t+Math.log(s)};
 if(xx<a+1){let s=1/a,t=1/a;for(let n=1;n<500;n++){t*=xx/(a+n);s+=t;if(t<s*1e-15)break}const P=Math.exp(-xx+a*Math.log(xx)-lg(a))*s;return Math.log10(Math.max(1-P,1e-320))}
 let b=xx+1-a,c=1e300,d=1/b,h=d;for(let i=1;i<500;i++){const an=-i*(i-a);b+=2;d=an*d+b;if(Math.abs(d)<1e-300)d=1e-300;c=b+an/c;if(Math.abs(c)<1e-300)c=1e-300;d=1/d;const del=d*c;h*=del;if(Math.abs(del-1)<1e-15)break}
 return (-xx+a*Math.log(xx)-lg(a)+Math.log(h))/Math.LN10}
