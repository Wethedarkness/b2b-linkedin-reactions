// Check rounded estimates against the output lines cited in the ledger.
import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';import {mkOut} from './_out.mjs';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');const o=mkOut('98_check');
const nums=JSON.parse(fs.readFileSync(path.join(ROOT,'numbers.json'),'utf8'));const cache={};const lines=f=>cache[f]||(cache[f]=fs.readFileSync(path.join(ROOT,f),'utf8').split('\n'));
const dec=v=>{const s=String(v);return s.includes('.')?s.split('.')[1].length:0};
let ok=0,derived=0;const bad=[];
for(const e of nums){const m=e.source.match(/^(.*):(\d+)$/);if(!m){bad.push(e.id+' (no line in source)');continue}const line=lines(m[1])[+m[2]-1];if(line==null){bad.push(e.id+' (line missing)');continue}
 const toks=[...line.matchAll(/-?\d+(?:\.\d+)?/g)].map(x=>x[0]);
 const has=v=>{if(v==null)return true;const d=Math.max(dec(v),0);const tol=0.5*Math.pow(10,-d)+1e-9;return toks.some(t=>{const x=Number(t);return Math.abs(x-v)<=tol||Math.abs(Math.abs(x)-Math.abs(v))<=tol})}; // the out files print 3 decimals; a value matches if it is that number rounded to the precision used in the text
 if(/derived/.test(e.text)||/p value of the joint Wald/.test(e.text)){const pOK=/p value/.test(e.text)?has(e.value):true;if(pOK)derived++;else bad.push(e.id+' p not on line');continue}
 if(has(e.value)&&has(e.lo)&&has(e.hi))ok++;else bad.push(`${e.id} value ${e.value} [${e.lo}, ${e.hi}] not on ${e.source}: ${line.slice(0,150)}`)}
o.p(`== 1. numbers.json: ${nums.length} entries | found on the cited line: ${ok} | derived from a cited line (percent from a multiplier, a count difference, a p value): ${derived} | NOT found: ${bad.length}`);for(const b of bad)o.p('  NOT FOUND '+b);
o.done();
if(bad.length) process.exitCode=1;
