import {loadBench,traits} from '../../lib.mjs';import {runA,ranks,people} from './core.mjs';
const rows=loadBench();runA(people(rows).filter(g=>g.length>=30).flat(),'min30');runA(loadBench({quotes:true}),'quotes',traits({time:true,quote:true}));
for(const g of Object.values(Object.groupBy(rows,r=>r.mo)))ranks(g,(r,v)=>r.pct=v);runA(rows,'rank',undefined,r=>r.pct);
for(const h of [0,1])runA(people(rows.filter(r=>r.half===h)).filter(g=>g.length>=10).flat(),'half'+h);
