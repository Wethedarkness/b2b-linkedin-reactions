import {ts,years,names,labels,scale,num,ci,fix,t,mid,end,title,note,rect,line,path,verror,grid,error,dot,save,ink,gray,blue,orange,green} from './plot.mjs';
const ids=[0,1,2,4,13,14,15,16,17,18],center=i=>211+135*i;
title(3,20,'A   What people posted',18);end(955,20,'125,052 posts by 1,223 people  ·  second sample',14);
note(3,45,'Share of posts (%) from 2021 to 2026. Each chart uses the same scale. Labels give the first and last years.',14);
const row=(y,label)=>t(3,y,label,14);
const habit=idx=>names[idx].replace('format:','fmt:').replace('length:','len:');
const label=idx=>labels[idx]+(idx>=13&&idx<16?' chars.':'');
function habitLine(idx,left,top){
 const X=i=>left+37+24*i,Y=scale(0,60,top+111,top+27);
 const a=years.map(yr=>ts['A2.'+habit(idx)+'.'+yr].value);
 for(const v of [0,30,60]){line(left+23,Y(v),left+169,Y(v),'#dfe4e5');end(left+19,Y(v)+4,v)}
 path(a.map((v,i)=>[X(i),Y(v)]),green,2.2);
 a.forEach((v,i)=>{dot(X(i),Y(v),green,2.4);if(i===0||i===5)mid(X(i)+(i?-6:6),Y(Math.max(v,a[i?4:1]))-11,fix(v,1)+'%',13,green,700);mid(X(i),top+128,'’'+String(years[i]).slice(-2))});
}
ids.forEach((idx,j)=>{const x=(j%5)*192,y=71+Math.floor(j/5)*151;mid(x+96,y,label(idx),14,ink,700);habitLine(idx,x,y)});
row(383,'Year');years.forEach((v,i)=>mid(center(i),383,v,14,ink,700));
for(const [j,key,s] of [[0,'A2.medlen','Median characters'],[1,'A.posts','All posts']]){
 const y=408+j*23;row(y,s);years.forEach((yr,i)=>mid(center(i),y,num(ts[`${key}.${yr}`].value),14,ink));
}
line(3,450,957,450);title(3,478,'B   Reactions by year',18);end(957,478,'One model per year  ·  at least 10 posts per person that year',14);
note(3,503,'Multiplier on one plus reactions, log scale. Each panel runs from 2021 to 2026. Whiskers give 95% intervals.',14);
const bw=192;
ids.forEach((idx,j)=>{
 const left=bw*(j%5),top=534+Math.floor(j/5)*199;
 const X=i=>left+36+27*i,Y=scale(.44,2.7,top+150,top+16,true);
 mid(left+99,top,labels[idx]+(idx>=13&&idx<16?' chars.':''),14,ink,700);
 for(const v of [.5,1,2]){line(left+24,Y(v),left+181,Y(v),v===1?'#8a969b':'#dde2e4',1,v===1?'4 2':'');end(left+21,Y(v)+4,v)}
 const a=years.map(yr=>ts[`B1.reactions.${names[idx]}.${yr}`]);
 path(a.map((r,i)=>[X(i),Y(r.value)]),blue,1.6);
 a.forEach((r,i)=>{verror(X(i),Y,r,blue);mid(X(i),top+167,'’'+String(years[i]).slice(-2))});
});
for(const [j,s] of ['Year','Model posts','People'].entries()){
 const y=929+j*22;row(y,s);years.forEach((yr,i)=>mid(center(i),y,j?num(ts[`A.${j===1?'posts':'people'}10.${yr}`].value):yr,14,ink));
}
line(3,991,957,991);title(3,1021,'C   How much did each multiplier change?',17);end(955,1021,'80,057 posts by 1,037 people  ·  340 in both periods',14);
const S=scale(.57,1.45,536,775,true);
['2021–22','2025–26','Later / earlier'].forEach((s,i)=>mid([247,405,880][i],1052,s,14,ink,700));
grid(S,[.6,.8,1,1.2,1.4],1061,1323,v=>v+'×');
ids.forEach((idx,j)=>{
 const y=1078+j*26,k=`B2.reactions.${names[idx]}.`;row(y,labels[idx]+(idx>=13&&idx<16?' chars.':''));
 for(const [i,s] of ['early','late','ratio'].entries()){
  const r=ts[k+s];mid([247,405,880][i],y,ci(r),14,i===2?blue:ink,i===2?700:478);if(i===2)error(S,y-5,r,blue);
 }
});
note(3,1344,'B and C   Baselines: text only (including PDFs), under 300 characters, or without the trait. I have no topic labels or tags here.',14);
note(3,1366,'C   The axis is logarithmic. Brackets give 95% intervals before correction. No single change passes the correction for ten tests.',14);
save(5,1378,'Posting habits, yearly reaction multipliers and changes from 2021–22 to 2025–26');

// On phones put the habit and its annual estimate next to each other.
title(3,20,'A and B   Shares and reactions by year',16);
note(3,43,'Second source  ·  125,052 posts by 1,223 people');
note(3,64,'Left: share of posts. Right: multiplier on one plus');
note(3,83,'reactions, log scale, with 95% intervals.');
note(3,102,'I fit each year to people with at least ten posts that year.');
for(const [j,idx] of ids.entries()){
 const y=134+j*168;
 title(3,y,label(idx),14);mid(90,y+21,'Share (%)',13,green,700);mid(268,y+21,'Multiplier',13,blue,700);
 habitLine(idx,0,y+15);const X=i=>212+25*i,Y=scale(.44,2.7,y+126,y+33,true);
 for(const v of [.5,1,2]){line(199,Y(v),350,Y(v),v===1?'#8a969b':'#dde2e4');end(196,Y(v)+4,v)}
 const a=years.map(yr=>ts[`B1.reactions.${names[idx]}.${yr}`]);path(a.map((r,i)=>[X(i),Y(r.value)]),blue,1.6);
 a.forEach((r,i)=>{verror(X(i),Y,r,blue);mid(X(i),y+143,'’'+String(years[i]).slice(-2))});line(3,y+154,351,y+154);
}
const a=1822;
for(const [j,key] of ['Year','Posts','Median chars.','Model posts','People'].entries())mid([21,83,157,246,320][j],a,key,13,ink,700);
years.forEach((yr,i)=>[yr,'A.posts','A2.medlen','A.posts10','A.people10'].forEach((v,j)=>mid([21,83,157,246,320][j],a+23+i*22,j?num(ts[`${v}.${yr}`].value):v)));
const c=a+174;title(3,c,'C   Change between periods',16);note(3,c+23,'80,057 posts by 1,037 people  ·  340 in both periods');
note(3,c+44,'The ratio compares 2025–26 with 2021–22.');
for(const [i,k] of ['2021–22','2025–26','Ratio'].entries())mid(57+i*119,c+70,k,13,ink,700);
ids.forEach((idx,j)=>{
 const y=c+95+j*51;title(3,y,label(idx),14);
 for(const [i,key] of ['early','late','ratio'].entries())mid(57+i*119,y+20,ci(ts[`B2.reactions.${names[idx]}.${key}`]),13,i===2?blue:ink,i===2?700:400);
});
note(3,c+607,'Baselines: text including PDFs, under 300 characters,');note(3,c+626,'or without that trait. I have no topics or tags.');note(3,c+645,'No single change passes correction for ten tests.');
save('5-mobile',c+656,'Posting habits paired with the annual reaction multipliers',354);
