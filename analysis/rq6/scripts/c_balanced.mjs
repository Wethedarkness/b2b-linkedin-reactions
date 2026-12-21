// C. Same people: the balanced panel (5+ posts in EVERY year 2021..2026). Repeat B1 and B2.
import {load,YEARS,balancedSet,nP,logger,printByYear,printChange,printTrend,omnibus,period,pf} from './common.mjs';
const L=logger('c_balanced');const {log,num,done}=L;const R=load();const bal=balancedSet(R,5);const B=R.filter(r=>bal.has(r.pid));
log('C. SAME PEOPLE. balanced panel = people with 5+ posts in every year 2021-2026:',bal.size,'people,',B.length,'posts (of',nP(R),'people,',R.length,'posts)');
num('C.people',bal.size,null,null,B.length,bal.size,'balanced panel people');num('C.posts',B.length,null,null,B.length,bal.size,'balanced panel posts 2021-2026');
printByYear(L,'C1','balanced panel',B);
const ct=printChange(L,'C2','balanced panel change test, person-by-period + month fixed effects',B);
printTrend(L,'C3','balanced panel',B,['reactions','comments']);
{const a=B.filter(r=>period(r)>=0);for(const r of a)r.late=period(r);const o=omnibus(a);log(`\nC4 (EXPLORATORY, added after seeing B). omnibus Wald test that all 10 trait x period interactions are zero, balanced panel, reactions: chi2(${o.df}) = ${o.chi2.toFixed(1)}, p = ${pf(o.p)} (posts ${o.N}, people ${o.G})`);num('C4.omnibus.chi2',o.chi2,null,null,o.N,o.G,'EXPLORATORY omnibus chi2(10), balanced panel');num('C4.omnibus.p',o.p,null,null,o.N,o.G,'EXPLORATORY omnibus p, balanced panel')}
// sensitivity: a looser panel (10+ posts in each of the four test years 2021, 2022, 2025, 2026)
{const c=new Map();for(const r of R)c.set(r.py,(c.get(r.py)||0)+1);const s=new Set([...new Set(R.map(r=>r.pid))].filter(p=>[2021,2022,2025,2026].every(y=>(c.get(p+'|'+y)||0)>=10)));
 log('\nC5 (EXPLORATORY). people with 10+ posts in each of 2021, 2022, 2025, 2026:',s.size);printChange(L,'C5','people with 10+ posts in each of 2021, 2022, 2025 and 2026',R.filter(r=>s.has(r.pid)),{outcomes:['reactions']})}
done();
