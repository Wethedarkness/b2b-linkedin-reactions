// Optional private rebuild. No row, identifier or individual point is written.
import {loadBench,median,rng} from '../analysis/lib.mjs';
import {people} from '../analysis/rq1/scripts/core.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const rows=loadBench(),groups=people(rows),random=rng(171204);
assert.deepEqual([rows.length,groups.length,new Set(rows.map(r=>r.cid)).size],[90944,2303,587]);
// Match rq1/scripts/C.mjs, including the order of random draws for ties.
const authors=groups.map(g=>({g,med:median(g.map(r=>r.r)),tie:random()})).sort((a,b)=>b.med-a.med||b.tie-a.tie);
const top=rows.map(r=>({r,tie:random()})).sort((a,b)=>b.r.r-a.r.r||b.tie-a.tie).slice(0,Math.round(rows.length/10));
const elite=new Set(authors.slice(0,230).map(a=>a.g[0].pid));
assert.equal(top.filter(o=>elite.has(o.r.pid)).length/top.length,0.6207389487574225);
assert.equal(top.at(-1).r.r,189);
// Integer counts 0 through 9, then 10 rows per decade. Every edge
// lies halfway between integers. The fixed upper limit covers the tail.
const edges=Array.from({length:11},(_,j)=>j-.5);
for(let j=11;j<=42;j++)edges.push(Math.round(10**(j/10))-.5);
const columns=Array.from({length:80},(_,i)=>{
 const a=authors.slice(Math.round(i*authors.length/80),Math.round((i+1)*authors.length/80));
 const bins=Array(edges.length-1).fill(0);
 for(const {g} of a)for(const {r} of g){
  const bin=edges.findIndex(v=>v>r)-1;
  assert(bin>=0 && Number.isInteger(r));bins[bin]++;
 }
 return {people:a.length,median:median(a.map(d=>d.med)),bins};
}).reverse();
assert.equal(columns.flatMap(c=>c.bins).reduce((a,b)=>a+b),90944);
const out=JSON.stringify({edges,columns})+'\n',dest=new URL('./density.json',import.meta.url);
if(process.argv.includes('--check'))assert.equal(fs.readFileSync(dest,'utf8'),out);else fs.writeFileSync(dest,out);
console.log(rows.length,authors.length,top.length,columns.length,'rank groups; maximum bin size',Math.max(...columns.flatMap(x=>x.bins)));
