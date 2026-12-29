/* ★ 12-23 fx1223_herofx.js：幻境試玩版「英雄招式特效精緻化」共用模組（老師「簡陋的都改、不可放過任何一個」「不要簡陋特效、奇怪的幾何或粗糙的線條」）。
   只換畫面，不碰傷害、判定、範圍、冷卻、連線同步。全部貼圖只在第一次用到時畫一次並快取，之後每格只做 drawImage（不每格新建畫布／漸層、不用 shadowBlur）。
   對外 window.MZHFX：
     heavy(ctx,f,u,el,q)      近戰重擊的月牙衝擊波／遠程重擊落地的震波（取代細弧線、同心細線圈）
     bolt(ctx,a,b,o)          一段閃電（取代鋸齒折線）；fx_elements.js 的閃電鏈改呼叫這支
     tpl(path,el,extra)       技能動畫模板依英雄屬性換對的樣式／顏色，回傳 [新路徑, CSS 濾鏡或 '']
     fsPrep()                 全螢幕爆發演出（主遊戲共用配方）在幻境裡的修正：底色／白光／煙霧加透明度上限，細線圈改柔光震波
   q＝畫質 0 全特效／1 省電／2 最省。 */
(function(){
'use strict';
const PI=Math.PI,TAU=PI*2;
/* 九元素：主色／亮色／暗色 */
const COL={fire:['#ff7a28','#ffe08a','#b02a08'],water:['#3f9dff','#c9ecff','#1552b8'],ice:['#8fdcff','#f1fbff','#3c8fd0'],wind:['#58dca4','#e4fff2','#1d9468'],thunder:['#b08cff','#fffbd0','#6a3fe0'],
 earth:['#d49650','#ffe6a8','#8a5522'],grass:['#62cc54','#e2ff9c','#2c8a30'],light:['#ffd766','#fffbe6','#d89a18'],dark:['#a45cf0','#ecccff','#5a1ea8']};
const colOf=el=>COL[el]||COL.light;
function hexA(h,a){const n=parseInt(h.slice(1),16);return 'rgba('+(n>>16)+','+((n>>8)&255)+','+(n&255)+','+a+')'}
const SPR=new Map();
function spr(key,w,h,paint){let c=SPR.get(key);if(c)return c;c=document.createElement('canvas');c.width=w;c.height=h;try{paint(c.getContext('2d'),w,h)}catch(e){}if(SPR.size>=72)SPR.delete(SPR.keys().next().value);SPR.set(key,c);return c}
/* 柔光圓 */
function glowS(col){return spr('g'+col,128,128,g=>{const r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,hexA(col,1));r.addColorStop(.2,hexA(col,.62));r.addColorStop(.55,hexA(col,.16));r.addColorStop(1,hexA(col,0));g.fillStyle=r;g.fillRect(0,0,128,128)})}
/* 月牙刀氣：外緣亮白、往內漸層到透明，兩端收尖；外面再包一層柔光 */
function crescentS(el){const C=colOf(el);return spr('c'+el,320,320,g=>{const cx=132,cy=160,Ro=150,sp=1.28;
  const body=(k,rin)=>{g.beginPath();const N=40;for(let i=0;i<=N;i++){const a=-sp+2*sp*i/N;g.lineTo(cx+Math.cos(a)*Ro*k,cy+Math.sin(a)*Ro*k)}for(let i=N;i>=0;i--){const t=i/N,a=-sp+2*sp*t,w=Math.pow(Math.sin(PI*t),.8),r=Ro*k-(Ro*k-rin)*w;g.lineTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r)}g.closePath()};
  let gr=g.createRadialGradient(cx,cy,60,cx,cy,Ro*1.06);gr.addColorStop(0,hexA(C[0],0));gr.addColorStop(.55,hexA(C[0],.2));gr.addColorStop(.9,hexA(C[0],.5));gr.addColorStop(1,hexA(C[0],0));g.fillStyle=gr;body(1.06,52);g.fill();
  gr=g.createRadialGradient(cx,cy,74,cx,cy,Ro);gr.addColorStop(0,hexA(C[2],0));gr.addColorStop(.38,hexA(C[0],.42));gr.addColorStop(.74,hexA(C[0],.92));gr.addColorStop(.92,hexA(C[1],1));gr.addColorStop(1,'rgba(255,255,255,1)');g.fillStyle=gr;body(1,84);g.fill();
  gr=g.createRadialGradient(cx,cy,118,cx,cy,Ro);gr.addColorStop(0,'rgba(255,255,255,0)');gr.addColorStop(.8,'rgba(255,255,255,.85)');gr.addColorStop(1,'rgba(255,255,255,1)');g.fillStyle=gr;body(.995,128);g.fill()})}
