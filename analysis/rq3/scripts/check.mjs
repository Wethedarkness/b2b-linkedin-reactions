import fs from 'node:fs';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';
const read=f=>fs.readFileSync(f,'utf8');
const files=['numbers.json'], original=files.map(read);
for(const name of ['a','b','cdef','paper']){const text=execFileSync(process.execPath,[`scripts/${name}.mjs`],{encoding:'utf8'});assert.equal(text,read(`out/${name}.txt`));console.log('Identical deterministic rerun:',name)}
assert.deepEqual(files.map(read),original);
const ledger=JSON.parse(original[0]);
for(const entry of ledger){const {id,value,lo,hi,n_posts,n_people,source}=entry;assert.deepEqual(Object.keys(entry),['id','text','value','lo','hi','n_posts','n_people','source']);assert(id.startsWith('rq3.'));assert(n_posts>=n_people&&n_people>0);const [file,line]=source.split(':');const x=JSON.parse(read(file).trim().split('\n')[Number(line)-1]);const flat=v=>typeof v==='object'&&v?Object.values(v).flatMap(flat):[v];const vals=flat(x);for(const q of [value,lo,hi])if(q!==null)assert(vals.includes(q),`${id} ${q} missing in ${source}`);}
console.log('Verified every source and number:',ledger.length);
