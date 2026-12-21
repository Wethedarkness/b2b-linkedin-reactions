import {team as T,scale,ci,t,mid,end,title,note,line,path,verror,grid,error,dot,save,ink,gray,blue,orange,green} from './plot.mjs';
title(3,20,'A   Time to the nearest other original post',18);end(956,20,'88,868 posts by 2,303 people at 586 companies',14);
note(3,45,'Multiplier on one plus reactions  ·  95% intervals',14);
const Y=scale(.65,1.09,267,65),X=i=>119+164*i;
for(const v of [.7,.8,.9,1]){end(43,Y(v)+4,v+'×');line(51,Y(v),951,Y(v),v===1?'#9da5a8':'#dce1e2',1,v===1?'4 3':'')}
const gaps=['Under 6 hours','6–24 hours','1–2 days','2–4 days','4–7 days'];
for(const [key,c,n] of [['own',blue,5],['mate',orange,4]]){
 const rows=gaps.slice(0,n).map((_,i)=>T[`gap_${key}_${i}`]);
 path(rows.map((r,i)=>[X(i),Y(r.value)]),c);rows.forEach((r,i)=>{verror(X(i),Y,r,c,key==='mate');mid(X(i),key==='own'?Y(r.lo)+18:Y(r.hi)-8,ci(r),13,c,700)});
}
t(810,Y(T.gap_own_4.value)+4,'Same person',15,'start',blue,700);t(704,Y(T.gap_mate_3.value)-13,'Teammate',15,'start',orange,700);
gaps.forEach((s,i)=>mid(X(i),279,s,14,ink));
note(3,307,'Same person: gaps start at ten minutes. I compare with no other original within seven days, before or after.',14);
note(3,328,'Teammate: I include every gap under six hours and compare with no other tracked teammate posting within four days.',14);
line(3,348,955,348);title(3,377,'B   Another post within 24 hours, before or after',17);
note(3,399,'With vs. without a nearby post, as I narrow the comparison  ·  88,868 posts',14);
for(const [i,key,c,name] of [[0,'own24',blue,'Same person'],[1,'mate24',orange,'Teammate']]){
 const left=211+i*385,S=scale(.83,1.07,left,left+205);
 t(left-13,428,name,15,'start',c,700);grid(S,[.85,.9,.95,1,1.05],457,547,v=>v+'×');
 for(const [j,suffix] of ['','_pm','_pw'].entries()){
  const y=470+j*32,r=T[key+suffix];
  if(!i)t(3,y+5,['Main model','Same person and month','Same person and week'][j]);
  error(S,y,r,c,i===1);end(left+348,y+5,ci(r),14,c,700);
 }
}
line(3,570,955,570);title(3,599,'C   More posts in a week',17);note(3,622,'I compare each person’s weeks with their own one-post weeks. I fit the two models separately.',14);
for(const [i,key,c,name,limits,ticks] of [[0,'pw_',blue,'Weekly total  ·  45,957 person-weeks',[.8,4.1],[1,2,3,4]],[1,'wk_own',green,'Per post  ·  86,143 posts',[.7,1.03],[.7,.8,.9,1]]]){
 const left=211+i*385,S=scale(...limits,left,left+205);t(left-13,653,name,15,'start',c,700);grid(S,ticks,684,775,v=>v+'×');
 for(let j=0;j<3;j++){
  const y=697+j*32,r=T[key+j];if(!i)t(3,y+5,['2 posts vs. 1','3 posts vs. 1','4–5 posts vs. 1'][j]);error(S,y,r,c);end(left+348,y+5,ci(r),14,c,700);
 }
}
note(3,803,'B and C   Multipliers on one plus reactions. The axes in C differ. All intervals in this figure are clustered by company.',14);
save(4,816,'Posting gaps, changes within weeks and weekly totals compared with reactions per post');

// Phone panels put the estimate directly beside its comparison.
title(3,20,'A   Nearest other original post',16);note(3,43,'88,868 posts by 2,303 people at 586 companies');
note(3,64,'Multiplier on one plus reactions  ·  95% intervals');
function mini(y,heading,keys,labels,color,domain,ticks,open=false){
 title(3,y,heading,14);const U=scale(...domain,106,231);grid(U,ticks,y+32,y+keys.length*30+32,v=>v+'×');
 keys.forEach((key,i)=>{const v=y+48+i*30,r=T[key];note(3,v+4,labels[i]);error(U,v,r,color,open);end(351,v+4,ci(r),13,color,700)});
}
mini(96,'Same person vs. no other post within seven days',gaps.map((_,i)=>'gap_own_'+i),['10 min–6 h',...gaps.slice(1)],blue,[.65,1.1],[.7,.85,1]);
mini(310,'Teammate vs. no other post within four days',gaps.slice(0,4).map((_,i)=>'gap_mate_'+i),gaps,orange,[.65,1.1],[.7,.85,1],true);
line(3,480,351,480);title(3,511,'B   Another post within 24 hours',16);
note(3,533,'Before or after, versus no such post  ·  88,868 posts');
for(const [i,k,c] of [[0,'own24',blue],[1,'mate24',orange]])mini(566+i*146,i?'Teammate':'Same person',['','_pm','_pw'].map(s=>k+s),['Main model','Same month','Same week'],c,[.83,1.07],[.85,.95,1.05],!!i);
line(3,849,351,849);title(3,877,'C   More posts in a week',16);note(3,900,'Compared with the same person’s one-post weeks');
for(const [i,k,c] of [[0,'pw_',blue],[1,'wk_own',green]])mini(935+i*147,i?'Per post  ·  86,143 posts':'Weekly total  ·  45,957 person-weeks',[0,1,2].map(j=>k+j),['2 posts','3 posts','4–5 posts'],c,i?[.7,1.05]:[.9,4.1],i?[.7,.85,1]:[1,2,3,4]);
note(3,1232,'The axes differ. I fit the two models separately.');note(3,1251,'Intervals are clustered by company.');
save('4-mobile',1262,'Time to nearest post, overlap and weekly reactions',354);
