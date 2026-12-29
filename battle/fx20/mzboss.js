/* Canvas2D. No timers, listeners, mutations or gameplay decisions. */
(function(){
const pi=Math.PI,tau=2*pi,{cos,sin}=Math,clamp=x=>Math.min(1,Math.max(0,x)),col={cat:'#ff8539',xing:'#ff70c1',tree:'#a7eb53',fire:'#ff8036',water:'#49cbff',lightning:'#a893ff',ice:'#a6fbff',light:'#ffd35f',dark:'#b787ff',grass:'#86e563',earth:'#e8a251',wind:'#8bffe4'}
const cache=new Map()
/* ★ 效能(外觀不變)：柔光改用預先畫好的 256px 漸層貼圖(依顏色快取、所有特效檔共用)，以最近點取樣貼上(柔光沒有細節，與即時漸層看不出差)，
   並依整體透明度把看不到(<1.5/255)的外圈裁掉不畫。 */
const GQ=window.__fx20g||(window.__fx20g={m:new Map()});
function gspr(key,stops){let s=GQ.m.get(key);if(s){if(GQ.m.size>48){GQ.m.delete(key);GQ.m.set(key,s)}return s}
 const cv=document.createElement('canvas');cv.width=cv.height=256;const q=cv.getContext('2d'),g=q.createRadialGradient(128,128,0,128,128,128),st=[];
 for(const [z,col] of stops){g.addColorStop(z,col);st.push([z,col==='transparent'?0:col.length===9?parseInt(col.slice(7),16)/255:1])}
 q.fillStyle=g;q.fillRect(0,0,256,256);s={cv,st};if(GQ.m.size>=80)GQ.m.delete(GQ.m.keys().next().value);GQ.m.set(key,s);return s}
function gdraw(c,s,x,y,rx,ry,a){if(!(a>0)||!(rx>0)||!(ry>0))return;const st=s.st,th=.0059/a;let t=1,i=st.length-1;
 if(st[0][1]<th)return;for(;i>0;i--){const a0=st[i-1][1],a1=st[i][1];if(a0>=th){if(a1<th)t=st[i-1][0]+(st[i][0]-st[i-1][0])*(a0-th)/(a0-a1);else t=st[i][0];break}}
 if(t>1)t=1;if(!(t>0))return;const sm=c.imageSmoothingEnabled,ga=c.globalAlpha,o=128-128*t,w=256*t;c.globalAlpha=a;c.imageSmoothingEnabled=false;
 c.drawImage(s.cv,o,o,w,w,x-rx*t,y-ry*t,2*rx*t,2*ry*t);c.imageSmoothingEnabled=sm;c.globalAlpha=ga}
function glow(g,x,y,r,c,a=1){
 if(!(r>0&&a>0))return
 const op=g.globalCompositeOperation;g.globalCompositeOperation='source-over';gdraw(g,gspr(c+'|m',[[0,'#fffce9'],[.14,c],[.44,c+'62'],[1,c+'00']]),x,y,r,r,g.globalAlpha*.72*clamp(a));g.globalCompositeOperation=op
}
function line(g,c,w,...v){g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(v[0],v[1]);if(v.length===4)g.lineTo(...v.slice(2));else g.bezierCurveTo(...v.slice(2));g.stroke()}

function ground(g,x,y,r){
 if(!(r>0))return;gdraw(g,gspr('#1d102a|n',[[0,'#1d102ab0'],[.54,'#29152266'],[1,'#27132800']]),x,y,r,r*.3,g.globalAlpha)
}
function gem(g,x,y,r,base,shine,shade){
 let f=g.createRadialGradient(x-r*.34,y-r*.43,r*.05,x,y,r)
 f.addColorStop(0,shine);f.addColorStop(.48,base);f.addColorStop(.94,shade);f.addColorStop(1,base)
 disk(g,x,y,r,f)
}
function face(g,c,x,y,...xy){
 g.beginPath();g.moveTo(x,y);for(let i=0;i<xy.length;i+=2)g.lineTo(xy[i],xy[i+1]);g.closePath();g.fillStyle=c;g.fill()
}
function disk(g,x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,tau);g.fill()}
/* ★ 12-22 效能(外觀不變)：火焰/狀態用的兩條漸層原本每格每根都新建(BOSS 狀態特效每格 100 個)；
   漸層是畫在自己的區域座標(0～長度)，同顏色、同長度(取到 0.5 像素)可以重複用，存起來不再重建。 */
const TPC=new WeakMap();function tpg(g,k,l,mk){let m=TPC.get(g);if(!m){m=new Map();TPC.set(g,m)}let f=m.get(k);if(!f){if(m.size>400)m.clear();f=mk();m.set(k,f)}return f}
function taper(g,x,y,a,l,w,c,tip,bend){
 l=Math.round(l*2)/2;if(!(l>0))return
 g.save();g.translate(x,y);g.rotate(a);let f=tpg(g,'a'+c+tip+l,l,()=>{const f=g.createLinearGradient(0,0,l,0)
 f.addColorStop(0,c+'00');f.addColorStop(.55,c+'bb');f.addColorStop(.88,tip);f.addColorStop(1,c+'00');return f})
 g.fillStyle=f;g.beginPath();g.moveTo(0,0);g.bezierCurveTo(l*.26,bend-w,l*.83,bend-w,l,0);g.bezierCurveTo(l*.74,bend+w*.55,l*.34,bend+w,0,0);g.fill()
 let core=tpg(g,'b'+tip+l,l,()=>{const f=g.createLinearGradient(0,0,l,0);f.addColorStop(0,tip+'00');f.addColorStop(.62,tip+'db');f.addColorStop(1,tip+'00');return f})
 g.fillStyle=core;g.beginPath();g.moveTo(0,0);g.bezierCurveTo(l*.25,bend-1.2,l*.8,bend-1.1,l,0);g.bezierCurveTo(l*.8,bend+1.1,l*.25,bend+.7,0,0);g.fill();g.restore()
}
function status(g,x,y,h,st,t,q=0){
 g.save();g.translate(x,y);g.scale(h/96,h/96)
 const on=k=>st[k]===true||st[k]?.t>0
 if(on('burn'))for(let i=0;i<[7,5,3][q];i++){
 let u=(t*1.6+i*.43)%1,X=sin(i*4.1)*23,Y=-5-u*10
 glow(g,X,Y,11,'#ff5921',.32);taper(g,X,Y,-1.56,9+u*6,8*(1-u)+3,'#ff4d12','#fff38b',7*sin(t*8+i))}
 if(on('poison'))for(let i=0;i<[6,4,2][q];i++){
 let u=(t*.68+i*.37)%1,X=(i%2?1:-1)*(26+sin(i+t*5)*5),Y=-8-u*54,r=2+4*sin(pi*u)
 gem(g,X,Y,r,'#61ae589a','#ddff98eb','#113c42bd');g.strokeStyle='#c5ff8f';g.lineWidth=1;g.stroke();disk(g,X-r*.32,Y-r*.4,r*.25,'#ffffff');glow(g,X,Y,r*2,'#82fd35',.5)}
 if(on('bleed'))for(let i=0;i<(q===2?1:3);i++){
 let u=(t*1.3+i*.37)%1,X=i*9-12,Y=-46+u*u*49;g.save();g.globalAlpha*=1-u**6;g.translate(X,Y);let drop=g.createLinearGradient(-4,0,4,0);drop.addColorStop(0,'#6e102a');drop.addColorStop(.35,'#ff5c68');drop.addColorStop(1,'#780a26');g.fillStyle=drop;g.beginPath();g.moveTo(0,-11);g.bezierCurveTo(-3,-5,-7,3,0,4);g.bezierCurveTo(7,3,3,-5,0,-11);g.fill();disk(g,-1,0,1.3,'#ffb594');g.restore()}
 g.restore()
}
function petal(g,x,y,a,r,hue){
 g.save();g.translate(x,y);g.rotate(a);g.scale(r,r)
 g.fillStyle='#381e4766';g.beginPath();g.moveTo(0,.07);g.bezierCurveTo(-.74,-.45,-.29,-1.16,.03,-.8);g.bezierCurveTo(.38,-1.17,.88,-.46,0,.07);g.fill()
 const f=g.createLinearGradient(-.27,.02,.17,-1);f.addColorStop(0,'#492645ca');f.addColorStop(.48,hue);f.addColorStop(1,'#fff5ed')
 g.fillStyle=f;g.beginPath();g.moveTo(0,0);g.bezierCurveTo(-.8,-.6,-.29,-1.24,0,-.86);g.bezierCurveTo(.28,-1.26,.81,-.57,0,0);g.fill()
 g.fillStyle='#45204942';g.beginPath();g.moveTo(0,0);g.bezierCurveTo(.28,-.22,.55,-.67,.21,-.95);g.quadraticCurveTo(-.02,-.49,0,0);g.fill()
 face(g,'#fffaddae',0,0,-.04,-.38,.04,-.84);g.restore()
}
function flower(g,x,y,r,p,c){for(let i=0;i<5;i++)petal(g,x,y,p+tau*i/5,r,c);if(r>0)gem(g,x,y,r*.16,'#ffcc4e','#fffed6','#9c4423');glow(g,x,y,r*.7,'#ffdc6e',.63)}
function floral(g,id,p,q,r,x){
 const n=[17,10,5][q],c='#ff84c8',s=Math.sin(p*pi)
 if(id==='charm'){
  for(let i=0;i<n;i++){let u=(i/n+p)%1,b=sin(u*pi),Y=sin(11*u+p*8)*18*b
  petal(g,u*x,Y,p*5+i,5+8*b,c)}
  flower(g,x,0,11+14*s,p*2,c)
 }else if(id==='rain'){
  for(let i=0;i<n;i++){
   let u=(p*.94+i*.379)%1,X=r*(.64*sin(i*23)+.21*sin(u*7+i)),Y=-123*(1-u)**2+cos(i*12)*12
   g.save();g.globalAlpha*=sin(pi*u);taper(g,X-5,Y-24,1.38,26,2,c,'#ffdeef',-2);petal(g,X,Y,i+u*5,9+u*8,c);g.restore()}
  g.save();g.scale(1,.47);flower(g,0,0,r*(.58+.48*s),p,c);g.restore()
 }else if(id==='fairy'){
  for(let side of [-1,1])for(let k=0;k<2;k++){
   g.save();g.translate(0,-28);g.scale(side,1);g.rotate(.32+k*.96+.19*sin(21*p));g.globalAlpha*=.78
   petal(g,0,0,.56,58-18*k,k?'#ad92ff':'#ffb7df');g.restore()}
  glow(g,0,-26,38,'#ffb9db',.97);flower(g,0,2,26*s,p,c)
 }else{
  const rr=id==='kiss'?25:r
  g.save();g.scale(1,.79);let R=rr*(.62+.59*s)*(id==='blossom'?.7:1);if(id==='blossom')g.globalAlpha*=.72   /* ★ 12-23 落花原本一大朵蓋住英雄→縮三成、略透明 */
  flower(g,0,0,R,p*.8,c)
  for(let i=0;i<5;i++){let a=p*.8+i*tau/5;gem(g,sin(a)*R*.25,-cos(a)*R*.25,R*.045,'#ffc35f','#fffdda','#ac702d')}
  g.restore()
  for(let i=0;i<n;i++){let a=i*2.4+p*3;petal(g,cos(a)*rr*p,sin(a)*rr*p*.7-27*s,a,6+8*p,c)}
 }
}

function root(g,x,y,h,a,w,u,leaf=true){
 ground(g,x,y,w*2.7);g.save();g.translate(x,y);g.rotate(a);g.scale(1,Math.max(.01,u))
 let tone=g.createLinearGradient(-w,0,w,0);tone.addColorStop(0,'#2c1423ed');tone.addColorStop(.3,'#77432f');tone.addColorStop(.57,'#cc8441');tone.addColorStop(.76,'#69332a');tone.addColorStop(1,'#382222df')
 g.fillStyle=tone;g.beginPath();g.moveTo(-w,0);g.bezierCurveTo(-w*1.8,-h*.35,w*.82,-h*.52,-w*.52,-h);g.bezierCurveTo(w*1.56,-h*.67,w*.42,-h*.36,w,0);g.fill()
 line(g,'#ffd281c0',1.8,-w*.5,-2,-w,-h*.33,w*.75,-h*.62,-w*.48,-h*.96)
 for(let i=0;i<3;i++){let sign=i%2?1:-1;taper(g,0,-h*(.2+i*.18),-1.6+sign*.9,w*1.7,3,'#754625','#ffd78f',sign*4)}
 if(leaf){petal(g,1,-h*.49,.89,w*1.9,'#74d33d');petal(g,0,-h*.3,-1,w*1.5,'#a5e453')}
 glow(g,-w*.52,-h,13,'#d2f964',.75);g.restore()
}
// A single sculpted trunk; side shoots share the base instead of repeating the sprite.
function crown(g,x,y,H,W,u,p,grip){
 g.save();g.translate(x,y);g.scale(W/100,H/200)
 ground(g,0,0,88)
 g.scale(1,Math.max(.01,u))
 let wood=g.createLinearGradient(-29,0,28,0)
 for(let [a,c] of [[0,'#382035'],[.27,'#945035'],[.42,'#e4a35b'],[.58,'#75402c'],[.83,'#472434'],[1,'#9e6034']])wood.addColorStop(a,c)
 for(let sign of [-1,1]){
 g.save();g.scale(sign,1)
 let reach=grip?83-29*p:94,top=sign>0?-123:-151
 g.fillStyle=wood;g.beginPath();g.moveTo(0,-28)
 g.bezierCurveTo(16,-81,reach+30,-56,reach-18,top)
 g.bezierCurveTo(reach+2,-74,24,-98,-7,-61);g.fill()
 line(g,'#ffc976ae',1.7,4,-51,24,-86,reach+15,-64,reach-18,top)
 petal(g,reach-21,top+24,.7,23,'#a0d957');petal(g,reach-22,top+26,-.92,16,'#64ac54')
 face(g,'#80462c',0,-42,19,-23,72,3,15,-2,-20,0)
 g.restore()}
 g.fillStyle=wood;g.beginPath();g.moveTo(-41,0);g.bezierCurveTo(14,-52,-58,-116,20,-200);g.bezierCurveTo(-8,-129,9,-44,43,0);g.fill()
 g.fillStyle='#ffc16998';g.beginPath();g.moveTo(-25,-3);g.bezierCurveTo(4,-52,-44,-116,18,-195);g.bezierCurveTo(-29,-101,7,-40,-25,-3);g.fill()
 for(let i=0;i<3;i++){let Y=-26-i*39
 g.beginPath();g.moveTo(-22,Y-21);g.bezierCurveTo(-40,Y+2,25,Y+7,27,Y-9)
 g.lineWidth=9;g.strokeStyle='#355932';g.stroke();g.lineWidth=3;g.strokeStyle='#aed45a';g.stroke()}
 g.save();g.translate(-7,-125);g.rotate(.17)
 face(g,'#422438',-17,0,0,-30,18,0,0,27);face(g,'#82b23d',-13,0,0,-23,12,0,0,22);face(g,'#eafe8a',-13,0,0,-23,0,2,0,22)
 glow(g,0,-2,31,'#c7ff76',.73);g.restore();g.restore()
}
function woods(g,id,p,q,o){
 const r=o.r||56,s=sin(p*pi),u=clamp(p*5)*clamp((1-p)*3.7),N=[14,9,5][q]
 if(id==='bind'){
 g.save();
 crown(g,o.w*.5,o.h*.88,o.h*.79,o.w*.45,u,p,true)
 g.restore()
 }else if(id==='roots'||id==='strangle'){
 const F=window.FXE;if(F&&F.crack){const R0=Math.round(r),k='ck'+R0;let D=cache.get(k);if(!D)cache.set(k,D=F.crack(R0+.37,{n:8,len:[R0*.75,R0*1.05],w:R0*.065,flat:.55,deep:2}));const P=D.at(Math.min(1,p*5));g.save();g.translate(0,2);g.fillStyle='#ffe0ac70';g.fill(P);g.translate(0,-2);g.fillStyle='#382017e8';g.fill(P);g.restore()}
 g.save();g.scale(1,.42);glow(g,0,0,r,'#e6b536',.7);g.restore()
 if(id==='strangle')crown(g,0,7,118,66,u,p,true)
 else root(g,0,7,119,.14*sin(p*5),23,u)
 for(let i=0;i<N;i++){let X=sin(i*2.41)*r*p,Y=9-((i%4)+1)*17*s;face(g,'#694032',X-2,Y,X+2,Y-3,X+4,Y+2,X,Y+3);face(g,'#dfac68',X-2,Y,X+2,Y-3,X+1,Y+1)}
 }else if(id==='seed'||id==='grow'){
 glow(g,0,-8,46,'#c858ff',.66)
 root(g,0,0,(id==='grow'?85:54)*u,.13*sin(p*6),9,1)
 for(let i=0;i<5;i++)petal(g,0,-u*(id==='grow'?60:39),(i-2)*.79,28*u,i%2?'#9666e8':'#80d966')
 }else if(id==='wither'){
 for(let i=0;i<N;i++){let x=cos(i*15+p)*77,y=-76+p*149+sin(i*7)*25;petal(g,x,y,i+p*6,15,'#c17723')}
 }else if(id==='stele'){
 g.save();ground(g,0,5,54);g.scale(1,Math.max(.01,Math.min(1,s*1.75)))
 face(g,'#102d41',-36,5,-36,-6,26,-9,38,-5,38,4,23,11)
 face(g,'#447474',-36,-6,-24,-12,38,-5,23,1)
 face(g,'#19384c',16,0,16,-86,0,-109,12,-106,29,-85,29,-5)
 let slab=g.createLinearGradient(-26,0,18,0);slab.addColorStop(0,'#53aca6');slab.addColorStop(.19,'#296362');slab.addColorStop(1,'#123448')
 face(g,slab,-27,-3,-27,-83,0,-109,17,-85,17,0)
 face(g,'#c1ffdf',-27,-83,0,-109,12,-106,0,-102,-25,-78)
 face(g,'#0d253c',-22,-13,-22,-76,-4,-94,12,-77,12,-10)
 face(g,'#42c6a0',-19,-53,-5,-83,10,-53,-5,-20)
 face(g,'#adffdf',-19,-53,-5,-83,-5,-51,-5,-20)
 face(g,'#247f83',-5,-51,10,-53,-5,-20)
 gem(g,-5,-53,6,'#42ffbc','#fffce1','#195248');glow(g,-5,-53,38,'#4cffc2',.76);g.restore()
 }else if(id==='branch'){
 g.save();g.rotate(-.47+p*.78)
 taper(g,-82,2,0,168,26,'#379041','#ceff70',26)
 g.fillStyle='#317249';g.beginPath();g.moveTo(-68,0);g.quadraticCurveTo(1,-43,79,0);g.quadraticCurveTo(4,39,-68,0);g.fill()
 g.fillStyle='#91c449';g.beginPath();g.moveTo(-68,0);g.quadraticCurveTo(1,-43,79,0);g.lineTo(0,3);g.fill()
 face(g,'#ebff9e',-68,0,0,4,79,0,0,0);g.restore()
 for(let i=0;i<N;i++)petal(g,cos(i*5+p)*56,sin(i*3+p)*36,5*p+i,12,'#8ad634')
 }
}

function draw(g,id,o,p,q=0){
 if(!(p>=0&&p<1))return
 const cast=o.cast===true,ty=o.ty||'cat',c=col[o.element||ty]||col.light,N=[24,13,6][q],r=o.r||64,a=o.a||0,l=o.len||180,b=1-p,hot=cast?p:1-p*p
 g.save();g.translate(o.x,o.y);g.lineCap='round';g.globalAlpha*=cast?.42+.52*p:Math.min(1,b*3)
 if(id==='pounce'||id==='steal'||id==='absorb'||id==='charm')g.rotate(a)
 const stream=['steal','absorb','charm','pounce'].includes(id)
 let cx=stream?l*(cast?p:id==='charm'?1:Math.min(1,p*3)):id==='bind'?o.w/2:0,cy=id==='bind'?o.h/2:0
 if(!cast&&['fairy','rain','blossom','seed','grow','nap','kiss','wither','arrival','burst'].includes(id))ground(g,0,5,Math.min(r,65))
 if(cast){glow(g,cx,cy,18+p*24,c,.5)}
 if(id==='arrival'||id==='burst'){
 for(let j=0;j<(id==='burst'?9:13);j++){
 let A=j*tau/(id==='burst'?9:13),R=r*(.28+Math.sqrt(p)*.85)
 if(id==='arrival'){g.save();g.scale(1,.52);taper(g,cos(A)*13,sin(A)*13,A,R,7,c,'#fff6b0',sin(j)*12);g.restore()}
 else taper(g,0,0,A,R*1.38,10*b+2,c,'#fff8cb',27*b)}
 g.save();g.scale(1,.44);g.strokeStyle=c+'96';g.lineWidth=12*b+1;g.beginPath();g.arc(0,0,r*Math.sqrt(p),0,tau);g.stroke();g.lineWidth=1.7;g.strokeStyle='#fffad4';g.stroke();g.restore();glow(g,0,-6,100*b,c,.74)}
 else if(id==='nap'){
 g.save();g.translate(0,-58-8*sin(p*tau));g.rotate(-.4+.18*cos(p*tau))
 glow(g,0,0,52,'#71bdff',.58)
 let moon=g.createLinearGradient(-18,-25,16,24);moon.addColorStop(0,'#e5fcff');moon.addColorStop(.55,'#98d9ff');moon.addColorStop(1,'#5f7dc1')
 for(let j=1;j>=0;j--){g.fillStyle=j?'#34487b':moon;g.beginPath();g.arc(j*2,j*3,24,.7,4.8);g.bezierCurveTo(-14,-4,0,16,18+j*2,15+j*3);g.fill()}
 gem(g,9,-6,3.5,'#ffce65','#ffffbe','#ac742e');g.restore()}
 else if(stream){
 let C=id==='steal'?'#ffc549':id==='absorb'?'#8aff86':id==='charm'?'#ffa0dd':'#ff8d3b'
 for(let i of id==='pounce'?[-1,0,1]:[0]){
 let y=i*12,x=id==='pounce'?0:Math.max(0,cx-l*.65)
 taper(g,x,y,0,Math.max(1,cx-x),id==='pounce'?11:8,C,'#ffffdc',id==='pounce'?i*14:sin(p*5+i)*23)}
 glow(g,cx,0,26,C,.8)
 if(id==='absorb')for(let j=0;j<5;j++){let u=(p+j/5)%1;petal(g,l*u,13*sin(u*8),u*7,14,'#adff70')}
 if(id==='charm')floral(g,id,p,q,r,cx);if(id==='steal'){g.save();g.translate(cx,0);g.rotate(p*7);g.fillStyle='#683337';g.fillRect(-4,-14,8,9);gem(g,0,0,10,'#ef4345','#ffe7ad','#700f35');disk(g,-3,-3,3,'#fff5bb');g.restore()}
 if(id==='pounce')for(let i=-1;i<=1;i++)taper(g,cx-37,i*8-17,.9,48,6,'#ff5e18','#fffdd1',-12)}
 else if(['claw','nine','wake'].includes(id)){
 g.save();g.rotate(a);let R=r*(.72+.24*p)
 for(let i=-1;i<=1;i++){let y=i*14;taper(g,-R*.9,y+R*.32,-.55,R*1.82,10*b+1,id==='wake'?'#ff254d':'#ff7621','#fffaca',-R*.44)}
 g.restore();glow(g,0,0,40*b,c,.72)}
 else if(['rain','blossom','kiss','fairy'].includes(id))floral(g,id,p,q,r,cx)
 else woods(g,id,p,q,o)
 for(let i=0;i<N;i++){
 let u=(i*.618034+p*.42)%1,A=i*2.4+p*.56,R=(cast?1-p*.83:Math.sqrt(p))*(.28+.72*u)*r
 let X=cx+cos(A)*R,Y=cy+sin(A)*R*.65-(cast?0:18*p)
 if(stream){X=l*u;Y=sin(u*8+p*6)*10+cos(i*3)*7}
 if(id==='nap'){X=sin(A)*36;Y=-u*52}
 glow(g,X,Y,2+u*5,c,(.35+hot*.62)*sin(pi*u));if(q===0)face(g,'#fff5c294',X-sin(A)*.65,Y+cos(A)*.65,X+sin(A)*.65,Y-cos(A)*.65,X+cos(A)*3,Y+sin(A)*3)}
 g.restore()
}
window.MZBoss1220={draw,status}
})()