/* 柔光震波圈：一圈有厚度、內側慢慢淡掉的光環 */
function ringS(col,hot){return spr('r'+col+(hot||''),256,256,g=>{const r=g.createRadialGradient(128,128,58,128,128,127);r.addColorStop(0,hexA(col,0));r.addColorStop(.52,hexA(col,.2));r.addColorStop(.8,hexA(col,.62));r.addColorStop(.9,hexA(hot||'#ffffff',.95));r.addColorStop(.955,hexA(col,.5));r.addColorStop(1,hexA(col,0));g.fillStyle=r;g.fillRect(0,0,256,256)})}
function stamp(ctx,name,x,y,w,h){const F=window.FXE;if(F&&F.stamp)F.stamp(ctx,name,x,y,w,h==null?w:h)}
const rnd=i=>{const s=Math.sin(i*127.1+311.7)*43758.5453;return s-Math.floor(s)};

/* ---- 1. 重擊：近戰＝一大片元素色月牙刀氣往前推開＋碎屑；遠程落地＝一圈貼地的柔光震波＋碎屑 ---- */
function heavy(ctx,f,u,el,q){try{
  if(!(u>=0&&u<1))return true;const C=colOf(el),arc=f.k==='chargeArc',e=1-Math.pow(1-u,3),al=u<.12?u/.12:1-Math.pow((u-.12)/.88,1.6);
  ctx.save();ctx.translate(f.x,f.y);
  if(arc){const R=f.r*(.5+.5*e),s=R/150;ctx.rotate(f.a||0);const im=crescentS(el);
   ctx.globalAlpha=.5*al;ctx.drawImage(glowS(C[0]),R*.2-R*.75,-R*.75,R*1.5,R*1.5);
   if(q<2&&u>.1){const s2=s*.78;ctx.globalAlpha=.42*al;ctx.drawImage(im,-132*s2,-160*s2,320*s2,320*s2)}
   ctx.globalAlpha=al;ctx.drawImage(im,-132*s,-160*s,320*s,320*s);
   const n=q>=2?0:q?5:11;for(let i=0;i<n;i++){const a=-1.15+2.3*(i+.5)/n+(rnd(i)-.5)*.2,d=R*(.96+.2*e*rnd(i+9)),z=(i%3?10:17)*(1-u*.6);ctx.globalAlpha=al*(.55+.45*rnd(i+3));stamp(ctx,i%4===1?'flare':el,Math.cos(a)*d,Math.sin(a)*d,z,z)}
  }else{const R=f.r*(.3+.7*e),fy=.56;
   ctx.globalAlpha=.42*al*(1-u);ctx.drawImage(glowS(C[0]),-R*.8,-R*.8*fy,R*1.6,R*1.6*fy);
   ctx.globalAlpha=al;ctx.drawImage(ringS(C[0],C[1]),-R,-R*fy,R*2,R*2*fy);
   if(q<2&&u>.18){const r2=R*.62;ctx.globalAlpha=.5*al;ctx.drawImage(ringS(C[0],C[1]),-r2,-r2*fy,r2*2,r2*2*fy)}
   const n=q>=2?0:q?6:12;for(let i=0;i<n;i++){const a=i*TAU/n+rnd(i)*.5,d=R*(.93+.1*rnd(i+5)),z=(i%3?9:15)*(1-u*.5);ctx.globalAlpha=al*(.5+.5*rnd(i+3));stamp(ctx,i%4===1?'flare':el,Math.cos(a)*d,Math.sin(a)*d*fy-u*14*rnd(i+7),z,z)}}
  ctx.restore();return true}catch(err){try{ctx.restore()}catch(e2){}return false}}

