// E. Comments: do the same trait rows hold for ln(1+comments), by year and in the change test? (models identical to B1/B2, other outcome)
import {load,YEARS,pyMin,nP,logger,fit,T,TN,f2,printChange,balancedSet} from './common.mjs';
const L=logger('e_comments');const {log,num,done}=L;const R=load();const P=pyMin(R,10);
log('E. COMMENTS vs REACTIONS, by year. Same models as B1 (person + month fixed effects, people with 10+ posts that year).');
const Y={};for(const y of YEARS){const a=P.filter(r=>r.yr===y);Y[y]={m:fit(a),n:a.length,g:nP(a)}}
log('\nE1. side of 1 by year: R = reactions multiplier, C = comments multiplier; "+" interval above 1, "-" interval below 1, "0" interval includes 1');
const side=c=>c.lo>1?'+':c.hi<1?'-':'0';log('trait'.padEnd(22)+YEARS.map(y=>(y+' R/C').padStart(12)).join('')+'   years with same clear side | years with opposite clear sides');
let same=0,opp=0,tot=0;for(const n of TN){let s=0,o=0;const cells=YEARS.map(y=>{const r=side(Y[y].m.res.reactions.coef[n]),c=side(Y[y].m.res.comments.coef[n]);if(r===c&&r!=='0')s++;if(r!=='0'&&c!=='0'&&r!==c)o++;return (r+'/'+c).padStart(12)});same+=s;opp+=o;tot+=6;log(n.padEnd(22)+cells.join('')+`   ${s} | ${o}`);
 num(`E1.same.${n}`,s,null,null,null,null,`years (of 6) in which reactions and comments multipliers are clearly on the same side of 1, ${n}`)}
log(`cells with the same clear side: ${same} of ${tot}; opposite clear sides: ${opp} of ${tot}`);num('E1.same.total',same,null,null,P.length,nP(P),'trait-year cells (of 60) where reactions and comments are clearly on the same side of 1');num('E1.opp.total',opp,null,null,P.length,nP(P),'trait-year cells (of 60) where reactions and comments are clearly on opposite sides of 1');
log('\nE2. correlation across the 10 rows between the reactions and comments log multipliers, by year');
for(const y of YEARS){const a=TN.map(n=>Y[y].m.res.reactions.coef[n].b),b=TN.map(n=>Y[y].m.res.comments.coef[n].b);const ma=a.reduce((s,v)=>s+v,0)/10,mb=b.reduce((s,v)=>s+v,0)/10;let sab=0,saa=0,sbb=0;for(let i=0;i<10;i++){sab+=(a[i]-ma)*(b[i]-mb);saa+=(a[i]-ma)**2;sbb+=(b[i]-mb)**2}const r=sab/Math.sqrt(saa*sbb);log(`  ${y}: r = ${r.toFixed(2)}`);num(`E2.corr.${y}`,r,null,null,Y[y].n,Y[y].g,`correlation across the 10 trait rows of reactions and comments log multipliers, ${y}`)}
log('\nE3. comments multipliers by year (copy of B1 comments, for the appendix table)');log('trait'.padEnd(22)+YEARS.map(y=>String(y).padStart(20)).join(''));
for(const n of TN){log(n.padEnd(22)+YEARS.map(y=>f2(Y[y].m.res.comments.coef[n]).padStart(20)).join(''));for(const y of YEARS){const c=Y[y].m.res.comments.coef[n];num(`E3.${n}.${y}`,c.mult,c.lo,c.hi,Y[y].n,Y[y].g,`comments multiplier, ${n}, ${y}, people with 10+ posts that year`)}}
printChange(L,'E4','comments change test, main sample (same model as B2)',P,{outcomes:['comments']});
const bal=balancedSet(R,5);printChange(L,'E5','comments change test, balanced panel (same model as C2)',R.filter(r=>bal.has(r.pid)),{outcomes:['comments']});
done();
