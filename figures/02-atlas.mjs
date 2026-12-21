import {main,outcomes,ts,years,names,labels,scale,size,num,ci,fix,t,mid,end,title,note,rect,line,error,grid,dot,save,ink,gray,blue,green,violet,orange,mark,csv} from './plot.mjs';
const groups=[
 ['Format, compared with text only',[1,0,2,3,4]],
 ['Topic label, compared with industry insight',[6,5,7,9,12,8,10,11]],
 ['Length, compared with fewer than 300 characters',[15,14,13]],
 ['Text and tags, compared with posts without each trait',[20,19,17,16,18]],
 ['Day, compared with Tuesday',[21,22,23,24,25,26]],
 ['Time, compared with 9 am to noon Eastern',[27,28,29,30,31]]
];
const response=(j,code)=>outcomes.find(o=>o.t===names[j]&&o.on===code);
const channels=[['c',green,'square','Comments',-5.5],['s',violet,'diamond','Reposts',5.5]];
const ticks=[.7,1,1.5,2];
const rows=[['trait','comparison','posts_with_trait','sample_posts','reaction_multiplier','reaction_low95','reaction_high95','comment_multiplier','comment_low95','comment_high95','repost_multiplier','repost_low95','repost_high95']];
const triple=r=>r?[r.value,r.lo,r.hi]:['','',''];
for(const [comparison,ids] of groups)for(const j of ids){
 const r=main['main.'+names[j]];
 rows.push([names[j],comparison,r.traitPosts,r.n_posts,...triple(r),...triple(response(j,'c')),...triple(response(j,'s'))]);
}
csv(2,rows);
function shade(j,i,x,y,w,height){
 const record=ts[`B1.reactions.${names[j]}.${years[i]}`];if(!record)return;
 const v=record.value,c=v>1?blue:orange;
 rect(x-w/2,y,w,height,c,Math.min(.34,Math.abs(Math.log(v))*.5));mid(x,y+height/2+4.5,fix(v),13,ink);
}
function vertical(S,y0,y1){for(const v of ticks)line(S(v),y0,S(v),y1,v===1?'#7a888e':'#e6eaec',1,v===1?'3 2':'')}
const X=scale(.58,2.32,196,478,true),Y=scale(.58,2.32,610,892,true);
const xc=i=>915+i*37;
title(3,20,'A   Reactions',18);title(605,20,'B   Other responses',18);title(904,20,'C   Reactions by year',17);
note(3,42,'90,944 posts by 2,303 people in 2025–26  ·  multiplier on one plus each count',14);
note(605,42,'Same posts, without day and hour',14);note(904,42,'Second sample, no topics or tags');
t(3,76,'Post trait',14,'start',ink,700);end(178,76,'Posts',14,ink,700);mid(540,76,'Estimate [95% CI]',13,ink,700);
for(const [i,[,c,shape,s]] of channels.entries()){
 const x=640+i*129;mark(x,58,c,shape);t(x+10,63,s,14,'start',c,700);
}
for(const v of ticks){mid(X(v),85,v+'×');mid(Y(v),85,v+'×')}
years.forEach((yr,i)=>mid(xc(i),85,yr,13,ink));
let y=94,timing;
for(const [h,ids] of groups){
 if(ids[0]===21)timing=y;
 const width=timing?595:1116;
 rect(2,y,width,26,'#eff3f4');t(5,y+18,h,14,'start',ink,700);y+=26;
 const rowH=30;
 for(const [i,j] of ids.entries())if(i%2)rect(2,y+i*rowH,width,rowH,'#f8fafb');
 vertical(X,y,y+ids.length*rowH);if(!timing)vertical(Y,y,y+ids.length*rowH);
 for(const j of ids){
  const k=names[j],r=main['main.'+k];
  t(4,y+20,labels[j],14);end(178,y+20,num(r.traitPosts),13);
  error(X,y+15,r,blue,!r.pass);mid(540,y+20,ci(r),13,blue,r.pass?700:400);
  if(!timing)for(const [code,c,shape,,off] of channels)error(Y,y+15+off,response(j,code),c,false,shape);
  years.forEach((yr,i)=>shade(j,i,xc(i),y+1,35.8,28));
  y+=rowH;
 }
}
const a=timing+21;
title(615,a,'D   Account size',18);note(615,a+25,'I have current follower counts for 637 of 2,303 people.',14);
t(615,a+57,'Median reactions per post per 1,000 followers',15,'start',ink,700);
const S=scale(0,15,750,963);grid(S,[0,5,10,15],a+89,a+178);
['Lower third','Middle third','Upper third'].forEach((name,i)=>{
 const r=size['rq5.rate'+i],z=a+102+i*31;t(615,z+4,`${name} (${r.n_people})`,14);error(S,z,r,green);end(1115,z+4,ci(r,1),14,green,700);
});
line(615,a+190,1115,a+190);
t(615,a+214,'Twice as many followers',15,'start',ink,700);end(1115,a+214,ci(size['rq5.twice']),14,blue,700);
note(615,a+235,'Median reactions across 631 people with a positive median.',14);
t(615,a+266,'Tagging a person vs. no person tagged',15,'start',ink,700);
const tag=scale(.9,1.3,750,963);grid(tag,[.9,1,1.1,1.2,1.3],a+298,a+351,v=>v+'×');
for(const [i,k] of ['low','high'].entries()){
 const r=size[`rq5.fc.full.11.${k}`],z=a+310+29*i;note(615,z+4,i?'Upper third':'Lower third',14);error(tag,z,r,blue);end(1115,z+4,ci(r),14,blue,700);
}
line(3,y+8,1116,y+8);
note(3,y+31,'A and B   Both axes use the same log scale. Whiskers show 95% intervals. Open circles miss the Holm cutoff across 32 tests. All times are Eastern.',14);
note(3,y+53,'C   Blue is above 1, ochre below. Blank cells mean the model omitted that trait. Figure 5 gives yearly intervals and samples.',14);
note(3,y+75,'D   Follower groups count people. Only tagging a person differed across both follower groups and groups based on earlier reactions.',14);
save(2,y+85,'Multipliers for all 32 post traits, comments, reposts, annual estimates and account size',1120);

