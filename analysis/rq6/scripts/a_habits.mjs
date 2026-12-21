// A. How habits changed, by year. All posts; balanced panel (5+ posts in every year); person-weighted (mean of person shares, 10+ posts that year).
import {load,YEARS,cnt,pyMin,balancedSet,nP,logger,median,pct} from './common.mjs';
const {log,num,done}=logger('a_habits');const R=load();const bal=balancedSet(R,5);
log('A. HABITS BY YEAR. backfill posts',R.length,'people',nP(R),'| balanced panel (5+ posts every year 2021-2026):',bal.size,'people');
const first=new Map();for(const r of R){const f=first.get(r.pid);if(f===undefined||r.yr<f)first.set(r.pid,r.yr)}
const in21=new Set(R.filter(r=>r.yr===2021).map(r=>r.pid));
log('\nA1. panel by year (all posts)');log('year  posts  people  ppl10+  posts_by_10+  med_posts/person  med_reactions  zero_react%  ppl_also_2021  new_entrants  %posts_by_2021_cohort  balanced_posts');
for(const y of YEARS){const a=R.filter(r=>r.yr===y);const c=cnt(a,r=>r.pid);const p10=[...c.values()].filter(v=>v>=10).length;const a10=a.filter(r=>c.get(r.pid)>=10);
 const also=[...c.keys()].filter(p=>in21.has(p)).length;const neu=[...c.keys()].filter(p=>first.get(p)===y).length;const by21=a.filter(r=>in21.has(r.pid)).length;const bp=a.filter(r=>bal.has(r.pid)).length;
 log(y,String(a.length).padStart(6),String(c.size).padStart(6),String(p10).padStart(6),String(a10.length).padStart(8),String(median([...c.values()])).padStart(8),String(median(a.map(r=>r.r))).padStart(10),pct(a.filter(r=>r.r===0).length,a.length).padStart(10),String(also).padStart(10),String(neu).padStart(10),pct(by21,a.length).padStart(12),String(bp).padStart(12));
 num(`A.posts.${y}`,a.length,null,null,a.length,c.size,`posts in ${y}`);num(`A.people.${y}`,c.size,null,null,a.length,c.size,`people with a post in ${y}`);
 num(`A.people10.${y}`,p10,null,null,a10.length,p10,`people with 10+ posts in ${y}`);num(`A.posts10.${y}`,a10.length,null,null,a10.length,p10,`posts by people with 10+ posts in ${y}`);
 num(`A.zero.${y}`,100*a.filter(r=>r.r===0).length/a.length,null,null,a.length,c.size,`% of ${y} posts with zero reactions`);
 num(`A.medreact.${y}`,median(a.map(r=>r.r)),null,null,a.length,c.size,`median reactions per post, ${y}`);
 num(`A.also2021.${y}`,also,null,null,a.length,c.size,`people posting in ${y} who also posted in 2021`);num(`A.new.${y}`,neu,null,null,a.length,c.size,`people whose first post in the data is in ${y}`);
 num(`A.postsBy2021cohort.${y}`,100*by21/a.length,null,null,a.length,c.size,`% of ${y} posts written by people who posted in 2021`);}
num('A.balanced.people',bal.size,null,null,R.filter(r=>bal.has(r.pid)).length,bal.size,'people with 5+ posts in every year 2021-2026');
num('A.in2021.people',in21.size,null,null,R.filter(r=>in21.has(r.pid)).length,in21.size,'people with 1+ post in 2021');
num('A.later.people',nP(R)-in21.size,null,null,R.filter(r=>!in21.has(r.pid)).length,nP(R)-in21.size,'people whose first post is 2022 or later');
const FE=[['fmt: text only',r=>r.fmt==='text only'],['fmt: 1-2 images',r=>r.fmt==='1-2 images'],['fmt: 3+ images',r=>r.fmt==='3+ images'],['fmt: video',r=>r.fmt==='video'],['fmt: link card',r=>r.fmt==='link card'],
 ['hashtags',r=>r.hash],['link in text',r=>r.linkText],['any URL in text',r=>r.url],['ends with ?',r=>r.q],['len: <300',r=>r.lb==='<300'],['len: 300-799',r=>r.lb==='300-799'],['len: 800-1499',r=>r.lb==='800-1499'],['len: 1500+',r=>r.lb==='1500+']];
function table(tag,title,rowsOf){log('\n'+title);log('feature'.padEnd(18)+YEARS.map(y=>String(y).padStart(8)).join(''));
 const per=YEARS.map(y=>rowsOf(y));
 for(const [n,f] of FE){const v=per.map(a=>100*a.filter(f).length/a.length);log(n.padEnd(18)+v.map(x=>x.toFixed(1).padStart(8)).join(''));YEARS.forEach((y,i)=>num(`${tag}.${n}.${y}`,v[i],null,null,per[i].length,nP(per[i]),`% of ${y} posts: ${n} (${title.split('.')[0]})`))}
 const ml=per.map(a=>median(a.map(r=>r.len)));log('median length'.padEnd(18)+ml.map(x=>String(Math.round(x)).padStart(8)).join(''));YEARS.forEach((y,i)=>num(`${tag}.medlen.${y}`,ml[i],null,null,per[i].length,nP(per[i]),`median characters per post, ${y}`));
 log('posts'.padEnd(18)+per.map(a=>String(a.length).padStart(8)).join(''));log('people'.padEnd(18)+per.map(a=>String(nP(a)).padStart(8)).join(''))}
table('A2','A2. share of posts (%) by year, ALL posts',y=>R.filter(r=>r.yr===y));
table('A3','A3. share of posts (%) by year, BALANCED panel (same people every year)',y=>R.filter(r=>r.yr===y&&bal.has(r.pid)));
table('A4','A4. share of posts (%) by year, people who posted in 2021',y=>R.filter(r=>r.yr===y&&in21.has(r.pid)));
// person-weighted: mean across people (10+ posts that year) of the person's own share
log('\nA5. PERSON-WEIGHTED: mean across people (10+ posts that year) of each person\'s share (%)');log('feature'.padEnd(18)+YEARS.map(y=>String(y).padStart(8)).join(''));
const P10=pyMin(R,10);const perY=YEARS.map(y=>{const g=new Map();for(const r of P10)if(r.yr===y){let a=g.get(r.pid);if(!a){a=[];g.set(r.pid,a)}a.push(r)}return [...g.values()]});
for(const [n,f] of FE){const v=perY.map(G=>100*G.reduce((s,a)=>s+a.filter(f).length/a.length,0)/G.length);log(n.padEnd(18)+v.map(x=>x.toFixed(1).padStart(8)).join(''));YEARS.forEach((y,i)=>num(`A5.${n}.${y}`,v[i],null,null,perY[i].reduce((s,a)=>s+a.length,0),perY[i].length,`mean person share (%) of ${n}, ${y}, people with 10+ posts`))}
// EXPLORATORY data-quality probe: could old link cards / images have been lost? share of text-only posts that carry a URL, by year
log('\nA6 (EXPLORATORY). data-quality probe: among TEXT-ONLY posts, % with a URL in the text; among link-card posts, % with a URL in the text');
log('text only w/ URL  '+YEARS.map(y=>{const a=R.filter(r=>r.yr===y&&r.fmt==='text only');return pct(a.filter(r=>r.url).length,a.length).padStart(8)}).join(''));
log('link card w/ URL  '+YEARS.map(y=>{const a=R.filter(r=>r.yr===y&&r.fmt==='link card');return pct(a.filter(r=>r.url).length,a.length).padStart(8)}).join(''));
done();
