import {occasion as O,scale,grid,error,csv,ci,num,fix,t,mid,end,title,note,rect,line,path,verror,save,ink,gray,blue,green,orange} from './plot.mjs';
const formats=['Text only','1–2 images','3+ images','Video','PDF','Link card'];
const topics=['occ','event','personal_story','hiring','company_update','celebratory','industry_insight','product_update','customer_highlight','meme'];
const labels=['Any occasion','Event','Personal story','Hiring','Company update','Celebratory','Industry insight','Product update','Customer highlight','Meme'];
title(3,20,'A   Which posts mark an occasion?',18);end(957,20,'Share within each format (%)  ·  95% intervals for any occasion',14);
note(3,50,'Topic label');note(3,69,'Posts in column');
const X=i=>211+135*i;
formats.forEach((label,i)=>{mid(X(i),50,label,15,ink,700);mid(X(i),69,num(O[`rq3.a${i}.posts`].value),14)});
line(3,78,957,78);
topics.forEach((key,j)=>{
 const y=98+j*29+(j>0?6:0)+(j>5?7:0),c=j===0?green:blue;
 t(4,y,labels[j],14,'start',j===0?green:ink,j===0?700:400);
 formats.forEach((_,i)=>{const r=O[`rq3.a${i}.${key}`];rect(X(i)-66.5,y-18,133,26,c,Math.min(.55,r.value/104));mid(X(i),y,j===0?ci(r,1):fix(r.value,1),j===0?13:15,ink,j===0?700:400)});
 if(j===0||j===5)line(3,y+11,957,y+11);
});
note(3,402,'I counted the five labels from event through celebratory as occasions. A language model assigned the labels. One post had no label.',14);
line(3,427,957,427);title(3,456,'B   Images compared with text only',18);end(957,456,'90,944 posts by 2,303 people',14);
note(3,481,'Multiplier on one plus reactions  ·  each step adds to the last',14);
const Y=scale(1,2.1,700,506),xs=i=>120+147*i;
for(const v of [1,1.25,1.5,1.75,2]){end(51,Y(v)+4,v+'×');line(61,Y(v),944,Y(v))}
const steps=['Format','Topic','Length','Text and tags','Person × topic','Person × month'];
for(const [id,c] of [[2,blue],[1,orange]]){
 const a=steps.map((_,i)=>O[`rq3.b${i+1}_${id}`]);path(a.map((r,i)=>[xs(i),Y(r.value)]),c);
 a.forEach((r,i)=>{verror(xs(i),Y,r,c,id===1);mid(xs(i),id===2?Y(r.hi)-9:Y(r.lo)+18,ci(r),13,c,700)});
}
steps.forEach((s,i)=>mid(xs(i),723,s,14,ink,700));
t(3,758,'3+ images',14,'start',blue,700);t(103,758,'1–2 images',14,'start',orange,700);note(228,758,'I start with a baseline for each person and month. The final two steps let each person’s usual');
note(228,777,'level vary by topic, then also by month. These are separate adjustments in the last model.');
save(3,787,'Topic mix for six formats and six successive comparisons of image and text posts');
const rows=[['format','topic','posts_in_format','percent','lower95_percent','upper95_percent']];
for(const [j,key] of topics.entries())for(const [i,name] of formats.entries()){
 const r=O[`rq3.a${i}.${key}`];rows.push([name,labels[j],O[`rq3.a${i}.posts`].value,r.value,r.lo,r.hi]);
}
csv(3,rows);
title(3,20,'A   Which posts mark an occasion?',16);
note(3,42,'Share within format (%)  ·  90,944 posts');
const mX=i=>131+i*40;
for(const [i,label] of ['Text','1–2','3+','Video','PDF','Card'].entries())mid(mX(i),70,label,13,ink,700);
for(const [j,key] of topics.entries()){
 const v=94+j*26+(j>=6?7:0);
 if(j===8){t(2,v-7,'Customer',13);t(2,v+6,'highlight',13)}
 else t(2,v,labels[j],13,'start',j===0?green:ink,j===0?700:400);
 for(let i=0;i<6;i++){const r=O[`rq3.a${i}.${key}`];rect(mX(i)-19.5,v-17,39,24,j===0?green:blue,Math.min(.55,r.value/104));mid(mX(i),v,fix(r.value,1),13,ink,j===0?700:400)}
}
note(3,365,'1–2 and 3+ count images. Card means link card.');
note(3,384,'The five rows below “Any occasion” make up that group.');
title(3,417,'Any occasion, by format',15);end(350,417,'Share [95% interval]',13);
for(let i=0;i<6;i++){const y=442+24*i;note(3,y,formats[i]);end(189,y,num(O[`rq3.a${i}.posts`].value)+' posts');end(351,y,ci(O[`rq3.a${i}.occ`],1),13,green,700)}
line(3,581,351,581);title(3,610,'B   Images compared with text only',16);
note(3,633,'Multiplier on one plus reactions  ·  2,303 people');
mid(88,660,'1–2 images',14,orange,700);mid(255,660,'3+ images',14,blue,700);
const S=scale(1,2.1,32,329);grid(S,[1,1.25,1.5,1.75,2],699,1021,v=>v+'×');
steps.forEach((s,i)=>{
 const z=699+i*55;
 rect(0,z,354,19,'white');title(3,z+14,s,14);
 for(const [j,c] of [[2,blue],[1,orange]]){
  const r=O[`rq3.b${i+1}_${j}`];error(S,z+27,r,c,j===1);
  rect(j===2?185:18,z+35,141,17,'white');mid(j===2?255:88,z+48,ci(r),13,c,700);
 }
});
note(3,1051,'Each step adds to the last. The final model lets each');
note(3,1070,'person’s usual level differ by topic and by month.');
save('3-mobile',1082,'Topic shares and the image gap at each step',354);