/* ---- 2. 閃電：主幹用碎形位移(每 1/18 秒換一次形狀)，外層柔光＋中層元素色＋白色細芯，旁邊長出小分岔，兩端有電光球 ---- */
const BP=new Float32Array(2*33);
function path(ax,ay,bx,by,seed,amp,n){const dx=bx-ax,dy=by-ay,L=Math.hypot(dx,dy)||1,nx=-dy/L,ny=dx/L;BP[0]=ax;BP[1]=ay;for(let i=1;i<n;i++){const t=i/n,env=Math.sin(PI*t),o=((rnd(seed+i*1.37)-.5)*2*.62+(rnd(seed*1.7+((i>>1)+3)*2.11)-.5)*2*.38)*amp*(.35+.65*env);BP[i*2]=ax+dx*t+nx*o;BP[i*2+1]=ay+dy*t+ny*o}BP[n*2]=bx;BP[n*2+1]=by;return n}
function trace(ctx,n){ctx.beginPath();ctx.moveTo(BP[0],BP[1]);for(let i=1;i<=n;i++)ctx.lineTo(BP[i*2],BP[i*2+1])}
function bolt(ctx,a,b,o){o=o||{};const q=o.q|0,w=o.w||4,al=o.al==null?1:o.al,C=o.fire?['#ff8a2a','#ffe0a0']:o.red?['#ff4050','#ffd0c8']:['#9a7bff','#fffbd8'],L=Math.hypot(b.x-a.x,b.y-a.y),seed=o.seed||1,n=Math.max(6,Math.min(q?10:16,Math.round(L/20))),amp=Math.min(22,6+L*.05)*(o.amp||1);
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';const prev=ctx.globalCompositeOperation;ctx.globalCompositeOperation='lighter';
  path(a.x,a.y,b.x,b.y,seed,amp,n);trace(ctx,n);
  if(q<2){ctx.globalAlpha=al*.2;ctx.strokeStyle=C[0];ctx.lineWidth=w*4.2;ctx.stroke()}
  ctx.globalAlpha=al*.55;ctx.strokeStyle=C[0];ctx.lineWidth=w*1.9;ctx.stroke();
  ctx.globalAlpha=al;ctx.strokeStyle=C[1];ctx.lineWidth=Math.max(1.2,w*.62);ctx.stroke();
  if(q<2){const k=q?1:3;for(let j=0;j<k;j++){const i=1+Math.floor(rnd(seed+j*5.3)*(n-2)),sx=BP[i*2],sy=BP[i*2+1],ang=Math.atan2(b.y-a.y,b.x-a.x)+(rnd(seed+j*9.1)-.5)*2.2,len=L*(.14+.16*rnd(seed+j*2.9));
    const ex=sx+Math.cos(ang)*len,ey=sy+Math.sin(ang)*len,mx=(sx+ex)/2+(rnd(seed+j*4.4)-.5)*amp,my=(sy+ey)/2+(rnd(seed+j*6.6)-.5)*amp;
    if(window.FXE&&FXE.taper){const kx=mx+Math.cos(ang+(j%2?.8:-.8))*len*.45,ky=my+Math.sin(ang+(j%2?.8:-.8))*len*.45,br=k=>FXE.taper([[mx,my],[kx,ky]],w*.7*k,0,FXE.taper([[sx,sy],[mx,my],[ex,ey]],w*1.3*k));ctx.globalAlpha=al*.45;ctx.fillStyle=C[0];ctx.fill(br(1.5));ctx.globalAlpha=al*.9;ctx.fillStyle=C[1];ctx.fill(br(.6))}
    else{ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(mx,my);ctx.lineTo(ex,ey);ctx.globalAlpha=al*.4;ctx.strokeStyle=C[0];ctx.lineWidth=w*.9;ctx.stroke();ctx.globalAlpha=al*.8;ctx.strokeStyle=C[1];ctx.lineWidth=Math.max(1,w*.3);ctx.stroke()}}
   const g0=glowS(C[0]),g1=glowS('#ffffff'),r=w*5.5;ctx.globalAlpha=al*.8;ctx.drawImage(g0,b.x-r,b.y-r,r*2,r*2);ctx.drawImage(g1,b.x-r*.45,b.y-r*.45,r*.9,r*.9);ctx.globalAlpha=al*.5;ctx.drawImage(g0,a.x-r*.7,a.y-r*.7,r*1.4,r*1.4)}
  ctx.globalCompositeOperation=prev;ctx.restore()}

