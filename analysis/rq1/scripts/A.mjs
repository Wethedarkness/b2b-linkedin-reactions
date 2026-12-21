import {loadBench,L1,traits} from '../../lib.mjs';import {runA,fit} from './core.mjs';
const rows=loadBench();for(const r of rows)r.y=L1(r);fit(rows,traits(),'pid',true,true);runA(rows,'main',undefined,undefined,true);
