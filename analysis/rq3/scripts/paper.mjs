import fs from 'node:fs';import assert from 'node:assert/strict';import {TOPICS,FORMATS} from '../../lib.mjs';
const M=new Map(), ledger=[];
for(const f of ['a','b','cdef'])fs.readFileSync(`out/${f}.txt`,'utf8').trim().split('\n').forEach((s,i)=>{const row=JSON.parse(s);M.set(row.id,{...row,source:`out/${f}.txt:${i+1}`})});
const R=id=>{assert(M.has(id),id);return M.get(id)};
function log(id,text,x,r,n=r.posts,p=r.people){const {value,lo=null,hi=null}=typeof x==='number'?{value:x}:x;
 assert([value,n,p].every(Number.isFinite)&&((lo===null&&hi===null)||lo<=value&&hi>=value),id);
 ledger.push({id:'rq3.'+id,text,value,lo,hi,n_posts:n,n_people:p,source:r.source});}
const design={level:95,threshold:5,labels:TOPICS.length,occasion:R('sample').occasion.length,other:4,images:[1,2,3],steps:6,neutral:1,percent:100,years:R('sample').years};console.log(JSON.stringify(design));
for(const [k,v] of Object.entries(design))if(typeof v==='number')log('design.'+k,'Design: '+k,v,{...R('sample'),source:'out/paper.txt:1'});
for(const n of design.images)log('imageCount.'+n,'Image format threshold',n,{...R('sample'),source:'out/paper.txt:1'});
for(const year of design.years)log('year.'+year,'Posting year',year,R('sample'));
const fields=(id,keys)=>{let r=R(id);for(let k of keys)log(id+'.'+k,`${r.fmt||r.label||id}: ${k}`,r[k],r)};
fields('sample',['posts','people','companies','blank']);const labels=['Occasion','Tags person','Tags company','Industry insight','Personal story','Celebratory','Hiring','Event','Company update','Product update','Customer highlight','Meme'];
const keys=['occ','tagP','tagC',...TOPICS];
for(let i=0;i<6;i++){const id='a'+i,r=R(id);fields(id,['posts','people']);for(const [j,k] of keys.entries())log(id+'.'+k,`${r.fmt}: ${labels[j]} (% of posts)`,r.stats[k],r)}
for(const r of M.values()){
 if(r.mult!==undefined){const base=r.id.startsWith('e')?'industry insight':'text only',text=[r.name||r.label,r.fmt].filter(Boolean).join(', ');log(r.id,`${text} vs ${base}; 1 + reactions multiplier`,{...r,value:r.mult},r);
 if(!r.id.startsWith('b'))fields(r.id,['posts','people','overlap','formatPosts','basePosts']);}
 if(r.id.startsWith('share'))log(r.id,`${r.fmt}: ${r.measure} on log scale, step ${r.step}`,r,r);
 if(/^d\d$/.test(r.id)){fields(r.id,['windowDays','B','posts','people','pairs','rawPairs','rawPeople','zeroText','wins','ties']);for(const k of ['raw','plus','win'])log(r.id+'.'+k,`${r.label}: ${k==='raw'?'median raw reaction ratio for positive text denominators':k==='plus'?'median one-plus ratio':'strict wins (%)'}`,r[k],r,k==='raw'?2*r.rawPairs:r.posts,k==='raw'?r.rawPeople:r.people)}
}
for(const [name,id] of Object.entries({ladder:'b1_1',topic:'c0_1',reverse:'e0',split:'f0_1'}))log('holm.'+name,`Holm tests: ${name}`,R(id).family,R(id),name==='reverse'?R(id).posts:R('sample').posts,name==='reverse'?R(id).people:R('sample').people);
for(const k of ['b','c','e','f']){const a=[...M.values()].filter(r=>r.id.startsWith(k)&&r.family);assert.equal(a.length,a[0].family);const fails=a.filter(r=>r.adjP>=.05).map(x=>x.id);console.log('Holm',k,a.length,'fail',fails.join(','));assert.deepEqual(fails,({b:Array.from({length:7},(_,i)=>'b'+(i+1)+'_4'),c:['c2_1'],e:[],f:[]})[k]);}
fs.writeFileSync('numbers.json',JSON.stringify(ledger,null,2)+'\n');
