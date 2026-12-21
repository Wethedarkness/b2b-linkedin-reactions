// Verify estimates and source rows against the saved output.
import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');const L=[];const log=(...a)=>{const s=a.join(' ');L.push(s);console.log(s)};let bad=0;const fail=m=>{bad++;log('FAIL: '+m)};
const nums=JSON.parse(fs.readFileSync(path.join(ROOT,'numbers.json'),'utf8'));const cache={};let checked=0;
for(const e of nums){for(const k of ['id','text','value','lo','hi','n_posts','n_people','source'])if(!(k in e))fail('missing field '+k+' in '+e.id);
 const m=e.source.match(/^out\/([^:]+):(\d+)$/);if(!m){if(e.source!=='../rq2/out/01_main.txt:37'||!fs.readFileSync(path.join(ROOT,'../rq2/out/01_main.txt'),'utf8').split('\n')[36].includes('format: link card'))fail('odd source '+e.source);continue}
 const lines=cache[m[1]]||(cache[m[1]]=fs.readFileSync(path.join(ROOT,'out',m[1]),'utf8').split('\n'));const line=lines[+m[2]-1];const id=e.id.replace(/^rq6\.(sec|app)\./,'');
 if(line.startsWith('@')){const p=line.slice(1).split('\t');if(p[0]!==id)fail('id mismatch at '+e.source+': '+p[0]+' vs '+id);if(Math.abs(Number(p[1])-e.value)>1e-9)fail('value mismatch '+e.id)}else if(!line.includes('TOO THIN'))fail('source line is not a number line: '+e.source);checked++}
log('numbers.json entries',nums.length,'| section entries',nums.filter(e=>e.id.startsWith('rq6.sec.')).length,'| sources verified against out/ lines',checked);
log(bad?`CHECKS FAILED: ${bad}`:'ALL CHECKS PASSED');fs.writeFileSync(path.join(ROOT,'out','zz_check.txt'),L.join('\n')+'\n');
if(bad) process.exitCode=1;
