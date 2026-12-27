/* 龍王招式的光影（小英雄迷宮 muzha-test/dragon8.js 的 dragonFX，只負責畫）。座標以龍的腳底為 0,0、朝左；p 是進度 0～1，t 是秒 */
export function dragonFX(g,{x=0,y=0,scale=1,face=1,p,t,action:a,color:c,tx=-220,ty=-30,low=false,layer=1,count=7,fan=false}){
g.save();g.translate(x,y);g.scale(scale*face,scale)
const T=2*Math.PI,C=Math.cos,S=Math.sin,m=Math.min,u=S(Math.PI*p),q=low?2:1
function fill(style){g.fillStyle=style;g.fill()}
function orb(x,y,r,b=c,h=r,k=1){if(r<=0||h<=0)return;g.save();g.globalAlpha*=k;g.translate(x,y);g.scale(r,h);let z=g.createRadialGradient(0,0,0,0,0,1);z.addColorStop(0,'white');z.addColorStop(.19,b);z.addColorStop(1,b+'00');g.fillStyle=z;g.fillRect(-1,-1,2,2);g.restore()}
function arc(x,y,r,h,s,d,w,b=c){g.beginPath();for(let j=0;j<=32;j++){let v=j/32,l=s+d*v;g.lineTo(x+C(l)*r,y+S(l)*h)}for(let j=32;j>=0;j--){let v=j/32,l=s+d*v,o=w*S(v*Math.PI);g.lineTo(x+C(l)*(r-o),y+S(l)*(h-o))}fill(b)}
function gl(b,core){const Q=window.__dk8gl||(window.__dk8gl=new Map()),key=b+(core?'c':'');let s=Q.get(key);if(s)return s;s=document.createElement('canvas');s.width=s.height=96;const q=s.getContext('2d'),z=q.createRadialGradient(48,48,0,48,48,48);if(core){z.addColorStop(0,'#ffffffe6');z.addColorStop(.22,b+'d0');z.addColorStop(.6,b+'38');z.addColorStop(1,b+'00')}else{z.addColorStop(0,b+'b8');z.addColorStop(.45,b+'60');z.addColorStop(.8,b+'18');z.addColorStop(1,b+'00')}q.fillStyle=z;q.fillRect(0,0,96,96);if(Q.size>40)Q.clear();Q.set(key,s);return s}
function blob(x,y,r,h,b,k,core){if(r<=0||h<=0||k<=0)return;const A=g.globalAlpha;g.globalAlpha=A*m(1,k);g.drawImage(gl(b,core),x-r,y-h,2*r,2*h);g.globalAlpha=A}
function ray(x,y,X,Y,w,b=c){let l=Math.atan2(Y-y,X-x);g.beginPath();g.moveTo(x,y);g.quadraticCurveTo((x+X)/2+w*S(l),(y+Y)/2-w*C(l),X,Y);g.quadraticCurveTo((x+X)/2-w*S(l),(y+Y)/2+w*C(l),x,y);fill(b)}
g.globalAlpha*=m(1,p*14,(1-p)*9)
g.globalCompositeOperation='lighter'
if(!layer){
if(['flight','stomp','dash','death'].includes(a)){
for(let i=0;i<(a==='stomp'?4:1);i++){let v=(p-i*.16)*1.8;if(v<=0||v>=1)continue;g.save();g.globalAlpha*=1-v;let r=340*v;orb(0,0,r,c,r*.32,.28);for(let j=0;j<7;j++)arc(0,0,r,r*.32,j*.9+t,.99,8,c);g.restore()}}
if(a==='shield'||a==='cast')orb(0,-24,150,c,47,.6)
g.restore();return}
/* fan：照 tx,ty 的方向畫（以腳底為中心的扇形或直線），距離就是範圍的長度 */
const way=Math.atan2(ty,tx),far=Math.hypot(tx,ty)
if(a==='breath'&&fan){
const side=i=>{const h=S(i*12.9898+1)*43758.5453;return(h-Math.floor(h))*2-1},N=low?26:52,X0=-60,Y0=-103,cx=C(way),cy=S(way),at=(v,side)=>{const n=1-v,k=2*v*n*far*.45+v*v*far,w=side*v*v*far*.42;return[n*n*X0+k*cx-w*cy,n*n*Y0+k*cy+w*cx]}
g.globalCompositeOperation='source-over'
for(let i=0;i<N;i++){let v=(t*1.7+i*.618)%1,[X,Y]=at(v,side(i)+S(i*3+t*9)*.15),r=(13+30*v)*(i%3?1:.72);blob(X,Y,r*1.5,r,c,.42*(1-v*.72))}
g.globalCompositeOperation='lighter'
for(let i=0;i<(low?8:16);i++){let v=(t*2.1+i*.618)%1,[X,Y]=at(v,side(i+90)*.35),r=(9+9*v);blob(X,Y,r*1.7,r*.8,c,.5*(1-v),true)}
for(let i=0;i<(low?6:14);i++){let v=(t*1.4+i*.382)%1,[X,Y]=at(v,side(i+200)),z=2.5+4*S(v*Math.PI);blob(X,Y,z*2,z*2,c,S(v*Math.PI),true)}}
else if(a==='claw'&&fan){
const G=1.15,flat=v=>{const d=Math.atan2(S(v)*G,C(v))-v;return v+d-Math.round(d/T)*T},A=flat(way-1),B=flat(way+1),e=A+(B-A)*m(1,.15+p*1.5),b=Math.max(A,e-1.5)
for(let j=0;j<3;j++){let r=far*(.98-j*.13);arc(0,-10,r,r/G,b,e-b,11);arc(0,-10,r-2,r/G-2,b,e-b,3,'white');orb(C(e)*r,-10+S(e)*r/G,17)}}
else if(a==='breath'){

g.globalCompositeOperation='source-over';const N=low?26:52;
for(let i=0;i<N;i++){let v=(t*1.7+i*.618)%1,X=-60+(tx+60)*v,Y=-103+(ty+103)*v+S(i*73+t*8)*v*34,r=(13+30*v)*(i%3?1:.72);blob(X,Y,r*1.5,r,c,.42*(1-v*.72))}
g.globalCompositeOperation='lighter';
for(let i=0;i<(low?8:16);i++){let v=(t*2.1+i*.618)%1,X=-60+(tx+60)*v,Y=-103+(ty+103)*v+S(i*41+t*9)*v*10,r=(9+9*v);blob(X,Y,r*1.7,r*.8,c,.5*(1-v),true)}
for(let i=0;i<(low?6:14);i++){let v=(t*1.4+i*.382)%1,X=-60+(tx+60)*v+C(i*7)*26*v,Y=-103+(ty+103)*v+S(i*57+t*6)*v*46,z=2.5+4*S(v*Math.PI);blob(X,Y,z*2,z*2,c,S(v*Math.PI),true)}}
if((a==='claw'&&!fan)||a==='tail'){for(let j=0;j<3;j++){let r=(a==='claw'?113:194)+j*11,l=1+p*3+j*.06;arc(-22,-63,r,r*(a==='claw'?.68:.28),l-1.7,1.85,10);arc(-22,-63,r-2,r*(a==='claw'?.68:.28)-2,l-1.6,1.7,3,'white');orb(-22+C(l)*r,-63+S(l)*r*(a==='claw'?.68:.28),17)}}
if(a==='roar')for(let i=0;i<4;i++){let r=35+((p+i*.25)%1)*210;g.save();g.globalAlpha*=1-r/245;arc(-43,-132,r,r*.72,1.95,2.35,7);g.restore()}
if(a==='dash'&&fan){g.translate(0,-55);g.rotate(way-Math.PI);g.translate(0,55)}
if(a==='dash'){for(let n=0;n<48;n++){let v=(n*.618+t*2)%1;orb(37+v*168,-20-100*(n%7)/7-v*26,14*(1-v),'#ff5919',8*(1-v))}}if(a==='dash')for(let i=0;i<29;i+=q){let Y=-15-i*5;ray(5,Y,80+165*((t*3+i*.73)%1),Y+S(i)*10,3+i%5)}
if(a==='homing')for(let j=0;j<count;j++){let v=p*2-j/count;if(v<0||v>1)continue;let pt=f=>[-50+(tx+50)*f,-110+(ty+110)*f+S(f*Math.PI)*(j%2?1:-1)*(46+7*j)];for(let i=0;i<11;i+=q){let h=m(1,Math.max(0,v-i*.018));orb(...pt(h),18-i*1.55,c,16-i*1.4,1-i*.089)}}
if(a==='cast'){g.globalAlpha*=.56;let r=78*u;orb(0,-164,r);for(let i=0;i<16;i++)ray(0,-164,C(i*T/16+t)*r*2,-164+S(i*T/16+t)*r*2,8);if(p>.55){let v=(p-.55)/.45;for(let j=-4;j<=4;j++){let X=j*78;blob(X,-150,46*v,260,c,.5);blob(X,-150,13*v,250,'#fff3c0',.55,true);blob(X,88,34*v,11,c,.7,true)}blob(0,-80,480,320,c,.1)}}
if(a==='shield'){g.globalAlpha*=.69;orb(0,-89,132,c,119,.23);for(let i=0;i<17;i++){let l=i*T/17+t;arc(0,-89,122,111,l,.26,4);g.save();g.translate(115*C(l),-89+105*S(l));g.rotate(l+S(t*3)*.3);ray(0,-19,0,16,9);ray(0,-15,0,8,3,'white');g.restore()}}
if(a==='flight'){
for(let j=0;j<8;j++){let l=t*6+j*2.4,h=(j/8+t*.8)%1;arc(0,-h*133,60+h*85,18+h*17,l,2.7,5*(1-h),'#96ecff')}
for(let j=-1;j<=1;j+=2){let X=j*120,Y=-285;for(let k=1;k<=9;k++){let A=j*(118+24*S(k*38+Math.floor(t*27))),B=Y+31;ray(X,Y,A,B,6-k*.45,'#cceaff');orb(A,B,13,c,18,.7);if(k%3===1)ray(A,B,A+j*43,B+27,3);X=A;Y=B}}}
if(a==='grab'){for(let i=0;i<3;i++){let l=-.6+i*.52;arc(-82,-70,52+i*5,44,l,1.54,7,'#e5b0ff')}}

if(a==='portal'){g.save();g.translate(tx,ty-22);g.rotate(-.34);g.globalCompositeOperation='source-over';orb(0,0,110,c,128);g.beginPath();g.ellipse(0,0,50,68,0,0,T);fill('#120829');g.globalCompositeOperation='lighter';for(let i=0;i<24;i++){let v=(i/24+t*.7)%1,r=49+96*(1-v)**2,l=i*2.4-t*4;arc(0,0,r,r*1.32,l,1.6,v*7,i%2?c:'#72adff');orb(C(l)*r,S(l)*r*1.32,7*v)}g.restore()}
if(a==='grab'){let X=-90+(tx+90)*Math.max(0,p*4-3),Y=-84-70*S(Math.max(0,p*4-3)*Math.PI);for(let i=0;i<5;i++)arc(X,Y,33+i*2,21,i*1.26+t*5,1.2,6);orb(X,Y,42,c,38,.4)}
if(['flight','stomp','death'].includes(a))for(let i=0;i<30;i+=q){let X=(i%2?1:-1)*(24+i*8*p),Y=-u*(32+i%7*14)+S(i*71)*42;g.save();g.translate(X,Y);g.rotate(i+t*4);let r=3+i%9;g.globalCompositeOperation='source-over';g.beginPath();g.moveTo(-r,0);g.lineTo(0,-r);g.lineTo(r,-r*.3);g.lineTo(r*.45,r);fill('#624035');g.beginPath();g.moveTo(-r,0);g.lineTo(0,-r);g.lineTo(r,-r*.3);fill(c);g.restore();if(i%2===0)blob(X,Y,17,14,c,.3)}
if(a==='hit')orb(-35,-86,72)
if(!['idle','move'].includes(a))for(let i=0;i<36;i+=q){let v=(i*.618+t)%1,l=i*2.4;orb(C(l)*(50+v*94),-60+S(l)*65-v*72,2+i%5,c,3+i%6,S(v*Math.PI))}
g.restore()
}