/* ---- 3. 技能動畫模板依屬性換樣式 ----
   T09(白紫雷冠)原本被當成「沒有專屬命中動畫時的通用提示」，火、草、冰、暗的英雄也放雷 ⇒ 非雷屬性改放該屬性自己的命中動畫；
   T17(紫色暗柱)非暗屬性改放該屬性的命中動畫；T23(紫色減益柱，有往下箭頭)沒有別的屬性版本 ⇒ 用濾鏡換成該屬性的顏色；
   T21(封印：洋紅圈＋白色 X 線)改用去掉白色交叉線的重製圖。 */
const ELT1={fire:'T01',water:'T03',ice:'T05',wind:'T07',thunder:'T09',earth:'T11',grass:'T13',light:'T15',dark:'T17'};
/* 紫(約 285°)轉到各屬性色的濾鏡 */
const HUE={fire:'hue-rotate(95deg) saturate(1.5)',water:'hue-rotate(-70deg) saturate(1.2)',ice:'hue-rotate(-95deg) saturate(.85) brightness(1.15)',wind:'hue-rotate(-135deg) saturate(.9)',thunder:'hue-rotate(-28deg) saturate(1.1) brightness(1.1)',
 earth:'hue-rotate(110deg) saturate(.75) brightness(.95)',grass:'hue-rotate(-175deg) saturate(1.05)',light:'hue-rotate(125deg) saturate(1.25) brightness(1.2)',dark:''};
/* 個別借錯模板的招式：英雄鍵|原模板 → 改用 */
const FIXT={'phoenix|T31':'T01','sagit|T01':'T07','scorpio|T03':'T13','lava|T11':'T01'};
let T21OK=1;
function tpl(path,el,k){try{if(path.slice(0,4)!=='tpl/')return null;let t=path.slice(4),f='';const fx=FIXT[k+'|'+t];
  if(fx)t=fx;else if(t==='T09'&&el!=='thunder'&&ELT1[el])t=ELT1[el];else if(t==='T17'&&el!=='dark'&&ELT1[el])t=ELT1[el];
  else if(t==='T09')f='opacity(.86)';else if(t==='T23'&&el!=='dark')f=HUE[el]||'';else if(t==='T21'&&T21OK)t='T21_v2';
  return (t===path.slice(4)&&!f)?null:['tpl/'+t,f]}catch(e){return null}}

/* ---- 4. 全螢幕爆發演出(主遊戲共用配方 LXFS)在幻境的修正 ----
   主遊戲是回合制，演出蓋滿畫面沒關係；幻境是即時戰鬥，蓋住就看不到角色、怪和傷害數字。
   暗角／全畫面閃光／煙霧／放射光加透明度上限並縮短，細線同心圈改成有厚度的柔光震波。只在幻境這一頁生效，主遊戲不受影響。 */
