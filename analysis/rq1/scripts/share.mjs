// A check I added after the paper. How many posts did the highest-median tenth of authors write,
// and does their share of top posts hold up when I rank authors on posts I don't count?
import {loadBench,median,rng,quantile} from '../../lib.mjs';import {people} from './core.mjs';
const rows=loadBench(),gs=people(rows),G=gs.length,k=Math.round(.1*G);
// The same seed and draw order as C.mjs, so ties break the same way.
const R=rng(171204);
const elite=new Set(gs.map(g=>({pid:g[0].pid,med:median(g.map(r=>r.r)),tie:R()})).sort((a,b)=>b.med-a.med||b.tie-a.tie).slice(0,k).map(a=>a.pid));
const top=rows.map(r=>({r,tie:R()})).sort((a,b)=>b.r.r-a.r.r||b.tie-a.tie).slice(0,Math.round(rows.length/10));
const pct=(n,d)=>(100*n/d).toFixed(1)+'%';
const own=rows.filter(r=>elite.has(r.pid)).length;
console.log(`Highest-median tenth of authors: ${k} of ${G} people, ${own} of ${rows.length} posts (${pct(own,rows.length)})`);
console.log(`Their share of the top tenth of posts: ${pct(top.filter(o=>elite.has(o.r.pid)).length,top.length)}`);
// Rank authors on a random half of each person's posts, then take the top tenth of the other half.
const B=200,S=rng(171206),out=[];
for(let b=0;b<B;b++){
 const rank=[],rest=[];
 for(const g of gs){const o=g.map(r=>({r,u:S()})).sort((a,b)=>a.u-b.u),h=Math.floor(o.length/2);
  rank.push({pid:g[0].pid,med:median(o.slice(0,h).map(x=>x.r.r)),tie:S()});for(const x of o.slice(h))rest.push({r:x.r,tie:S()})}
 const hi=new Set(rank.sort((a,b)=>b.med-a.med||b.tie-a.tie).slice(0,k).map(a=>a.pid)),n=Math.round(rest.length/10);
 out.push(100*rest.sort((a,b)=>b.r.r-a.r.r||b.tie-a.tie).slice(0,n).filter(x=>hi.has(x.r.pid)).length/n);
}
console.log(`Ranked on one half and counted on the other, ${B} random splits: mean ${(out.reduce((a,b)=>a+b)/B).toFixed(1)}%, middle 95% ${quantile(out,.025).toFixed(1)} to ${quantile(out,.975).toFixed(1)}%`);
