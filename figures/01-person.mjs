import {read,scale,predict as P,num,ci,t,mid,end,title,note,rect,line,path,error,save,ink,gray,pale,blue,orange,green} from './plot.mjs';
const {edges,columns}=JSON.parse(read('figures/density.json'));
for(const small of [false,true]){
 const W=small?354:960,L=small?47:57,R=W-12,H=small?344:389,U=small?93:68;
 const X=scale(0,100,L,R),Y=scale(Math.log10(1+edges[0]),Math.log10(1+edges.at(-1)),U+H,U),yr=r=>Y(Math.log10(1+r));
 title(3,20,'A   Reactions by author rank',small?16:18);
 if(!small)end(W-3,20,'90,944 posts by 2,303 people at 587 B2B companies   ·   2025–26',14);
 note(3,43,small?'90,944 posts by 2,303 people  ·  2025–26':'Reactions per post  ·  log scale of 1 + reactions',14);
 const shades=['#e4eff3','#c8e0e7','#99c7d6','#5ea6bd','#277993','#084764'],levels=[1,3,10,30,100,300];
 const keyY=small?66:42;note(small?3:539,keyY,'Posts per bin');
 levels.forEach((n,j)=>{const a=(small?85:642)+j*(small?43:52)+(small?[0,-3,-6,-5,-3,1][j]:0);rect(a,keyY-10,small?10:12,11,shades[j]);t(a+(small?12:15),keyY,n+'+',13)});
 if(small)note(3,86,'Reactions per post  ·  log scale of 1 + reactions');
 for(const v of [0,1,2,4,10,30,100,300,1000,3000,10000]){line(L,yr(v),R,yr(v),'#e8ebec');end(L-6,yr(v)+4,num(v))}
 columns.forEach(({bins},i)=>bins.forEach((count,j)=>{if(count)rect(X(i*1.25),yr(edges[j+1]),(R-L)/80+.28,yr(edges[j])-yr(edges[j+1])+.3,shades[levels.findLastIndex(v=>count>=v)])}));
 const m=columns.map((c,i)=>[X((i+.5)*1.25),yr(c.median)]);path(m,'white',4.5);path(m,orange,2.4);
 const cutoff=P.tail10_cut.value;line(L,yr(cutoff),R,yr(cutoff),ink,1.35,'5 4');
 t(L+5,yr(cutoff)-7,`Top 10% cutoff: ${cutoff}`,14,'start',ink,700);
 const a=small?44:53,b=small?59:63;
 line(X(a),yr(1.6),X(b),m[Math.floor(b*.8)][1]+3,orange,1.2);
 rect(X(a)-54,yr(1.6)+1,106,18,'white',.93);
 t(X(a)-2,yr(1.6)+15,'Author median',14,'middle',orange,700);
 for(let p=0;p<=100;p+=small?20:10){line(X(p),U+H,X(p),U+H+4,gray);mid(X(p),U+H+19,p)}
 mid((L+R)/2,U+H+40,small?'Author percentile by median reactions':'People ranked by their median reactions per post (percentile)',14,ink);
 const B=U+H+80;
 function rows(x,y,w,name,sub,labels,keys){
  title(x,y,name,small?15:16);note(x,y+21,sub);
  const S=scale(0,.8,x+10,x+w-13);
  for(const v of [0,.2,.4,.6,.8]){line(S(v),y+51,S(v),y+187,pale);mid(S(v),y+204,Math.round(100*v)+'%',13)}
  keys.forEach((k,i)=>{const r=P[k],v=y+47+48*i;const c=[blue,green,gray][i];
   rect(x,v-13,w,17,'white');t(x,v,labels[i],small?13:14);end(x+w,v,ci(r,1,100,'%'),small?13:14,c,700);line(S(0),v+17,S(.8),v+17,'#e1e5e6');error(S,v+17,r,c)});
 }
 rows(4,B,small?337:442,'B   Who wrote the top 10% of posts?',`${num(P.tail10_n.value)} posts  ·  ranked in the full sample`,['Top 10% of authors by median','At or above own 90th percentile','Below own median'],['tail10_elite','tail10_hit','tail10_below']);
 rows(small?4:502,B+(small?245:0),small?337:442,'C   Share of month-only squared error',`${num(P.main_random_n.value)} posts held out at random  ·  log outcome`,['Removed by author history','Further removed by post traits','Left over'],['main_random_who','main_random_what','main_random_left']);
 const bottom=B+(small?245:0)+234;
 mid(W/2,bottom,'Dots show estimates. Brackets give 95% intervals.',13);
 save(small?'1-mobile':1,bottom+8,'Author rank, top posts and held-out prediction error',W);
}