function fsPrep(){const E=window.LXFS;if(!E||!E.L)return false;if(E.__mzSoft)return true;E.__mzSoft=1;
  try{if(window.LXFS_REFINE)window.LXFS_REFINE(E)}catch(e){}
  const L=E.L,o0=Object.assign({},L),W=E.W,H=E.H,ease=E.ease||(x=>x),lerp=E.lerp||((a,b,t)=>a+(b-a)*t);
  const cap=(k,fn)=>{if(typeof o0[k]==='function')L[k]=function(o,R){let p=o;try{p=Object.assign({},o);fn(p)}catch(e){p=o}return o0[k](p,R)}};
  cap('vignette',p=>{p.alpha=Math.min(.24,(p.alpha||.55)*.4)});
  cap('flash',p=>{p.alpha=Math.min(.2,(p.alpha||.6)*.36);p.dur=Math.min(p.dur||.4,.32)});
  cap('smoke',p=>{p.alpha=Math.min(.2,(p.alpha||.55)*.36);p.n=Math.min(p.n||30,16)});
  cap('rays',p=>{p.alpha=Math.min(.34,(p.alpha||.7)*.6)});
  cap('wave',p=>{if(p.alpha!=null)p.alpha=Math.min(.5,p.alpha*.7)});
  L.ring=function(o){return function(g,t){const lt=t-(o.t0||0),d=o.dur||.8;if(lt<0||lt>d)return;const u=lt/d,r=lerp(o.r0||20,o.r1||900,ease(u))*1.04,a=(o.alpha||1)*(1-u)*(u<.08?u/.08:1),fy=o.flat||1,col=/^#[0-9a-f]{6}$/i.test(o.color||'')?o.color:'#ffffff';
    g.save();g.globalCompositeOperation='lighter';g.globalAlpha=Math.min(1,a);const x=o.x!=null?o.x:W/2,y=o.y!=null?o.y:H/2;g.drawImage(ringS(col),x-r,y-r*fy,r*2,r*2*fy);g.globalAlpha=Math.min(1,a*.35);g.drawImage(glowS(col),x-r*.9,y-r*.9*fy,r*1.8,r*1.8*fy);g.restore()}};
  /* 魔法陣：原本是三圈細線＋多邊形細線。圈改成柔光震波圈＋一層底光，多邊形與符文保留但變淡變細 */
  const env=E.env||((u,a,b)=>u<0||u>1?0:Math.min(1,u/a,(1-u)/b));
  L.circle=function(o){const col=/^#[0-9a-f]{6}$/i.test(o.color||'')?o.color:'#ffffff';return function(g,t){const lt=t-(o.t0||0),d=o.dur||1.8;if(lt<0||lt>d)return;const u=lt/d,a=Math.min(1,(o.alpha||.9)*env(u,.15,.3))*((o.r||420)>600?.6:1),R0=(o.r||420)*ease(Math.min(1,u/.25)),fy=o.flat||.4,x=o.x!=null?o.x:W/2,y=o.y!=null?o.y:H/2;if(R0<2||a<=0)return;
    g.save();g.globalCompositeOperation='lighter';const rs=ringS(col);g.globalAlpha=a*.22;g.drawImage(glowS(col),x-R0,y-R0*fy,R0*2,R0*2*fy);
    g.globalAlpha=a*.9;g.drawImage(rs,x-R0*1.05,y-R0*1.05*fy,R0*2.1,R0*2.1*fy);g.globalAlpha=a*.6;g.drawImage(rs,x-R0*.55,y-R0*.55*fy,R0*1.1,R0*1.1*fy);
    g.translate(x,y);g.scale(1,fy);g.rotate(lt*(o.spin||.8));const sides=o.sides||6;
    if(sides<=12){g.globalAlpha=a*.38;g.strokeStyle=col;g.lineWidth=3;g.lineJoin='round';g.beginPath();for(let i=0;i<=sides;i++){const an=i/sides*TAU*2,px=Math.cos(an)*R0*.86,py=Math.sin(an)*R0*.86;if(i)g.lineTo(px,py);else g.moveTo(px,py)}g.stroke()}
    if(o.runes){g.globalAlpha=a*.8;g.font='bold '+(R0*.09)+'px serif';g.fillStyle='#ffffff';g.textAlign='center';g.textBaseline='middle';for(let k=0;k<16;k++){const aa=k/16*TAU;g.save();g.translate(Math.cos(aa)*R0*.93,Math.sin(aa)*R0*.93);g.rotate(aa+PI/2);g.fillText(o.runes[k%o.runes.length],0,0);g.restore()}}
    g.restore()}};
  /* 光柱：原本是幾根純色直條。改成中心亮、兩側柔邊、由天上往下漸亮的光柱貼圖，柱身有往下流動的光點；橫向光束(砲)則是砲口有光球、束身有流光 */
  const easeIn=x=>x<=0?0:x>=1?1:x*x;
  L.beam=function(o){const col=/^#[0-9a-f]{6}$/i.test(o.color||'')?o.color:'#ffffff',side=!!o.ang;return function(g,t){const lt=t-(o.t0||0),d=o.dur||1;if(lt<0||lt>d)return;
    const u=lt/d,w=(o.w||160)*(u<.15?ease(u/.15):1)*(1-(u>.6?easeIn((u-.6)/.4):0)),x=o.x!=null?o.x:W/2,top=o.top!=null?o.top:-50,bot=o.bot!=null?o.bot:H+50,len=(bot-top)*(o.grow?ease(Math.min(1,u/.2)):1),a=Math.min(1,(o.alpha||1)*(.86+.14*Math.sin(lt*40)));
    if(w<1||len<2)return;g.save();g.globalCompositeOperation='lighter';g.translate(x,top);if(o.ang)g.rotate(o.ang);
    g.globalAlpha=a*.9;g.drawImage(beamS(col,side),-w*1.25,0,w*2.5,len);
    const gw=glowS('#ffffff'),gc=glowS(col),n=5;for(let i=0;i<n;i++){const v=((lt*(side?1.9:1.3)+i/n)%1),y=len*v,s=w*(.5+.3*rnd(i+2));g.globalAlpha=a*.55*Math.sin(PI*v);g.drawImage(gw,-s*.35+(rnd(i)-.5)*w*.5,y-s*1.6,s*.7,s*3.2)}
    if(side){g.globalAlpha=a;g.drawImage(gc,-w*1.6,-w*1.6,w*3.2,w*3.2);g.drawImage(gw,-w*.8,-w*.8,w*1.6,w*1.6)}
    else{g.globalAlpha=a*.7;g.drawImage(gc,-w*2.2,len*.62,w*4.4,len*.5)}
    g.restore()}};
  return true}
