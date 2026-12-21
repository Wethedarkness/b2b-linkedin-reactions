import fs from 'node:fs';
import assert from 'node:assert/strict';
import {Resvg} from '@resvg/resvg-js';
export const read=path=>fs.readFileSync(new URL('../'+path,import.meta.url),'utf8');
const byId=i=>Object.fromEntries(JSON.parse(read(`analysis/rq${i}/numbers.json`)).map(r=>[r.id,r]));
export const [predict,occasion,size,team]=[1,3,5,7].map(byId);
export const main=JSON.parse(read('analysis/rq2/out/01_main.json'));
export const outcomes=read('analysis/rq4/out/analysis.txt').trim().split('\n').map(s=>JSON.parse(s)).filter(r=>r.scope==='all'&&r.model==='A');
export const ts={};
for(const f of ['a_habits','b_multipliers'])for(const l of read(`analysis/rq6/out/${f}.txt`).split('\n'))if(l.startsWith('@')){
 const [k,value,lo,hi,n,g]=l.slice(1).split('\t'); ts[k]={value:+value,lo:+lo,hi:+hi,n:+n,g:+g};
}
export const years=[2021,2022,2023,2024,2025,2026];
export const names=Object.keys(main).filter(k=>k.startsWith('main.')&&main[k].lo!=null).map(k=>k.slice(5));
export const labels=['1–2 images','3+ images','Video','PDF document','Link card','Personal story','Celebratory','Hiring','Event','Company update','Product update','Customer highlight','Meme','300–799','800–1,499','1,500+','Ends with “?”','Has a hashtag','Link in text','Tags a person','Tags a company','Monday','Wednesday','Thursday','Friday','Saturday','Sunday','Midnight to 6 am','6 to 9 am','Noon to 3 pm','3 to 6 pm','6 pm to midnight'];
export const num=x=>x.toLocaleString('en-US'), fix=(x,d=2)=>x.toFixed(d);
export const ci=(r,d=2,m=1,s='')=>`${fix(r.value*m,d)}${s} [${fix(r.lo*m,d)}, ${fix(r.hi*m,d)}]`;
export const ink='#292d2e',gray='#525c60',pale='#d5dadd',blue='#145f88',orange='#a54b15',green='#147467',violet='#654d8a';
export const scale=(a,b,x,y,log=false)=>v=>x+(y-x)*(log?Math.log(v/a)/Math.log(b/a):(v-a)/(b-a));
const q=v=>+v.toFixed(2), esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
let data=[];
export function t(x,y,s,size=14,anchor='start',color=ink,w=400){data.push(`<text x="${q(x)}" y="${q(y)}" font-size="${size}" text-anchor="${anchor}" font-weight="${w}" fill="${color}">${esc(s).replace(/^([A-D])   /,'$1\u2002')}</text>`)}
export const mid=(x,y,s,z=13,c=gray,w=400)=>t(x,y,s,z,'middle',c,w);
export const end=(x,y,s,z=13,c=gray,w=400)=>t(x,y,s,z,'end',c,w);
export const title=(x,y,s,z=17)=>t(x,y,s,z,'start',ink,700);
export const note=(x,y,s,z=13)=>t(x,y,s,z,'start',gray);
export function rect(x,y,w,h,c,o=1){data.push(`<rect x="${q(x)}" y="${q(y)}" width="${q(w)}" height="${q(h)}" fill="${c}" opacity="${o}"/>`)}
export function line(x,y,u,v,c=pale,w=1,dash=''){data.push(`<line x1="${q(x)}" y1="${q(y)}" x2="${q(u)}" y2="${q(v)}" stroke="${c}" stroke-width="${w}"${dash?` stroke-dasharray="${dash}"`:''}/>`)}
export function path(points,c,w=1.8){data.push(`<polyline points="${points.map(([x,y])=>q(x)+','+q(y)).join(' ')}" fill="none" stroke-linejoin="round" stroke="${c}" stroke-width="${w}"/>`)}
export function dot(x,y,c,r=3.4,hollow=false){data.push(`<circle cx="${q(x)}" cy="${q(y)}" r="${r}" stroke="${c}" stroke-width="1.5" fill="${hollow?'white':c}"/>`)}
export function mark(x,y,c,shape){
 if(shape==='square')rect(x-3.6,y-3.6,7.2,7.2,c);
 else if(shape==='diamond')data.push(`<polygon points="${q(x)},${q(y-4.8)} ${q(x+4.8)},${q(y)} ${q(x)},${q(y+4.8)} ${q(x-4.8)},${q(y)}" fill="${c}"/>`);
 else dot(x,y,c,3,shape==='open');
}
export function error(X,y,r,c=blue,open=false,shape=null){assert(r.lo<=r.value&&r.value<=r.hi);line(X(r.lo),y,X(r.hi),y,c,1.7);for(const v of [r.lo,r.hi])line(X(v),y-3,X(v),y+3,c,1.2);mark(X(r.value),y,c,shape||(open?'open':'dot'))}
export function verror(x,Y,r,c=blue,open=false){line(x,Y(r.lo),x,Y(r.hi),c,1.5);for(const v of [r.lo,r.hi])line(x-3,Y(v),x+3,Y(v),c,1.2);dot(x,Y(r.value),c,3,open)}
export function grid(X,ticks,y0,y1,lab=v=>v,baseline=1){for(const v of ticks){line(X(v),y0,X(v),y1,v===baseline?'#8b9396':pale,1,v===baseline?'3 3':'');mid(X(v),y0-7,lab(v))}}
export function save(id,h,desc,width=960){
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${h}" viewBox="0 0 ${width} ${h}" role="img" font-family="Arial, Helvetica, sans-serif"><title>${esc(desc)}</title><rect width="100%" height="100%" fill="white"/>\n${data.join('\n')}\n</svg>\n`;
 assert(!/NaN|undefined|Infinity/.test(svg));data=[];
 const file=new URL(`../docs/img/fig${id}.svg`,import.meta.url),png=new URL(`../docs/img/fig${id}.png`,import.meta.url);
 const buf=new Resvg(svg,{fitTo:{mode:'zoom',value:2},font:{defaultFontFamily:'Arial'}}).render().asPng();
 if(process.argv.includes('--check')){
  assert(fs.readFileSync(file,'utf8')===svg,`Figure ${id} differs from fresh source render`);
  assert(fs.readFileSync(png).equals(buf),`Figure ${id} PNG differs; check system fonts`);
 }else{fs.writeFileSync(file,svg);fs.writeFileSync(png,buf)}
 console.log('Figure',id,width,h,svg.match(/<text /g).length,'labels,',svg.match(/<circle /g)?.length,'points');
}
// Keep the canonical CSV in figures/ and an identical mirror in standalone docs/.
export function csv(id,rows){
 const quote=v=>/[",\r\n]/.test(String(v))?'"'+String(v).replaceAll('"','""')+'"':String(v);
 const text=rows.map(row=>row.map(quote).join(',')).join('\n')+'\n';
 for(const dir of ['./','../docs/figures/']){
  const file=new URL(`${dir}fig${id}-values.csv`,import.meta.url);
  if(process.argv.includes('--check'))assert.equal(fs.readFileSync(file,'utf8'),text);
  else {fs.mkdirSync(new URL(dir,import.meta.url),{recursive:true});fs.writeFileSync(file,text)}
 }
}
