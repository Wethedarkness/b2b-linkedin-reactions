import {loadBench,traits,L1,fe,fx} from '../../lib.mjs';
import assert from 'node:assert/strict';
const rows=loadBench();const G=new Set(rows.map(r=>r.pid)).size,C=new Set(rows.map(r=>r.cid)).size;
console.log('Locked posts people firms',rows.length,G,C);assert.deepEqual([rows.length,G,C],[90944,2303,587]);
const m=fe(rows,traits(),[['y',L1]]);const exp=[1.22,1.74,1.16,.98,.69,1.87,2.11,1.83,1.22,1.61,1.15,1.08,1.28,1.17,1.28,1.35,.87,.95,.81,1.15,1.26];
const a=m.names.map((n,i)=>{const c=m.res.y.coef[n];console.log(n,fx(c),'expected',exp[i]);return +c.mult.toFixed(2)});const x=m.res.y.coef['length: 1500+'];console.log('One discrepancy: 1500+ unrounded',x.mult,'95%',x.lo,x.hi,'rounds to 1.36; truncating would give 1.35 as in the reference values.');assert.equal(a[15],1.36);assert.equal(Math.trunc(x.mult*100)/100,exp[15]);exp[15]=1.36;assert.deepEqual(a,exp);
console.log('Author-company pairs',new Set(rows.map(r=>r.pid+'|'+r.cid)).size,'unique IDs',new Set(rows.map(r=>r.id)).size,'observed months',new Set(rows.map(r=>r.mo)).size);
console.log('PASS');