/* 光柱貼圖：左右是柔邊＋亮芯；直的光柱上端淡入(像從天上照下來)，橫的光束整條一樣亮 */
function beamS(col,side){return spr('b'+col+(side?1:0),64,256,(g,w,h)=>{let r=g.createLinearGradient(0,0,w,0);r.addColorStop(0,hexA(col,0));r.addColorStop(.28,hexA(col,.28));r.addColorStop(.42,hexA(col,.8));r.addColorStop(.5,'rgba(255,255,255,1)');r.addColorStop(.58,hexA(col,.8));r.addColorStop(.72,hexA(col,.28));r.addColorStop(1,hexA(col,0));g.fillStyle=r;g.fillRect(0,0,w,h);
  if(!side){g.globalCompositeOperation='destination-in';r=g.createLinearGradient(0,0,0,h);r.addColorStop(0,'rgba(0,0,0,.12)');r.addColorStop(.45,'rgba(0,0,0,.7)');r.addColorStop(1,'rgba(0,0,0,1)');g.fillStyle=r;g.fillRect(0,0,w,h)}})}

window.MZHFX={heavy,bolt,tpl,fsPrep,glow:glowS,ring:ringS,crescent:crescentS,col:colOf,set t21(v){T21OK=v?1:0},get t21(){return T21OK},ver:'T1223hf'};
})();
