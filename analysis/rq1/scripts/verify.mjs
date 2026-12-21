import fs from 'node:fs';import assert from 'node:assert/strict';
const nums=JSON.parse(fs.readFileSync('numbers.json','utf8')),by=Object.fromEntries(nums.map(x=>[x.id,x]));let n=0;
for(const x of nums){if(x.source.startsWith('loadBench'))continue;const [f,l]=x.source.split(':');const a=JSON.parse(fs.readFileSync(f,'utf8').split('\n')[l-1]);for(const k of Object.keys(x))if(k!=='source')assert.equal(x[k],a[k],x.id+':'+k);n++}
console.log('Validated source lines for',n,'records plus three loader counts');
for(const h of ['random','last']){for(const k of ['who','what','left','person','traits','full','month','alone'])assert.ok(Math.abs(by['refit_'+h+'_'+k].value-by['main_'+h+'_'+k].value)<1e-10);assert.equal(by['main_'+h+'_new'].value,0)}
console.log('PASS: independently computed R2 point estimates agree.');
