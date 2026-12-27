/* Codex 1220 04_area 九類範圍效果(擴散環、消散煙、直線衝擊、落地範圍、爆發、倒下、元素反應、元素優勢、破碎)。
   由 Codex 04_area/stage.js 原樣抽出 modern／trail(含 basic、debris、glow 等)；改動只有：半徑與顏色可由遊戲傳入(opt.R、opt.C)。
   遊戲端負責把預覽中心(320,202)／直線起點(98,202)換成世界座標。 */
(()=>{
const realm=false;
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
const tau=Math.PI*2,{sin,cos,PI}=Math,cl=t=>Math.min(1,Math.max(0,t)),rand=i=>{let u=sin(i*131.73+51.1)*41768.4;return u-Math.floor(u)},palette=['#ffc351','#6cffe6','#ff974b','#b587ff','#ffbb61','#9deaff','#ff7740','#91eaff','#ffba45','#ff651d','#61ff96','#ff3454','#ffd968'];
/* ★ 12-23 老師「還是有醜醜的特效」：省力／超量時不再退回光禿禿的圓圈、方塊、圓點，改貼「預先畫好一次的精緻貼圖」(柔光環、光紋圓陣、光束、煙團、星芒)，
   每個特效只要 1～7 次貼圖(比描邊＋陰影還省)。Area1220.lite(ctx,種類,進度,{x,y,r,len,a,C,gp,el,low})；顏色可為任何 CSS 色。 */
const LQ=new Map(),HX=new Map();let hxc=null;
function hex(col){if(typeof col!=='string')return '#ffffff';if(/^#[0-9a-f]{6}$/i.test(col))return col;let h=HX.get(col);if(h)return h;try{hxc=hxc||document.createElement('canvas').getContext('2d');hxc.fillStyle='#ffffff';hxc.fillStyle=col;const v=hxc.fillStyle;if(v[0]==='#')h=v.slice(0,7);else{const m=v.match(/[\d.]+/g);h='#'+[0,1,2].map(i=>(+m[i]|0).toString(16).padStart(2,'0')).join('')}}catch(e){h='#ffffff'}if(HX.size>200)HX.clear();HX.set(col,h);return h}
function lspr(key,w,h,paint){let s=LQ.get(key);if(s)return s;s=document.createElement('canvas');s.width=w;s.height=h;const q=s.getContext('2d');q.lineCap=q.lineJoin='round';paint(q,w,h);if(LQ.size>=160)LQ.delete(LQ.keys().next().value);LQ.set(key,s);return s}
function rg(q,x,y,r,stops){const g=q.createRadialGradient(x,y,0,x,y,r);for(const [z,col] of stops)g.addColorStop(z,col);return g}
function sstar(q,x,y,s,col,a){q.save();q.translate(x,y);q.globalAlpha=a;q.fillStyle=rg(q,0,0,s*2.4,[[0,col+'88'],[1,col+'00']]);q.fillRect(-s*2.4,-s*2.4,s*4.8,s*4.8);q.fillStyle='#fffdf0';q.beginPath();q.moveTo(0,-s*1.7);for(let i=0;i<4;i++){const a1=-PI/2+(i+1)*PI/2,d=s*(i%2?1.7:1);q.quadraticCurveTo(0,0,cos(a1)*d,sin(a1)*d)}q.fill();q.restore()}
function ringSpr(C){return lspr('r'+C,192,192,(q,w)=>{const m=w/2;q.fillStyle=rg(q,m,m,m,[[0,C+'00'],[.5,C+'00'],[.56,C+'2c'],[.62,C+'00'],[.72,C+'24'],[.82,C+'9c'],[.865,'#fffdf0f2'],[.905,C+'b0'],[.96,C+'2a'],[1,C+'00']]);q.fillRect(0,0,w,w);q.globalCompositeOperation='lighter';for(let i=0;i<9;i++){const a=i*2.4+.5,d=m*(.865+(rand(i+3)-.5)*.14);sstar(q,m+cos(a)*d,m+sin(a)*d,2+rand(i)*3,C,.9)}})}
function discSpr(C){return lspr('d'+C,192,192,(q,w)=>{const m=w/2;q.fillStyle=rg(q,m,m,m,[[0,C+'3c'],[.45,C+'26'],[.78,C+'40'],[.88,C+'a8'],[.925,'#fffdf0e6'],[.955,C+'8c'],[1,C+'00']]);q.fillRect(0,0,w,w);q.globalCompositeOperation='lighter';q.strokeStyle=C;
 for(let j=0;j<3;j++)for(let l=0;l<26;l++){const z=l/26,s=j*tau/3+z*1.9,L=m*(.3+.42*z);q.globalAlpha=.42*sin(z*PI);q.lineWidth=1+3.6*sin(z*PI);q.beginPath();q.arc(m,m,L,s,s+.11);q.stroke()}
 for(let i=0;i<11;i++){const a=i*2.4,d=m*(.2+rand(i+7)*.66);sstar(q,m+cos(a)*d,m+sin(a)*d,1.6+rand(i)*2.6,C,.85)}})}
function beamSpr(C){return lspr('b'+C,256,64,(q,w,h)=>{let g=q.createLinearGradient(0,0,0,h);for(const [z,col] of [[0,C+'00'],[.24,C+'30'],[.41,C+'b4'],[.5,'#fffdf0'],[.59,C+'b4'],[.76,C+'30'],[1,C+'00']])g.addColorStop(z,col);q.fillStyle=g;q.fillRect(0,0,w,h);
 q.globalCompositeOperation='destination-in';g=q.createLinearGradient(0,0,w,0);for(const [z,a] of [[0,0],[.12,.7],[.6,1],[.9,.85],[1,0]])g.addColorStop(z,'rgba(0,0,0,'+a+')');q.fillStyle=g;q.fillRect(0,0,w,h);
 q.save();q.translate(w/2,h/2);q.scale(w/h,1);q.fillStyle=rg(q,0,0,h/2,[[0,'#000000ff'],[.72,'#000000ff'],[1,'#00000000']]);q.fillRect(-h/2,-h/2,h,h);q.restore();
 q.globalCompositeOperation='lighter';for(let i=0;i<8;i++)sstar(q,26+i*27+rand(i)*10,h/2+(rand(i+4)-.5)*h*.42,1.6+rand(i+9)*2.4,C,.85)})}
function puffSpr(C){return lspr('p'+C,96,96,(q,w)=>{const m=w/2;for(let i=0;i<6;i++){const a=i*2.4,d=i?m*.3:0,x=m+cos(a)*d,y=m+sin(a)*d,r=m*(i?.42+rand(i)*.2:.6);q.fillStyle=rg(q,x,y,r,[[0,C+'b0'],[.5,C+'58'],[1,C+'00']]);q.fillRect(x-r,y-r,2*r,2*r)}q.fillStyle=rg(q,m*.88,m*.84,m*.34,[[0,'#ffffffa0'],[1,'#ffffff00']]);q.fillRect(0,0,w,w)})}
function flareSpr(C){return lspr('f'+C,160,160,(q,w)=>{const m=w/2;q.fillStyle=rg(q,m,m,m,[[0,C+'d0'],[.25,C+'70'],[.6,C+'1c'],[1,C+'00']]);q.fillRect(0,0,w,w);q.globalCompositeOperation='lighter';q.translate(m,m);
 for(let j=0;j<3;j++){q.rotate(j===2?PI/4:0);const L=m*[.94,.66,.5][j],B=m*[.11,.06,.07][j];q.fillStyle=j===1?'#fffdf0':C;q.globalAlpha=j===1?1:.85;q.beginPath();q.moveTo(0,-L);for(let i=0;i<4;i++){const a=-PI/2+(i+1)*PI/2;q.quadraticCurveTo(cos(a-PI/4)*B,sin(a-PI/4)*B,cos(a)*L,sin(a)*L)}q.fill()}
 q.globalAlpha=1;q.fillStyle=rg(q,0,0,m*.24,[[0,'#ffffffe0'],[1,'#ffffff00']]);q.fillRect(-m,-m,w,w)})}
function poolSpr(C,D){return lspr('o'+C+D,192,192,(q,w)=>{const m=w/2,P=[];for(let i=0;i<14;i++){const a=i*tau/14,d=m*(.76+.17*rand(i*3+1));P.push([m+cos(a)*d,m+sin(a)*d])}
 const blob=()=>{q.beginPath();for(let i=0;i<=14;i++){const A=P[i%14],B=P[(i+1)%14],mx=(A[0]+B[0])/2,my=(A[1]+B[1])/2;i?q.quadraticCurveTo(A[0],A[1],mx,my):q.moveTo(mx,my)}q.closePath()};
 q.save();q.shadowColor=D+'b0';q.shadowBlur=9;blob();q.fillStyle=rg(q,m*.9,m*.8,m,[[0,C+'f0'],[.5,C+'dc'],[.84,D+'e4'],[1,D+'cc']]);q.fill();q.restore();blob();q.strokeStyle=D+'78';q.lineWidth=2.5;q.stroke();
 q.save();blob();q.clip();q.globalCompositeOperation='lighter';q.strokeStyle='#ffffff';for(let j=0;j<4;j++){q.globalAlpha=.14+.05*j;q.lineWidth=2+j;q.beginPath();q.arc(m+(rand(j)-.5)*m*.5,m+(rand(j+5)-.2)*m*.5,m*(.3+.12*j),PI*1.1+j*.3,PI*1.55+j*.3);q.stroke()}
 q.globalAlpha=1;for(let i=0;i<7;i++){const a=i*2.4,d=m*(.15+rand(i+2)*.5),x=m+cos(a)*d,y=m+sin(a)*d,r=3+rand(i)*5;q.fillStyle=rg(q,x-r*.3,y-r*.3,r,[[0,'#ffffffc0'],[.4,C+'90'],[1,C+'00']]);q.fillRect(x-r,y-r,2*r,2*r)}q.restore();q.globalCompositeOperation='destination-in';q.fillStyle=rg(q,m,m,m,[[0,'#000000'],[.7,'#000000'],[.88,'#000000a8'],[1,'#00000000']]);q.fillRect(0,0,w,w);q.globalCompositeOperation='source-over'})}   /* ★ 12-23 黏液／孢子水窪邊緣加透明漸層，不再像貼紙 */
function bubSpr(C){return lspr('u'+C,192,192,(q,w)=>{const m=w/2;q.fillStyle=rg(q,m,m,m*.98,[[0,C+'08'],[.55,C+'12'],[.84,C+'50'],[.93,'#fffdf0d8'],[.97,C+'90'],[1,C+'00']]);q.fillRect(0,0,w,w);q.globalCompositeOperation='lighter';q.strokeStyle='#ffffff';
 q.globalAlpha=.55;q.lineWidth=7;q.beginPath();q.arc(m,m,m*.76,PI*1.12,PI*1.42);q.stroke();q.globalAlpha=.25;q.lineWidth=4;q.beginPath();q.arc(m,m,m*.78,PI*.12,PI*.3);q.stroke();q.globalAlpha=1;
 for(let i=0;i<6;i++){const a=i*tau/6+.4;sstar(q,m+cos(a)*m*.9,m+sin(a)*m*.9,2.2+rand(i)*2.4,C,.9)}})}
function edgeSpr(C){return lspr('e'+C,64,32,(q,w,h)=>{let g=q.createLinearGradient(0,0,0,h);for(const [z,col] of [[0,C+'00'],[.2,C+'40'],[.4,C+'f0'],[.5,'#fff3d0'],[.6,C+'f0'],[.8,C+'40'],[1,C+'00']])g.addColorStop(z,col);q.fillStyle=g;q.fillRect(0,0,w,h);
 q.globalCompositeOperation='destination-in';g=q.createLinearGradient(0,0,w,0);for(const [z,a] of [[0,0],[.06,1],[.94,1],[1,0]])g.addColorStop(z,'rgba(0,0,0,'+a+')');q.fillStyle=g;q.fillRect(0,0,w,h)})}
function gateSpr(C){return lspr('g'+C,64,48,(q,w,h)=>{let g=q.createLinearGradient(0,0,0,h);for(const [z,col] of [[0,C+'00'],[.1,C+'c8'],[.17,'#fffdf0'],[.25,C+'c0'],[.5,C+'48'],[1,C+'00']])g.addColorStop(z,col);q.fillStyle=g;q.fillRect(0,0,w,h);
 q.globalCompositeOperation='destination-in';g=q.createLinearGradient(0,0,w,0);for(const [z,a] of [[0,0],[.1,1],[.9,1],[1,0]])g.addColorStop(z,'rgba(0,0,0,'+a+')');q.fillStyle=g;q.fillRect(0,0,w,h)})}
function seg(c,s,x0,y0,x1,y1,top,th,a,C,ph){const L=Math.hypot(x1-x0,y1-y0);if(!(L>2)||!(a>.01))return true;const g=c.globalAlpha;c.save();c.translate(x0,y0);c.rotate(Math.atan2(y1-y0,x1-x0));c.globalAlpha=g*cl(a);c.drawImage(s,0,top,L,th);
 if(ph!=null){const f=flareSpr(C),n=Math.max(1,Math.round(L/170));for(let j=0;j<n;j++){const u=(ph+j/n)%1,z=5+3*sin(u*PI);c.globalAlpha=g*cl(a)*sin(u*PI);c.drawImage(f,u*L-z,-z,2*z,2*z)}}c.restore();return true}
function sym(c,el,X,Y,u,a,S){try{const E=window.EL9;if(!E||!el)return;const im=E.img(el,true);if(!im||!im.complete||!im.naturalWidth)return;const s=(S||30)*(u<.18?.45+3.6*u:1.1-.1*cl((u-.18)/.3)),al=cl(a)*cl((1-u)*2.4);if(al<.02)return;const g0=c.globalAlpha;c.globalAlpha=al;c.drawImage(im,X-s/2,Y-s/2-8*u,s,s);c.globalAlpha=g0}catch(e){}}
function lite(c,k,p,o){o=o||{};const C=hex(o.C),x=o.x||0,y=o.y||0,gp=o.gp||1,u=cl(p),e=1-(1-u)**3,ga=c.globalAlpha,sm=c.imageSmoothingEnabled,A=a=>{c.globalAlpha=ga*cl(a)},
  big=R=>!!o.fast&&R*2.3*(o.sc||(o.sc=Math.abs(c.getTransform().a)||1))>170,   /* 最省電且畫面上很大的：不貼大圖(軟體繪圖時大圖很吃力)，改「三層柔邊描線＋星芒」 */
  vring=(R,h,a)=>{c.strokeStyle=C;c.beginPath();c.ellipse(x,y,R,R*h,0,0,tau);A(a*.42);c.lineWidth=Math.max(9,R*.12);c.stroke();A(a*.95);c.lineWidth=Math.max(3.4,R*.04);c.stroke();A(a*.8);c.strokeStyle='#fffdf0';c.lineWidth=1.2;c.stroke();const f=flareSpr(C),z=5+R*.035;for(let i=0;i<3;i++){const w=i*2.094+R*.013+.5;c.drawImage(f,x+cos(w)*R-z,y+sin(w)*R*h-z,2*z,2*z)}},
  ring=(R,h,a)=>{if(R>1&&a>.01){if(big(R))return vring(R,h,a);A(a);const W=R/.865;c.drawImage(ringSpr(C),x-W,y-W*h,2*W,2*W*h)}},flare=(z,a)=>{if(z>1&&a>.01){A(a);c.drawImage(flareSpr(C),x-z,y-z,2*z,2*z)}};
 try{if(o.fast)c.imageSmoothingEnabled=false;
  if(k==='ring')ring((o.r||60)*(.4+u),gp,(1-u)*1.15);
  else if(k==='area'){const R=(o.r||60)*(.86+.14*cl(u*5)),W=R/.925,a=cl(u*8)*(1-u)**.7;A(a);c.drawImage(discSpr(C),x-W,y-W*gp,2*W,2*W*gp)}
  else if(k==='line'){const L=o.len||300,H=(o.w||28)*(2.3-.7*u);c.save();c.translate(x,y);c.rotate(o.a||0);A((1-u)*1.1);c.drawImage(beamSpr(C),0,-H/2,L,H);c.restore()}   /* ★ 12-23 最省電也貼光束貼圖(原本是三個平塗扁橢圓) */
  else if(k==='poof'){const s=puffSpr(C),n=o.fast?4:o.low?5:7;A((1-u)*.9);for(let i=0;i<n;i++){const a=i/n*tau+.4,d=10+34*e,z=(22+26*e)*(.8+rand(i)*.4);c.drawImage(s,x+cos(a)*d-z/2,y+sin(a)*d*.8-z/2-8*e,z,z)}if(!o.fast){const f=flareSpr(C);for(let i=0;i<3;i++){const a=i*2.3+1,d=16+40*e,z=(4+3*rand(i+4))*(1-u);A(1-u);c.drawImage(f,x+cos(a)*d-z,y+sin(a)*d*.7-14*e-z,2*z,2*z)}}}
  else if(k==='burst'){flare((o.r?o.r*.4:54)*(1.1-.5*u),(1-u)**1.5);ring(30+(o.r?o.r*1.3:200)*e,.62,1-u)}
  else if(k==='spark'){flare((o.r||26)*(1.2-.5*u),(1-u)**1.2);ring((o.r||26)*(.5+1.3*e),.72,(1-u)*.9)}
  else if(k==='elAdv'||k==='elReact'){const b=k==='elAdv';flare((b?36:48)*(1.2-.5*u),(1-u)**1.3);ring((b?16:20)+(b?44:70)*e,.72,1-u);sym(c,o.el,x,y,u,ga,b?30:34)}
  else return false
 }catch(err){return false}finally{c.globalAlpha=ga;c.imageSmoothingEnabled=sm}return true}
/* ★ 12-23 通用特效精緻化(老師「簡陋的都改」)：無屬性刀光、命中火花、碎裂、小型身體狀態等一律改貼「預先畫好一次的柔光貼圖」(依顏色快取)，每格只有幾次貼圖，不描邊、不用陰影模糊。 */
const PALQ=new Map();
function tone(C,k){const n=parseInt(C.slice(1),16),f=v=>Math.max(0,Math.min(255,Math.round(k>0?v+(255-v)*k:v*(1+k)))).toString(16).padStart(2,'0');return '#'+f(n>>16)+f(n>>8&255)+f(n&255)}
function pal(c){let p=PALQ.get(c);if(p)return p;let C=hex(c);const n=parseInt(C.slice(1),16),mn=Math.min(n>>16,n>>8&255,n&255);if(mn>214)C='#ffe6ac';   /* 白色→白金 */p={main:C,light:tone(C,.62),dark:tone(C,-.48)};if(PALQ.size>120)PALQ.clear();PALQ.set(c,p);return p}
/* 彎月刀光：外緣亮芯、內側透明漸層、兩端收尖，附殘光與星點 */
function slashSpr(C){return lspr('s'+C,200,200,(q,w)=>{const m=w/2,R=m*.84,P=pal(C);q.translate(m,m);q.globalCompositeOperation='lighter';
 const body=(th,rr)=>{q.beginPath();for(let i=0;i<=40;i++){const t=i/40,a=-1.18+2.36*t;q.lineTo(cos(a)*rr,sin(a)*rr)}for(let i=40;i>=0;i--){const t=i/40,a=-1.18+2.36*t,d=th*Math.pow(sin(PI*Math.pow(t,1.3)),1.15);q.lineTo(cos(a)*(rr-d),sin(a)*(rr-d))}q.closePath()};
 for(let j=0;j<6;j++){q.globalAlpha=.035;q.strokeStyle=P.main;q.lineWidth=30-j*4.4;q.beginPath();q.arc(0,0,R-6,-1.02,1.02);q.stroke()}
 q.globalCompositeOperation='source-over';q.globalAlpha=1;body(R*.4,R);let g=q.createRadialGradient(0,0,R*.6,0,0,R);g.addColorStop(0,P.dark+'00');g.addColorStop(.35,P.dark+'66');g.addColorStop(.7,P.main+'e6');g.addColorStop(.9,P.main);g.addColorStop(.97,P.light);g.addColorStop(1,'#fffdf4');q.fillStyle=g;q.fill();q.globalCompositeOperation='lighter';
 body(R*.06,R);q.fillStyle='#fffdf4';q.globalAlpha=.9;q.fill();q.globalAlpha=1;
 for(let i=0;i<7;i++){const a=-1+2*rand(i+2),d=R*(.6+.36*rand(i+9));sstar(q,cos(a)*d,sin(a)*d,1.6+rand(i)*2.6,P.main,.9)}})}
function slash(c,x,y,a,p,C,low){const u=cl(p),e=1-(1-u)**3,g=c.globalAlpha,s=slashSpr(hex(C)),S=(46/84)*(1+.12*e),W=100*S;c.save();c.translate(x,y);
 if(!low){c.rotate(a-.5+.32*e);c.globalAlpha=g*(1-u)*.4;c.drawImage(s,-W,-W,2*W,2*W);c.rotate(.5-.32*e-a)}
 c.rotate(a-.16*(1-e));c.globalAlpha=g*cl((1-u)*1.5);c.drawImage(s,-W,-W,2*W,2*W);
 const f=flareSpr(hex(C)),n=low?2:4;for(let i=0;i<n;i++){const w=-.8+1.6*(i+.5)/n,d=46+(10+26*rand(i+3))*e,z=(5+5*rand(i))*(1-u);c.globalAlpha=g*(1-u);c.drawImage(f,cos(w)*d-z,sin(w)*d-z,2*z,2*z)}
 c.restore();c.globalAlpha=g;return true}
/* 命中火花：柔光星芒＋擴散環＋飛散小星 */
function spark(c,x,y,p,C,big,low){C=pal(C).main;const u=cl(p),e=1-(1-u)**3,g=c.globalAlpha,f=flareSpr(C),B=big?1.45:1,z0=(big?34:24)*(1.15-.45*u);
 c.globalAlpha=g*(1-u)**1.2;c.drawImage(f,x-z0,y-z0,2*z0,2*z0);
 if(big&&!low){c.save();c.translate(x,y);c.rotate(.785);c.scale(.62,.62);c.drawImage(f,-z0,-z0,2*z0,2*z0);c.restore()}
 const R=(big?12:9)+(big?34:22)*e,W=R/.865;c.globalAlpha=g*(1-u)*.85;c.drawImage(ringSpr(C),x-W,y-W*.72,2*W,2*W*.72);
 const n=low?3:big?7:5;for(let i=0;i<n;i++){const a=i*(tau/n)+x*.37,d=(8+(big?46:30)*e)*(.7+.5*rand(i+1)),z=(big?7:5)*(1-u)*(.7+.6*rand(i+5));c.globalAlpha=g*(1-u);c.drawImage(f,x+cos(a)*d-z,y+sin(a)*d*.8-6*u-z,2*z,2*z)}
 c.globalAlpha=g;return true}
/* 碎裂：帶明暗面的小碎片(依材質色)＋揚塵＋星點，不畫裂痕線 */
function shardSpr(C,v){return lspr('h'+C+v,40,40,(q)=>{const L=tone(C,.5),D=tone(C,-.42),P=[[[6,22],[14,7],[30,5],[35,20],[24,34],[11,32]],[[5,18],[20,4],[34,14],[30,31],[14,35]],[[8,10],[28,6],[34,24],[18,35],[6,27]]][v%3],cx=20,cy=20;
 const poly=(A,F,a)=>{q.beginPath();A.forEach(([x,y],i)=>i?q.lineTo(x,y):q.moveTo(x,y));q.closePath();q.globalAlpha=a;q.fillStyle=F;q.fill()};
 poly(P,D,1);const h=Math.ceil(P.length/2);poly(P.slice(0,h+1).concat([[cx,cy]]),C,1);poly(P.slice(0,2).concat([[cx,cy]]),L,1);
 q.globalAlpha=.55;q.strokeStyle=tone(C,-.66);q.lineWidth=1.2;q.lineJoin='round';q.beginPath();P.forEach(([x,y],i)=>i?q.lineTo(x,y):q.moveTo(x,y));q.closePath();q.stroke();
 q.globalAlpha=.8;q.strokeStyle='#ffffff';q.lineWidth=1;q.beginPath();q.moveTo(P[0][0]+1.5,P[0][1]);q.lineTo(P[1][0]+1,P[1][1]+1.5);q.stroke()})}
function brk(c,p,o){const u=cl(p),e=1-(1-u)**3,g=c.globalAlpha,cols=(Array.isArray(o.C)?o.C:[o.C]).map(hex),sz=o.sz||1,n=Math.min(o.fast?5:o.low?8:12,o.n||8),sd=(o.sd||0)*1.7,x=o.x,y=o.y;
 const pf=puffSpr(tone(cols[0],.35)),np=o.fast?2:3;for(let i=0;i<np;i++){const a=i*2.1+sd,d=(8+20*e)*sz,z=(26+30*e)*sz;c.globalAlpha=g*(1-u)*.6;c.drawImage(pf,x+cos(a)*d-z/2,y+sin(a)*d*.5-8*e*sz-z/2,z,z)}
 for(let i=0;i<n;i++){const a=i/n*tau+sd,sp=(46+((i*37+(o.sd|0))%23)*2.2)*sz,dx=cos(a)*sp*u*1.3,dy=sin(a)*sp*.45*u-(120*sz)*u+230*u*u,s=(13-5*u)*sz*(.75+.5*rand(i+2));
  c.save();c.translate(x+dx,y+dy);c.rotate(u*8+i);c.globalAlpha=g*cl((1-u)*2.2);c.drawImage(shardSpr(cols[i%cols.length],i),-s/2,-s/2,s,s);c.restore()}
 if(!o.fast){const f=flareSpr('#fff3c4');for(let i=0;i<3;i++){const a=i*2.4+sd,d=(14+40*e)*sz,z=(6+4*rand(i))*(1-u);c.globalAlpha=g*(1-u);c.drawImage(f,x+cos(a)*d-z,y+sin(a)*d*.5-26*e*sz-z,2*z,2*z)}}
 c.globalAlpha=g;return true}
/* ★ 12-23 通用特效精緻化(二)：現成動畫圖(治療／煙霧／金色光圈)轉成影格圖直接貼；防禦盾光、落地揚塵、狀態的小型身體特效。 */
const UIS={heal:['fx_heal_v1',141,160],smoke:['fx_smoke_v1',128,128],gold:['fx_goldring_v1',128,128]},UIM={};
function uiImg(k){let im=UIM[k];if(!im){im=UIM[k]=new Image();im.src='../muzha-test/img/'+UIS[k][0]+'.webp?v=1'}return im.complete&&im.naturalWidth?im:null}
/* 官網版：ui() 的三張圖沒有搬過來，不預先下載 */
function ui(c,k,x,y,p,s){const im=uiImg(k);if(!im)return false;const u=cl(p),S=UIS[k],i=Math.min(11,Math.floor(u*12)),g=c.globalAlpha;s=s||1;
 if(k==='heal'){const W=104*s,H=W*S[2]/S[1];c.drawImage(im,(i%6)*S[1],(i/6|0)*S[2],S[1],S[2],x-W/2,y-H*.83,W,H)}
 else if(k==='smoke'){const W=96*s;c.globalAlpha=g*.92;c.drawImage(im,(i%6)*S[1],(i/6|0)*S[2],S[1],S[2],x-W/2,y-W*.5,W,W)}
 else{const W=128*s;c.globalAlpha=g*cl(Math.min(u*5,(1-u)*3));c.drawImage(im,(i%6)*S[1],(i/6|0)*S[2],S[1],S[2],x-W/2,y-W*.86,W,W)}
 c.globalAlpha=g;return true}
function guard(c,x,y,p,pf,low){const u=cl(p),e=1-(1-u)**3,g=c.globalAlpha,C=pf?'#ffe9a0':'#9fe2ff',rx=(pf?30:24)*(.82+.3*e),ry=rx*1.28;
 c.globalAlpha=g*(1-u)**.8*(pf?1:.85);c.drawImage(bubSpr(C),x-rx/.93,y-ry/.93,2*rx/.93,2*ry/.93);c.globalAlpha=g;
 spark(c,x,y,u,pf?'#ffd54a':'#cfeeff',!!pf,low);
 if(pf&&!low){const R=20+46*e,W=R/.865;c.globalAlpha=g*(1-u);c.drawImage(ringSpr('#ffe9a0'),x-W,y-W,2*W,2*W)}
 c.globalAlpha=g;return true}
function dust(c,x,y,p,C,sm){const u=cl(p),e=1-(1-u)**2,g=c.globalAlpha,s=puffSpr(hex(C||'#e6d6b0')),n=sm?4:5;
 for(let i=0;i<n;i++){const d=(i-(n-1)/2)*(10+26*e),z=(sm?20:26)+(sm?16:24)*e;c.globalAlpha=g*cl((1-u)*1.8);c.drawImage(s,x+d-z/2,y-2-9*e*(i%2?1:.5)-z*.36,z,z*.7)}
 c.globalAlpha=g;return true}
/* 狀態小圖(各畫一次、之後只貼圖) */
function ico(key,w,h,paint){return lspr('i'+key,w,h,paint)}
function outl(q,C,lw){q.lineJoin=q.lineCap='round';q.strokeStyle=C;q.lineWidth=lw;q.stroke()}
const dropSpr=()=>ico('drop',24,32,q=>{q.beginPath();q.moveTo(12,2);q.bezierCurveTo(13,10,21,15,21,21.5);q.bezierCurveTo(21,27,17,30,12,30);q.bezierCurveTo(7,30,3,27,3,21.5);q.bezierCurveTo(3,15,11,10,12,2);q.closePath();
 q.fillStyle=rg(q,9,18,14,[[0,'#ff9aa2'],[.45,'#e22444'],[1,'#7c0c22']]);q.fill();q.globalAlpha=.6;outl(q,'#4a0514',1.4);q.globalAlpha=.9;q.fillStyle='#ffffff';q.beginPath();q.ellipse(8.5,19,2,3.4,.5,0,tau);q.fill()});
function heartSpr(C){return ico('heart'+C,44,44,q=>{const D=tone(C,-.5),L=tone(C,.6);q.fillStyle=rg(q,22,22,22,[[0,C+'70'],[1,C+'00']]);q.fillRect(0,0,44,44);q.translate(22,23);
 q.beginPath();q.moveTo(0,12);q.bezierCurveTo(-20,-1,-11,-15,0,-6);q.bezierCurveTo(11,-15,20,-1,0,12);q.closePath();q.fillStyle=rg(q,-4,-5,17,[[0,L],[.5,C],[1,D]]);q.fill();q.globalAlpha=.65;outl(q,tone(C,-.7),1.5);
 q.globalAlpha=.9;q.fillStyle='#ffffff';q.beginPath();q.ellipse(-5.5,-5,3,1.8,-.6,0,tau);q.fill()})}
const zSpr=()=>ico('zz',40,40,q=>{const P=()=>{q.beginPath();q.moveTo(11,11);q.lineTo(29,11);q.lineTo(11,29);q.lineTo(29,29)};q.fillStyle=rg(q,20,20,20,[[0,'#bfe4ff60'],[1,'#bfe4ff00']]);q.fillRect(0,0,40,40);
 P();outl(q,'#1d3a6e',8);P();outl(q,'#bfe6ff',4.6);q.translate(-.7,-.8);P();outl(q,'#ffffff',1.6)});
function swirlSpr(C){return ico('sw'+C,44,44,q=>{const P=()=>{q.beginPath();for(let i=0;i<=44;i++){const z=i/44,a=z*tau*2.1,r=2+15*z;q.lineTo(22+cos(a)*r,22+sin(a)*r)}};q.fillStyle=rg(q,22,22,22,[[0,C+'66'],[1,C+'00']]);q.fillRect(0,0,44,44);
 P();outl(q,tone(C,-.7),6.4);P();outl(q,C,3.6);P();outl(q,tone(C,.7),1.3)})}
function plusSpr(cut){return ico('plus'+(cut?1:0),44,44,q=>{const P=()=>{q.beginPath();q.rect(17,8,10,28);q.rect(8,17,28,10)};q.fillStyle=rg(q,22,22,22,[[0,'#7dffa060'],[1,'#7dffa000']]);q.fillRect(0,0,44,44);
 P();outl(q,'#0e4a28',5);P();q.fillStyle=rg(q,17,15,24,cut?[[0,'#d8ffe4'],[.5,'#6ddc92'],[1,'#2c8a52']]:[[0,'#c9d8cf'],[.5,'#7fa08c'],[1,'#4a6656']]);q.fill();
 if(cut){q.beginPath();q.moveTo(27,27);q.lineTo(33,34);q.lineTo(39,27);outl(q,'#5a0a14',6);q.beginPath();q.moveTo(27,27);q.lineTo(33,34);q.lineTo(39,27);outl(q,'#ff5a66',3)}
 else{q.beginPath();q.moveTo(9,35);q.lineTo(35,9);outl(q,'#5a0a14',7.5);q.beginPath();q.moveTo(9,35);q.lineTo(35,9);outl(q,'#ff4a5a',4.2);q.beginPath();q.moveTo(10,33);q.lineTo(33,10);outl(q,'#ffc0c4',1.2)}})}
function chevSpr(C){return ico('chev'+C,36,36,q=>{const P=()=>{q.beginPath();q.moveTo(7,8);q.lineTo(18,18);q.lineTo(29,8);q.moveTo(7,19);q.lineTo(18,29);q.lineTo(29,19)};P();outl(q,tone(C,-.72),7);P();outl(q,C,4);q.translate(0,-1);P();outl(q,tone(C,.7),1.2)})}
const crackSpr=()=>ico('crack',44,48,q=>{const P=()=>{q.beginPath();q.moveTo(22,4);q.lineTo(39,10);q.quadraticCurveTo(39,32,22,44);q.quadraticCurveTo(5,32,5,10);q.closePath()};P();q.fillStyle=rg(q,16,14,34,[[0,'#eaf4ff'],[.5,'#8fb0d8'],[1,'#3d5a86']]);q.fill();outl(q,'#1c2c4a',2.4);
 q.beginPath();q.moveTo(24,4);q.lineTo(19,15);q.lineTo(26,22);q.lineTo(18,31);q.lineTo(23,44);outl(q,'#16203a',4.2);q.beginPath();q.moveTo(24,4);q.lineTo(19,15);q.lineTo(26,22);q.lineTo(18,31);q.lineTo(23,44);outl(q,'#ffe27a',1.4)});
const revSpr=()=>ico('rev',96,96,q=>{q.translate(48,48);for(let j=0;j<2;j++){q.rotate(j?PI:0);const C=j?'#8fd8ff':'#ffa6ee',P=()=>{q.beginPath();q.arc(0,0,36,.25,PI-.45)};P();outl(q,tone(C,-.7),9);P();outl(q,C,5.4);P();outl(q,tone(C,.7),1.5);
 const a=PI-.45,x=cos(a)*36,y=sin(a)*36;q.beginPath();q.moveTo(x-4,y+13);q.lineTo(x+15,y+3);q.lineTo(x-3,y-11);q.closePath();q.fillStyle=C;q.fill();outl(q,tone(C,-.7),2)}});
const SHW=new WeakMap();
/* 身上的小型狀態特效：st 狀態物件、o={x,y(腳底),h(身高),w(寬),top(頭頂離腳底)}、t 秒、q 畫質(0/1/2)。每種 1～3 次貼圖，最省電只留 1 個。 */
function stx(c,st,o,t,q){if(!st)return;const x=o.x,y=o.y,h=o.h,w=o.w||h*.6,hy=y-(o.top!=null?o.top:h*1.1),s=Math.max(.8,Math.min(1.5,h/62)),g=c.globalAlpha,N=q>=2?1:q?2:3,sm=c.imageSmoothingEnabled;
 const on=k=>{const v=st[k];return v===true||!!(v&&(v.t===undefined||v.t>0))},put=(sp,X,Y,z,a,zh)=>{if(a>.02){c.globalAlpha=g*cl(a);c.drawImage(sp,X-z/2,Y-(zh||z)/2,z,zh||z)}};
 try{c.imageSmoothingEnabled=true;
 if(st.bleed&&on('bleed')){const sp=dropSpr(),fl=flareSpr('#ff5a6a');for(let i=0;i<N;i++){const u=(t*1.15+i*.41+x*.01)%1,X=x+[-.2,.22,.02][i]*w,Y=y-h*.64+h*.56*u*u;put(sp,X,Y,7.5*s,cl(u*7)*cl((1-u)*7),10*s);if(u>.86&&q<2)put(fl,X,y-h*.07,(8+60*(u-.86))*s,(1-u)*7)}}
 if(st.charm&&on('charm')||st.bloomCharm&&on('bloomCharm')){const sp=heartSpr(st.bloomCharm&&!st.charm?'#ff9ed2':'#ff5f9e');for(let i=0;i<N;i++){const u=(t*.6+i*.37)%1,X=x+sin(u*5+i*2.1)*w*.42,Y=hy+h*.26-u*h*.46;put(sp,X,Y,(11+6*sin(u*PI))*s,sin(u*PI)*1.2)}}
 if(st.confuse&&on('confuse')){const n=q>=2?1:2;for(let i=0;i<n;i++){const a=t*3.2+i*PI,X=x+cos(a)*w*.36,Y=hy-3+sin(a)*4*s,z=15*s;c.save();c.translate(X,Y);c.rotate(-t*5-i);c.globalAlpha=g*.95;c.drawImage(swirlSpr(i?'#ffd84a':'#c59bff'),-z/2,-z/2,z,z);c.restore()}}
 if(st.sleep&&!o.nz&&on('sleep'))zzz(c,x+w*.3,hy,t,s,q);
 if(st.rest&&on('rest')){const fl=flareSpr('#9dffc8');for(let i=0;i<N;i++){const u=(t*.7+i*.33)%1,X=x+sin(i*2.4+t*.8)*w*.42,Y=y-h*.08-u*h*.85;put(fl,X,Y,(7+7*sin(u*PI))*s,sin(u*PI))}}
 if(st.noheal&&on('noheal'))put(plusSpr(0),x-w*.44,y-h*.74+sin(t*3)*2,17*s,.95);
 else if(st.healcut&&on('healcut'))put(plusSpr(1),x-w*.44,y-h*.74+sin(t*3)*2,17*s,.95);
 if(st.reverse&&on('reverse')){const R=Math.max(16,w*.62);c.save();c.translate(x,y-2);c.scale(1,.42);c.rotate(-t*2.6);c.globalAlpha=g*.9;c.drawImage(revSpr(),-R,-R,2*R,2*R);c.restore()}
 if(st.nobuff&&on('nobuff')){const sp=chevSpr('#b79aff'),n=q>=2?1:2;for(let i=0;i<n;i++){const u=(t*.8+i*.5)%1;put(sp,x+(i?1:-1)*w*.42,y-h*.78+u*h*.36,12*s,sin(u*PI))}}
 if(st.breakBlock&&on('breakBlock'))put(crackSpr(),x+w*.36,y-h*.46+sin(t*5),15*s,.78+.2*sin(t*6),16.4*s);
 if(st.shield&&typeof st.shield==='object'){let t0=SHW.get(st.shield);if(t0===undefined){t0=t;SHW.set(st.shield,t0)}const a=(t-t0)/.75;if(a>=0&&a<1){c.globalAlpha=g;shieldB(c,x,y-h*.5,w*.72*(1+.14*a),h*.62*(1+.1*a),'#8fd8ff',(1-a)*.85,t)}}
 }finally{c.globalAlpha=g;c.imageSmoothingEnabled=sm}}
function zzz(c,x,y,t,s,q){const sp=zSpr(),g=c.globalAlpha,n=q>=2?2:3;s=s||1;for(let i=0;i<n;i++){const u=(t*.5+i/n)%1,z=(9+11*u)*s;c.globalAlpha=g*Math.pow(sin(u*PI),.7);c.drawImage(sp,x+u*16*s+sin(u*6+i)*2-z/2,y-2-u*28*s-z/2,z,z)}c.globalAlpha=g;return true}
function shieldB(c,x,y,rx,ry,C,a,t){if(!(rx>1)||!(a>.01))return true;C=hex(C);const g=c.globalAlpha,A=cl(a);c.globalAlpha=g*A;c.drawImage(bubSpr(C),x-rx/.93,y-ry/.93,2*rx/.93,2*ry/.93);const w=t*2.2,z=7+2*sin(t*5);c.globalAlpha=g*A*.9;c.drawImage(flareSpr(C),x+cos(w)*rx-z,y+sin(w)*ry-z,2*z,2*z);c.globalAlpha=g;return true}
function warn(d,p){let a={x:124,y:202},all={sh:'all',safe:[],x:0,y:0,w:640,h:360},circle={sh:'c',x:391,y:202,r:108},o=d.j?(d.mode==='hourglass'?{...circle,r:150}:d.mode==='flank'?{...a,sh:'f',a:0,r:735,sp:PI/2}:all):d.shape==='圈'?circle:d.shape==='環'?{...all,safe:[{...a,r:115}]}:d.shape==='扇'?{...a,sh:'f',a:0,sp:.82,r:360}:{...a,sh:'r',len:530,w:108,a:0};return {...o,dur:1,t:p,col:d.j?'r':'o',danger:true}}
function modern(c,d,p,opt){
let k=d.k,low=!!(opt.low||window.mzLite),off=!!(opt.off||window.OP_FXOFF||window._mzFxOff),q=off?.14:low?.43:1,r=rand,ink='#241935',white='#fffde2',color=realm?['#ffd34f','#5ee6cf','#ffa449','#ab8aff','#fc5388','#acc451','#ff6a23','#ff482f','#9270fd','#4bcfff','#92e7ff','#64d9ff','#f6b62c','#97e745'][d.i]:palette[keysFx.indexOf(k)],x=320,y=202;
c.save();c.lineCap='round';c.lineJoin='round';
function fill(C,a){c.fillStyle=C;c.globalAlpha=cl(a)*fade;c.fill()}
function stroke(C,w,a){c.strokeStyle=C;c.globalAlpha=cl(a)*fade;c.lineWidth=w;c.stroke()}
function path(A){c.beginPath();for(let j=0;j<A.length;j+=2)c.lineTo(A[j],A[j+1])}
function beam(A,C,w,a=1){path(A);stroke(C,w,a)}
function ellipse(X,Y,R,H,C,a,w=0,s=0,e=tau){c.beginPath();c.ellipse(X,Y,Math.abs(R),Math.abs(H),0,s,e);w?stroke(C,w,a):fill(C,a)}
function glow(X,Y,R,C,a=1,H=R,smoke=false){if(R<.4||a<=0)return;const A=cl(a*(smoke?.88:.64))*fade;if(!(A>0))return;const s=gspr(C+'|g',[[0,C+'bf'],[.3,C+'63'],[.7,C+'16'],[1,C+'00']]),o=c.globalCompositeOperation;if(!smoke)c.globalCompositeOperation='lighter';gdraw(c,s,X,Y,R,Math.abs(H),A);c.globalCompositeOperation=o}
function star(X,Y,S,C,a){glow(X,Y,S*2,C,a*.6);path([X,Y-S*1.6,X+S*.22,Y-S*.19,X+S,Y,X+S*.2,Y+S*.17,X,Y+S*1.6,X-S*.2,Y+S*.2,X-S,Y,X-S*.22,Y-S*.18]);fill(white,a*.81)}
function rock(X,Y,S,a,v){c.save();c.translate(X,Y);c.rotate(v);path([-S,0,-S*.6,-S*.7,S*.55,-S,S,S*.25,S*.4,S,-S*.6,S*.7]);fill('#583331',a);path([-S,0,-S*.6,-S*.7,S*.55,-S,S*.14,0]);fill('#ffe19a',a);path([S*.14,0,S*.55,-S,S,S*.25,S*.4,S]);fill('#b56739',a);c.restore()}
function debris(X,Y,R,C,t,n=46,stone=false){for(let j=0;j<Math.ceil(q*n);j++){let a=r(j+29)*tau,u=cl((t-r(j+13)*.19)/(.49+.47*r(j+5))),l=R*(.3+r(j+3))*(1-(1-u)**2),dx=cos(a)*l,dy=sin(a)*l*.42,h=(26+108*r(j+18))*4*u*(1-u),s=.8+r(j+9)*3.4,b=Math.min(1,u*15)*(1-u**3),xx=X+dx,yy=Y+dy-h;if(!b)continue;if(stone&&j%3===0){ellipse(xx,Y+dy,s*2,s*.6,ink,b*.46);rock(xx,yy,s*2.4,b,j+u*7)}else if(j%4===1)star(xx,yy,s,C,b);else{taper([xx-dx*.09,yy+7-15*u,xx,yy],C,s,b*.7);ellipse(xx,yy,s*.53,s*.53,white,b)}}}
function ring(X,Y,R,C,a=1,h=.49){glow(X,Y,R*1.22,C,a*.17,R*h*1.22);const A=cl(a)*fade;if(R>1&&A>.01){const W=R/.865;c.globalAlpha=A;c.drawImage(ringSpr(hex(C)),X-W,Y-W*h,2*W,2*W*h)}}   /* ★ 12-23 原本三條細橢圓線→預先畫好的柔光環(含亮芯、星點) */
function scar(X,Y,R,C,t){for(let j=0;j<9;j++){let a=j*2.4,A=[X,Y];for(let b=1;b<6;b++){let l=R*b*.2*(.5+r(j)*.6)*cl(t*6),v=a+r(j*8+b)*.42;A.push(X+cos(v)*l,Y+sin(v)*l*.5)}beam(A,ink,4,.77);beam(A,C,1.6,.9-t*.8)}}
let fade=cl((1-p)*3.5);if(p<0)fade=1;
function taper(A,C,w,a){
let N=A.length-2,X=A[N],Y=A[N+1],x=A[0],y=A[1];if(Math.hypot(X-x,Y-y)<.2)return;
let g=c.createLinearGradient(x,y,X,Y);g.addColorStop(0,'transparent');g.addColorStop(.36,C+'57');g.addColorStop(1,C);let L=[],B=[];
for(let j=0;j<=N;j+=2){let f=Math.max(0,j-2),b=Math.min(N,j+2),r=Math.atan2(A[b+1]-A[f+1],A[b]-A[f]),h=w*.5*(j/N)**.91;L.push(A[j]-sin(r)*h,A[j+1]+cos(r)*h);B.unshift(A[j]+sin(r)*h,A[j+1]-cos(r)*h)}
path(L.concat(B));fill(g,a)}
function prism(X,Y,H,R,T){
if(H<1)return;
let rise=cl(H/34),top=[],base=[];R*=.4+.6*rise;
for(let m=0;m<5;m++){let a=1.57+m*tau/5+.22;top.push([X+cos(a)*R,Y-H+sin(a)*R*.51]);base.push([X+cos(a)*R*.86,Y+sin(a)*R*.38])}
let poly=(A,F,alpha)=>{path(A.flat());c.closePath();fill(F,alpha);stroke('#c4f5ff',.7,alpha*.58)};
ellipse(X+H*.12,Y+4,R*1.56,R*.44,ink,.42);ellipse(X,Y+1,R*1.08,R*.43,ink,.77);glow(X,Y,R*1.7,T,.39,R*.65);
for(let m of [2,3,1,4,0]){let n=(m+1)%5,P=top[m],Q=top[n],B=base[m],D=base[n],g=c.createLinearGradient(X,Y-H,X,Y);g.addColorStop(0,['#bcefff','#d6feff','#4574bf','#4563aa','#3885d9'][m]);g.addColorStop(.4,['#419dc6','#7ddeeb','#265593','#3e69ab','#263987'][m]);g.addColorStop(.77,T);g.addColorStop(1,'#205392');poly([P,Q,D,B],g,m===2||m===3?.29:.78);
if(m===0||m===4){let mid=[P[0]*.67+B[0]*.33,P[1]*.67+B[1]*.33];poly([Q,mid,[D[0],D[1]-H*.16]],'#dbffff',.36);beam([...P,...B],'#dbffff',1.15,.81);beam([B[0],Y-H*.22,Q[0],Y-H*.49],white,1.3,.79)}}
poly(top,'#baf6ff',.95);poly(top.map(([x,y])=>[X+(x-X)*.66,Y-H+(y-Y+H)*.66]),'#5ac5e8',.87);beam([...top[1],...top[2],...top[3]],white,1.7,1);star(...top[1],4,T,.82);for(let m=0;m<4;m++){let x=X+(m-1.5)*R*.65,y=Y+R*.32+sin(m)*3;poly([[x-5,y],[x+1,y-6],[x+6,y+1]],m%2?'#67cfe8':'#dcffff',.71)}}
function basic(K,X,Y,R,C,t){let u=cl(t),v=1-(1-u)**3,flash=cl(1-u*2.9),hard=['shield','brk'].includes(K);
if(K==='breath'||K==='line'){let fire=K==='breath',head=96+435*cl(u*2.65);for(let j=0;j<Math.ceil(49*q);j++){let f=j/Math.ceil(49*q),xx=98+f*431,b=cl((u-f*.36)*9),yy=Y+sin(f*25)*4+r(j)*13;if(!b)continue;if(fire)glow(xx,yy,38,ink,.67*b,16,true);glow(xx,yy,32,C,.48*b,9);if(fire){yy+=sin(j*6.72)*9;let h=(18+74*r(j+6))*(.39+f*.72)*b*(.69+.3*sin(26*u+j));glow(xx,yy-h,29,'#503844',.45*b,36,true);path([xx-11,yy]);c.bezierCurveTo(xx-24,yy-h*.46,xx+17,yy-h*.56,xx+20*sin(u*22+j),yy-h);c.quadraticCurveTo(xx+24,yy-h*.46,xx+12,yy);fill(j%2?'#ff7317':'#ff3415',.62*b);glow(xx,yy-h*.28,19,'#ffb32a',b*.58,24);star(xx+sin(j)*11,yy-h-34*r(j)*u,2+r(j)*2,'#ffaa15',b)}}let end=cl((.68-u)*6);for(let j=0;j<5;j++){let A=[];for(let l=0;l<22;l++)A.push(96+(head-96)*l/21,Y-15+sin(l*.42+j+u*10)*(j+3)+(fire?(j-2)*l*.48:0));taper(A,j===4&&!fire?white:fire?[C,"#ffb51b",white,"#ffdb59",C][j]:C,fire?j===2?5:10:j===4?4:17,end*(fire?.36:.85))}glow(head,Y-14,56,C,end);debris(head,Y,66,C,u,30);return}
if(K==='arrows'){for(let j=0;j<Math.ceil(12*q);j++){let a=2.4*j,xx=X+cos(a)*Math.sqrt(j)*39,yy=Y+sin(a)*Math.sqrt(j)*19,z=cl((u-.032*j)*4.8),l=cl((u-.032*j-.21)*3);if(!z)continue;let ax=xx+78*(1-z),ay=yy-217*(1-z);if(z<1){for(let w of [12,5,2])taper([ax+33,ay-96,ax,ay],w===2?white:C,w,w===12?.24:.95);path([ax,ay+8,ax-4,ay-13,ax+3,ay-8,ax+12,ay-8]);fill(white,1);path([ax,ay+8,ax+3,ay-8,ax+12,ay-8]);fill('#278b75',.93);ellipse(xx,yy,9,2,ink,.4)}else{ellipse(xx,yy,15,4,ink,.55);beam([xx-10,yy+1,xx,yy,xx+8,yy-4],C,1.4,.67*(1-l));ring(xx,yy,4+l*29,C,1-l);star(xx,yy,19*(1-l),C,1-l)}}debris(X,Y,R,C,cl((u-.18)*1.3),30);return}
if(K==='brk'){scar(X,Y,62,C,u);debris(X,Y,81,C,u,34,true);glow(X,Y,62,C,1-u,24);return}if(K==='mdie'){u=cl((u-.27)*1.4);if(!u)return;v=1-(1-u)**3}
if(K==='elAdv'){   /* ★ 12-23 屬性剋制：原本一圈尖錐＋橢圓→元素色星芒＋旋光＋元素符號 */
 const pk=sin(u*PI);glow(X,Y,R*1.1,C,flash*1.2,R*.76);glow(X,Y,R*.5,white,flash,R*.36);ring(X,Y,R*(.22+.8*v),C,(1-u)*.95,.62);
 for(let j=0;j<8;j++){let a=j*tau/8+.3,A=[];for(let l=0;l<=6;l++){let z=l/6,d=R*(.14+(.22+.78*v)*z),w=a+.95*v*z*z;A.push(X+cos(w)*d,Y+sin(w)*d*.66-10*v*z)}taper(A,j%2?white:C,j%2?4:9,(1-u)*.9)}
 for(let j=0;j<Math.ceil(12*q);j++){let a=j*2.4,d=R*(.3+.8*v)*(.5+r(j)*.6);star(X+cos(a)*d,Y+sin(a)*d*.6-22*u*r(j+2),1.6+r(j+5)*2.6,C,pk)}
 sym(c,opt.el,X,Y-4,u,fade,R*.5);return}
if(K==='cut'){ellipse(X,Y,R*v,R*v*.53,C,.21*(1-u));ellipse(X,Y,R*v,R*v*.53,ink,.7,4)}if(hard)scar(X,Y,R,C,u);
if(hard||K==='poof'||K==='mdie'||K==='elReact')for(let j=0;j<Math.ceil(18*q);j++){let a=j*2.4,xx=X+cos(a)*R*v*.83,yy=Y+sin(a)*R*v*.39-u*(16+r(j)*39);glow(xx,yy,18+u*36,hard?'#eab16b':K==='elReact'?'#d3edfa':K==='poof'?tone(hex(C),.45):'#9989bd',.58*sin(u*PI),27,true)}
if(K!=='poof'&&K!=='mdie'){ring(X,Y,R*(.13+.96*v),C,1-u*.64);ring(X,Y,R*(.12+.64*v),C,.57);glow(X,Y,78,C,flash,55);star(X,Y,42*flash,C,flash)}
if(K==='cut'||K==='elReact'||K==='burst'){for(let j=0;j<2;j++){let a=u*7+j*PI,B=j&&K==='elReact'?'#75efff':C;for(let l=0;l<32;l++){let z=l/32,L=R*(.64+.44*v),s=a+z*2.68;ellipse(X,Y-22,L,L*.58,B,z*.36,22*z,s,s+.12);ellipse(X,Y-22,L,L*.58,z>.64?white:B,.9,6*z+.5,s,s+.12)}star(X+cos(a+2.68)*R*v,Y-22+sin(a+2.68)*R*v*.58,10,B,1)}}
if(K==='area')for(let j=0;j<10;j++){let a=j*tau/10+u*.6,xx=X+cos(a)*R*v,yy=Y+sin(a)*R*v*.46,pk=sin(u*PI),s=pk*(18+r(j)*36);glow(xx,yy-s*.45,8+r(j+4)*5,C,.95*pk,s*.62);glow(xx,yy-s*.5,3.2,white,.85*pk,s*.5);star(xx,yy-s-4,2+r(j)*2.4,C,pk)}   /* ★ 12-23 原本一圈尖錐＋黑橢圓影→柔光柱＋星點 */
debris(X,Y,R,C,u,hard?60:42,hard)}
try{if(off){if(p>=0)lite(c,k==='area'||k==='line'||k==='poof'||k==='burst'?k:'ring',p,{x:k==='line'?98:x,y,r:opt.R||60,len:431,C:opt.C||color});return}
if(!realm){basic(k,x,y,opt.R||(k==='poof'?71:k==='cut'?145:k==='burst'?151:k==='mdie'?69:k==='elAdv'?58:112),opt.C||color,p);return}

}finally{c.restore()}}
const keysFx=['ring','poof','line','area','burst','mdie','elReact','elAdv','brk','breath','arrows','cut','shield'];
function trail(c,k,t,low){
if(t<=0||t>=1||k==='burn'||k==='arrows'||k==='mdie'&&t<.28)return;
let line=k==='line'||k==='breath',dust=['poof','brk','shield','mdie'].includes(k),z=k==='mdie'?(t-.28)/.72:t,C=palette[keysFx.indexOf(k)];c.save();c.lineCap='round';
for(let i=0;i<(low?5:15);i++){let a=i*2.4,r=rand(i+2),v=cl((z-.14*r)/(.65+r*.42)),f=sin(v*PI);if(f<.001)continue;
let L=(.42+r*.8)*(42+v*84),x=320+cos(a+v*.26)*L,y=202+sin(a+v*.26)*L*.5;
if(line){x=100+cl(z*2.65)*r*430;y=204+sin(a)*15-26*v}
c.globalAlpha=.46*f;c.strokeStyle=i%3?C:'#fff4cb';c.lineWidth=.9+r*1.1;c.beginPath();
if(dust){c.moveTo(x,y);c.quadraticCurveTo(x+5,y-3,x+7,y-10*v)}else if(line){c.moveTo(x,y);c.lineTo(x+6+r*15,y-2)}else c.ellipse(320,202,L,L*.5,0,a+v*.26,a+v*.26+.09+r*.16);
c.stroke()}c.restore()}
window.Area1220={draw(c,k,p,opt){opt=opt||{};modern(c,{k},p,opt);if(!opt.off&&!window.OP_FXOFF&&!window._mzFxOff)trail(c,k,p,opt.low||window.mzLite)},keys:keysFx,lite,hex,pal,tone,slash,spark,brk,ui,guard,dust,stx,zzz,
 /* 無敵／護盾泡泡：透明球殼＋亮邊＋高光，外加一顆繞著轉的星芒 */
 shield(c,x,y,rx,ry,C,a,t){if(!(rx>1)||!(a>.01))return true;C=hex(C);const g=c.globalAlpha,A=cl(a);c.globalAlpha=g*A;c.drawImage(bubSpr(C),x-rx/.93,y-ry/.93,2*rx/.93,2*ry/.93);const w=t*2.2,z=7+2*sin(t*5);c.globalAlpha=g*A*.9;c.drawImage(flareSpr(C),x+cos(w)*rx-z,y+sin(w)*ry-z,2*z,2*z);c.globalAlpha=g;return true},
 /* 地上的黏液／毒沼：不規則水窪貼圖＋輕微晃動＋反光 */
 pool(c,x,y,rx,ry,C,D,a,t){if(!(rx>1)||!(a>.01))return true;const s=poolSpr(hex(C),hex(D)),g=c.globalAlpha,A=cl(a),sx=rx/.86*(1+.03*sin(t*2.1)),sy=ry/.86*(1+.03*cos(t*1.7));c.globalAlpha=g*A;c.drawImage(s,x-sx,y-sy,2*sx,2*sy);const fl=flareSpr('#ffffff');for(let i=0;i<3;i++){const u=(t*.45+i*.37)%1,z=5+6*sin(u*PI),w=i*2.2+1;c.globalAlpha=g*A*sin(u*PI)*.8;c.drawImage(fl,x+cos(w)*rx*.45-z,y+sin(w)*ry*.4-z,2*z,2*z)}c.globalAlpha=g;return true},
 /* 柔光邊界(戰鬥區外框)與出口光門：(x0,y0)→(x1,y1)，光門的光往行進方向右手邊(畫面座標)延伸 */
 edge(c,x0,y0,x1,y1,C,th,a,ph){C=hex(C);return seg(c,edgeSpr(C),x0,y0,x1,y1,-th/2,th,a,C,ph)},
 gate(c,x0,y0,x1,y1,C,dep,a,ph){C=hex(C);return seg(c,gateSpr(C),x0,y0,x1,y1,-dep*.17,dep,a,C,ph)},ringAt(c,x,y,R,h,C,a){if(!(R>1))return false;const W=R/.865,g=c.globalAlpha;c.globalAlpha=g*cl(a==null?1:a);c.drawImage(ringSpr(hex(C)),x-W,y-W*h,2*W,2*W*h);c.globalAlpha=g;return true},spr:{ring:ringSpr,disc:discSpr,beam:beamSpr,puff:puffSpr,flare:flareSpr,shard:shardSpr},sym};
})();
