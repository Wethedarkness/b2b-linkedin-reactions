import fs from 'node:fs';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const read=f=>fs.readFileSync(f,'utf8');
const H=read('docs/index.html');
assert.equal((H.match(/<figure\b/g)||[]).length,5);
assert(!H.includes('noindex')); assert(!H.includes('—'));
for(const [,link] of H.matchAll(/(?:href|src)="([^"]+)"/g)) {
 if(link.startsWith('#'))assert(H.includes(`id="${link.slice(1)}"`),link);
 else if(!link.includes(':'))assert(fs.existsSync('docs/'+link),link);
}
const D=JSON.parse(read('figures/density.json'));
assert.equal(D.columns.flatMap(c=>c.bins).reduce((a,b)=>a+b),90944);
assert(D.columns.every(c=>c.people>=20));
assert.equal(D.columns.reduce((s,c)=>s+c.people,0),2303);
assert.deepEqual(D.edges.slice(0,11),Array.from({length:11},(_,j)=>j-.5));
assert(D.edges.slice(1).every((v,i)=>v-D.edges[i]>=1&&v%1===.5));
assert(D.columns.every(c=>c.bins.length===D.edges.length-1));
for(let j=0;j<10;j++)assert(D.columns.some(c=>c.bins[j]>0));
const tex=read('paper/main.tex');
const abs=tex.split('\\begin{abstract}')[1].split('\\end{abstract}')[0].trim().replaceAll('\\%','%');
assert.equal(H.match(/<p id="abstract">(.*?)<\/p>/s)[1].replaceAll('&gt;','>'),abs);
const conflict='I co-founded Imagine AI, which helps B2B companies post on LinkedIn and runs the ',customers='Some of the companies in it are customers, and some of their posts may have been drafted with our product.';
for(const s of [conflict,customers])assert(H.includes(s)&&read('README.md').includes(s));
// Numbers that appear in the page text but not in a figure.
const share=read('analysis/rq1/out/share.txt');
for(const s of ['11.6%','60.9%'])assert(share.includes(s)&&H.includes(s),s);
const A1=Object.fromEntries(read('analysis/rq1/out/A.txt').split('\n').filter(l=>l.startsWith('{')).map(l=>JSON.parse(l)).map(x=>[x.id.replace('main_random_',''),x.value]));
for(const v of [A1.traits-A1.month,A1.full-A1.traits])assert(H.includes((100*v/(1-A1.month)).toFixed(1)+'%'));
const robust=read('analysis/rq2/out/02_robust.txt').split('\n');
for(const [row,main,avg] of [['format: 3+ images','1.74','1.42 [1.32,1.53]'],['topic: event','1.22','1.00 [0.94,1.08]']]){
 const l=robust.find(l=>l.startsWith(row)&&l.includes(avg));assert(l&&l.includes(main+' ['),row);
 assert(H.includes('from '+main+'× to '+avg.replace(' ','× ').replace(',',', ')),row);
}
for(const csv of ['fig2-values.csv','fig3-values.csv'])assert.equal(read('figures/'+csv),read('docs/figures/'+csv));
for(let i=1;i<=5;i++){
 const svg=read(`docs/img/fig${i}.svg`);
 assert(!/undefined|NaN|Infinity|—/.test(svg));
 assert([...svg.matchAll(/font-size="([\d.]+)"/g)].every(m=>Number(m[1])>=13));
}
const atlas=read('docs/img/fig2.svg');
const main=JSON.parse(read('analysis/rq2/out/01_main.json'));
const model=Object.entries(main).filter(([k,x])=>k.startsWith('main.')&&x.lo!=null);
assert.equal(model.length,32);
const interval=r=>`${r.value.toFixed(2)} [${r.lo.toFixed(2)}, ${r.hi.toFixed(2)}]`;
for(const [k,r] of model){assert(atlas.includes('>'+interval(r)+'</text>'),k);assert(atlas.includes('>'+r.traitPosts.toLocaleString('en-US')+'</text>'),k)}
const responses=read('analysis/rq4/out/analysis.txt').trim().split('\n').map(l=>JSON.parse(l)).filter(r=>r.scope==='all'&&r.model==='A'&&['c','s'].includes(r.on));
assert.equal(responses.length,42);
function csvRows(i){
 return read('figures/fig'+i+'-values.csv').trim().split('\n').slice(1).map(row=>row.match(/"[^"]*"|[^,]+/g).map(s=>s.replaceAll('"','')));
}
const tab2=csvRows(2),tab3=csvRows(3);assert.equal(tab2.length,32);assert.equal(tab3.length,60);
const triple=r=>[r.value,r.lo,r.hi];
const rx=(start,v)=>Number((start+282*Math.log(v/.58)/Math.log(4)).toFixed(2));
for(const [i,row] of tab2.entries()){
 const item=main['main.'+row[0]],y=94+26*[0,5,13,16,21,27].filter(a=>i>=a).length+30*i+15;
 assert.deepEqual(row.slice(2,7).map(Number),[item.traitPosts,item.n_posts,...triple(item)]);
 assert(atlas.includes('<circle cx="'+rx(196,item.value)+'" cy="'+y+'"'));
 for(const [on,col,offset] of [['c',7,-5.5],['s',10,5.5]]){
  const q=responses.find(r=>r.t===row[0]&&r.on===on);
  if(i>=21){assert(!q);continue}
  assert.deepEqual(row.slice(col,col+3).map(Number),triple(q));
  const z=y+offset;
  assert(atlas.includes('<line x1="'+rx(610,q.lo)+'" y1="'+z+'" x2="'+rx(610,q.hi)+'" y2="'+z+'"'),row[0]);
  const exact=610+282*Math.log(q.value/.58)/Math.log(4),to=v=>Number(v.toFixed(2));
  assert(atlas.includes(on==='c'?'<rect x="'+to(exact-3.6)+'" y="'+(z-3.6)+'" width="7.2"':'<polygon points="'+to(exact)+','+to(z-4.8)+' '),row[0]);
 }
}
for(const phrase of ['62.1% [56.6, 67.8]','70.3% [68.3, 72.3]','5.5% [4.9, 6.1]','24.2% [22.6, 25.9]'])assert(read('docs/img/fig1.svg').includes(phrase));
process.argv.push('--check'); await import('./build.mjs');
// Check source values independently of byte-for-byte rerendering.
const get=n=>read(`docs/img/fig${n}.svg`);
const db=n=>Object.fromEntries(JSON.parse(read(`analysis/rq${n}/numbers.json`)).map(v=>[v.id,v]));
const source1=db(1),source3=db(3),source5=db(5),source7=db(7);
const check=(n,s)=>assert(get(n).includes(s),`Figure ${n}: ${s}`);
const fmt=(v,p=2,z=1)=>`${(z*v.value).toFixed(p)}${z===100?'%':''} [${(z*v.lo).toFixed(p)}, ${(z*v.hi).toFixed(p)}]`;
for(const k of ['tail10_below','tail10_hit','tail10_elite','main_random_who','main_random_what','main_random_left'])for(const n of [1,'1-mobile'])check(n,fmt(source1[k],1,100));
for(const k of ['tail10_n','tail10_cut','main_random_n'])check(1,source1[k].value.toLocaleString('en-US'));
for(const key of ['twice','rate0','rate1','rate2','fc.full.11.low','fc.full.11.high'])check(2,fmt(source5['rq5.'+key],key.startsWith('rate')?1:2));
for(let i=0;i<6;i++){
 for(const [j,key] of ['occ','event','personal_story','hiring','company_update','celebratory','industry_insight','product_update','customer_highlight','meme'].entries()){
  const rec=source3['rq3.a'+i+'.'+key];
  check(3,j===0?fmt(rec,1):'>'+rec.value.toFixed(1)+'</text>');
  assert.deepEqual(tab3[j*6+i].slice(2).map(Number),[source3['rq3.a'+i+'.posts'].value,...triple(rec)]);
 }
 check(3,source3[`rq3.a${i}.posts`].value.toLocaleString('en-US'));
 for(const j of [1,2])check(3,fmt(source3[`rq3.b${i+1}_${j}`]));
}
for(const [k,v] of Object.entries(source7))if(/^(gap_own_[0-4]|gap_mate_[0-3]|(own|mate)24(_pm|_pw)?|pw_[0-2]|wk_own[0-2])$/.test(k))check(4,fmt(v));
for(const k of ['own24','wk_own0','pw_0'])check(4,(source7[k].n_units||source7[k].n_posts).toLocaleString('en-US'));
const yearly=read('analysis/rq6/out/b_multipliers.txt').split('\n').filter(l=>/^@B1\.reactions\./.test(l)&&!l.includes('r2within'));
assert.equal(yearly.length,60);
const round=x=>Number(x.toFixed(2));
for(const [i,row] of yearly.entries()){
 const [,v,lo,hi,n,g]=row.split('\t').map(Number),j=Math.floor(i/6);
 const x=j%5*192+36+27*(i%6),y=a=>round(534+199*Math.floor(j/5)+150-134*Math.log(a/.44)/Math.log(2.7/.44));
 check(5,`<circle cx="${x}" cy="${y(v)}"`);check(5,`<line x1="${x}" y1="${y(lo)}" x2="${x}" y2="${y(hi)}"`);
 check(2,`>${v.toFixed(2)}</text>`);for(const count of [n,g])check(5,`>${count.toLocaleString('en-US')}</text>`);
}
for(const row of read('analysis/rq6/out/b_multipliers.txt').split('\n').filter(l=>/^@B2\.reactions\..*\.(early|late|ratio)\t/.test(l))){const [,value,lo,hi]=row.split('\t').map(Number);check(5,fmt({value,lo,hi}))}
const habits=read('analysis/rq6/out/a_habits.txt').split('\n').filter(l=>/^@A2\./.test(l)&&!/text only|any URL|<300/.test(l));
assert.equal(habits.length,66);
for(const l of habits){
 const [k,v]=l.split('\t');if(k.includes('medlen')){check(5,'>'+v+'</text>');continue}
 const [,name,yr]=k.match(/^@A2\.(.+)\.(20\d\d)$/);
 const j=['fmt: 1-2 images','fmt: 3+ images','fmt: video','fmt: link card','len: 300-799','len: 800-1499','len: 1500+','ends with ?','hashtags','link in text'].indexOf(name);assert(j>=0);
 const x=192*(j%5)+37+24*(yr-2021),y=round(71+151*Math.floor(j/5)+111-84*v/60);
 check(5,'<circle cx="'+x+'" cy="'+y+'"');if(+yr===2021||+yr===2026)check(5,'>'+Number(v).toFixed(1)+'%</text>');
}
for(const [,dest] of read('README.md').matchAll(/\]\(([^)]+)\)/g))if(!dest.includes(':')&&!dest.startsWith('#'))assert(fs.existsSync(dest),dest);
console.log('All five source audits, ten SVG/PNG pairs and two CSV mirrors, local links and 60 annual estimates with whiskers passed.');