// Narrow edition: repeat row labels beside each outcome, no sideways scrolling.
const M=scale(.58,2.32,149,345,true),tx=i=>137+39*i;
const short=['Format vs. text only','Topic label vs. industry insight','Length vs. under 300 characters','Text and tags vs. posts without each trait','Day vs. Tuesday','Time vs. 9 am to noon Eastern'];
y=21;
for(const b of [false,true]){
 title(3,y,b?'B   Comments and reposts':'A   Reactions',17);
 note(3,y+21,b?'Same 90,944 posts without day and hour':'90,944 posts by 2,303 people  ·  2025–26');
 note(3,y+41,'Multiplier on one plus each count  ·  log scale');
 if(b){for(const [i,[,c,shape,s]] of channels.entries()){mark(11+i*155,y+61,c,shape);t(21+i*155,y+66,s,14,'start',c,700)}}
 else note(3,y+61,'Open circles miss the Holm cutoff across 32 tests.');
 y+=79;
 for(const [g,[,ids]] of groups.entries()){
  if(b&&g>=4)break;
  rect(1,y,352,24,'#eff3f4');title(4,y+17,short[g],14);y+=46;
  const ht=b?29:41;grid(M,ticks,y,y+ids.length*ht,v=>v+'×');
  for(const j of ids){
   const r=main['main.'+names[j]];
   t(3,y+(b?19:15),labels[j],13);
   if(b){for(const [code,c,shape,,off] of channels)error(M,y+14+off,response(j,code),c,false,shape)}
   else{note(3,y+31,num(r.traitPosts)+' posts');error(M,y+10,r,blue,!r.pass);rect(180,y+18,128,17,'white');mid(244,y+31,ci(r),13,blue,700)}
   y+=ht;
  }
 }
 y+=27;
}
title(3,y,'C   Reactions by year');note(3,y+21,'Second sample. No topics, tags or timing.');
years.forEach((v,i)=>mid(tx(i),y+46,v));y+=54;
for(const j of [1,0,2,4,15,14,13,17,16,18]){t(3,y+17,labels[j],13);years.forEach((_,i)=>shade(j,i,tx(i),y,37,24));y+=26}
note(3,y+16,'Blue is above 1, ochre below. See Figure 5 for intervals.');y+=53;
title(3,y,'D   Account size');note(3,y+22,'637 people with current follower counts');title(3,y+50,'Median reactions per post per 1,000 followers',14);
const ms=scale(0,15,121,239);grid(ms,[0,5,10,15],y+81,y+156);
for(let i=0;i<3;i++){const r=size['rq5.rate'+i],z=y+93+26*i;note(3,z+4,['Lower','Middle','Upper'][i]+' third ('+r.n_people+')');error(ms,z,r,green);end(351,z+4,ci(r,1),13,green,700)}
title(3,y+185,'Twice as many followers',14);end(351,y+185,ci(size['rq5.twice']),13,blue,700);note(3,y+205,'631 people with a positive median');title(3,y+236,'Tagging a person vs. no person tagged',14);
for(const [i,k] of ['low','high'].entries()){const r=size[`rq5.fc.full.11.${k}`];note(3,y+259+i*22,i?'Upper follower third':'Lower follower third');end(351,y+259+i*22,ci(r),13,blue,700)}
note(3,y+309,'Whiskers and brackets give 95% intervals.');save('2-mobile',y+320,'Post traits, response comparisons and account size',354);
