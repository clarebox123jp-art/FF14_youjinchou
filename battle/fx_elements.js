/* fx_elements.js — 元素特效共用模組（老師 12-11「迷宮的攻擊特效，追加各種屬性元素的特色和常見表現」）
 * 不綁任何遊戲變數：只吃畫布 ctx、世界座標、狀態物件、品質等級。迷宮(canvas)直接畫；答題對戰／荒島(DOM)之後疊一張透明 canvas 再呼叫同一套。
 * API
 *   FXE.setQ(q)                       品質 0 全效果／1 省電／2 最省（同迷宮 MZQ）
 *   FXE.hit(el,x,y,opt)               命中特效(一次性粒子)：el = thunder/fire/ice(第一批)、water/grass/earth/wind/light/dark(第二批)；不認得的回傳 false 讓呼叫端用原本的火花
 *   FXE.chain(pts,opt)                閃電鏈：pts=[{x,y},...] 依序每段延遲 opt.gap(預設 .08 秒) 畫鋸齒閃電
 *   FXE.status(ctx,st,b,t)            持續狀態畫在身上：st 狀態物件(burn/slow/freeze/para/wet/poison/root/stun/blind/vuln/magic)、b={x,y(腳底),h(身高),w(寬),top(頭頂離腳底 px) 可省略}、t 秒
 *   FXE.step(dt) / FXE.draw(ctx)      粒子更新／繪製（自己管上限）
 *   FXE.clear()                       清空
 */
(function(){
 const CAP=[240,120,50],CHN=[6,4,3];let Q=0;const P=[],C=[];
 // Fixed 256 x 256 atlas. Bake light falloff and material facets only once.
 const tiles={fire:0,water:1,ice:2,thunder:3,wind:4,grass:5,earth:6,light:7,dark:8,star:9,mist:10,flare:11,sky:12,ember:13,bolt:14,shade:15}
 let sheet
 function bake(){
  const a=document.createElement('canvas');a.width=a.height=256
  const g=a.getContext('2d')
  function tile(name){const i=tiles[name];g.setTransform(1,0,0,1,32+64*(i%4),32+64*(i>>2))}
  function halo(c,m=.65){
   const h=g.createRadialGradient(0,0,0,0,0,31)
   h.addColorStop(0,'rgba('+c+',1)');h.addColorStop(.28,'rgba('+c+','+m+')')
   h.addColorStop(.62,'rgba('+c+','+m*.32+')');h.addColorStop(1,'rgba('+c+',0)')
   g.fillStyle=h;g.fillRect(-31,-31,62,62)
  }
  function poly(color,...v){
   g.fillStyle=color;g.beginPath();g.moveTo(v[0],v[1])
   for(let i=2;i<v.length;i+=2)g.lineTo(v[i],v[i+1])
   g.closePath();g.fill()
  }
  function oval(color,x,y,w,h){
   g.fillStyle=color;g.beginPath();g.ellipse(x,y,w,h,0,0,7);g.fill()
  }
  function star(rgb,w,h){
   halo(rgb);poly('#fffef6',0,-h,3,-3,w,0,3,3,0,h,-3,3,-w,0,-3,-3)
  }
  tile('light');star('255,193,51',25,30)
  tile('star');star('255,222,138',23,20)
  tile('sky');star('121,163,255',18,28)
  tile('mist');halo('200,243,255')
  tile('flare');halo('255,197,68',.8)
  tile('shade');halo('66,23,115')
  tile('dark');halo('142,62,245');oval('#361960',0,0,13,13);oval('#c595ff',-6,-6,4,3)
  tile('ember');halo('255,87,10',.85);oval('#ffb121',0,0,11,16);oval('#fff9cf',0,1,6,10)
  tile('fire');halo('255,75,5')
  const flameColor=g.createLinearGradient(0,-30,0,22)
  flameColor.addColorStop(0,'#ff4117aa');flameColor.addColorStop(.52,'#ff8212');flameColor.addColorStop(.88,'#ffdf49');flameColor.addColorStop(1,'#ff882900')
  g.fillStyle=flameColor;g.beginPath();g.moveTo(-3,23);g.bezierCurveTo(-24,14,-9,0,-15,-10);g.lineTo(-7,-4)
  g.bezierCurveTo(-8,-18,6,-20,2,-30);g.bezierCurveTo(18,-14,4,-11,13,-3);g.quadraticCurveTo(24,15,-3,23);g.fill()
  g.fillStyle='#fffbd8';g.beginPath();g.moveTo(0,-12);g.bezierCurveTo(3,0,16,7,0,19);g.quadraticCurveTo(-12,13,0,-12);g.fill()
  tile('thunder');halo('129,113,255')
  poly('#ffda54',-18,-27,11,-4,3,1,19,26,-12,3,-4,-2)
  poly('#fff',-15,-23,6,-4,-2,1,15,22,-7,3,1,-2)
  tile('bolt');halo('163,139,255');oval('#fff5ac',0,0,9,9)
  tile('water')
  const d=g.createRadialGradient(-4,-6,1,0,0,23)
  d.addColorStop(0,'#b4faff55');d.addColorStop(.68,'#1889f59c');d.addColorStop(.91,'#73edffed');d.addColorStop(1,'#f4ffff')
  oval(d,0,0,23,23);oval('#fff',-8,-10,6,4);oval('#e6ffff',8,13,4,2)
  tile('ice');poly('#b8eeffb0',0,-30,16,-2,1,30,-15,3)
  poly('#edffff',0,-30,-2,2,-15,3);poly('#61b2efd9',-2,2,16,-2,1,30)
  poly('#ffffff',0,-30,16,-2,11,-5);poly('#cdfaff',-15,3,1,30,-4,6)
  tile('earth');poly('#563846',-27,10,-18,-18,6,-26,24,-11,27,12,7,25,-19,21)
  poly('#b57548',-27,10,-18,-18,5,-5,7,22,-18,19)
  poly('#ffdb93',-18,-18,6,-26,24,-11,5,-5);poly('#875139',5,-5,24,-11,27,12,7,22)
  poly('#f8b869',-27,10,-18,-18,-14,-16)
  tile('grass');g.fillStyle='#45b758';g.beginPath();g.moveTo(-28,10);g.quadraticCurveTo(-16,-18,29,-12);g.quadraticCurveTo(10,20,-28,10);g.fill()
  g.fillStyle='#c0f46d';g.beginPath();g.moveTo(-28,10);g.quadraticCurveTo(-16,-18,29,-12);g.quadraticCurveTo(-5,-4,-28,10);g.fill()
  poly('#fff6a1',-26,10,-6,-2,19,-9)
  tile('wind');g.fillStyle='#adffdfcc';g.beginPath();g.moveTo(-30,12);g.bezierCurveTo(3,10,27,-25,30,-7);g.quadraticCurveTo(14,11,-30,12);g.fill()
  poly('#fff',-16,10,26,-12,21,-4)
  sheet=a
 }
 function stamp(ctx,name,x,y,w,h=w){
  if(!sheet)bake()
  const i=tiles[name]??tiles.light
  ctx.drawImage(sheet,(i%4)*64,(i>>2)*64,64,64,x-w*.5,y-h*.5,w,h)
 }
 const rnd=(a,b)=>a+Math.random()*(b-a);
 function add(o){if(P.length>=CAP[Q])P.shift();P.push(o)}
 /* 地面裂痕（使用者 2026-12-29：「線條的外面末端要尖銳並出現更多分岔裂痕做得更自然」）。所有裂地都用這一支：這裡的土系命中、fsfx.js 的全螢幕地裂、fx20/mzboss.js 的巨木靈。
    每條裂縫是一片越往外越細、末端收成尖點的多邊形，沿路左右岔出小裂縫，末端再分成兩三條細紋。同一個 seed 畫出來永遠一樣。
    o：n 幾條主裂縫、len [最短, 最長]、w 中心寬度、flat 上下壓扁、deep 分岔幾層。回傳 { at(長到幾成 0~1, 寬度倍率) → Path2D, mains 主裂縫的點 } */
 function crack(seed,o){
  let s=(Math.floor(Math.abs(seed)*7919)%2147483646)+1;const R=()=>(s=s*48271%2147483647)/2147483647,F=o.flat||.42,B=[],deep=o.deep==null?2:o.deep;for(let i=0;i<4;i++)R();
  function grow(x,y,a,len,w,s0,d){
   const n=d===0?9:d===1?6:4,X=[x],Y=[y],S=[0],I=B.length;let way=a,side=R()<.5?-1:1,L=0;B.push(null);
   for(let j=1;j<=n;j++){way=a+(way-a)*.35+(j%2?1:-1)*side*(.12+R()*.42);const g=len/n*(.65+R()*.7);x+=Math.cos(way)*g;y+=Math.sin(way)*g;L+=g;X.push(x);Y.push(y);S.push(L)}
   B[I]={X:X,Y:Y.map(v=>v*F),S:S,L:L,w:w,s0:s0,d:d};
   if(d>=deep)return;
   for(let j=1;j<n;j++){if(R()>(d?.5:.66))continue;side=-side;const t=S[j]/L;grow(X[j],Y[j],a+side*(.45+R()*.6),len*(d?.42:.46)*(1-t*.55)*(.6+R()*.6),w*Math.pow(1-t,.8)*.72,s0+S[j],d+1)}
   const m=n-1,t=S[m]/L;for(const k of [-1,1])grow(X[m],Y[m],a+k*(.3+R()*.35),len*(.16+R()*.14),w*Math.pow(1-t,.8)*.8,s0+S[m],deep);
  }
  const n=o.n||6,a0=R()*6.283;for(let i=0;i<n;i++)grow(0,0,a0+(i+(R()-.5)*.6)/n*6.283,o.len[0]+(o.len[1]-o.len[0])*R(),o.w*(.75+R()*.5),0,0);
  const far=Math.max(...B.map(b=>b.s0+b.L)),done=new Map();
  function build(g,k){
   const P2=new Path2D(),lim=far*g;
   for(const b of B){
    const v=Math.min(b.L,lim-b.s0);if(v<=0)continue;const L=[],M=[];let m=0;while(m<b.S.length-1&&b.S[m+1]<v)m++;
    const N=m+1,px=[],py=[];for(let j=0;j<=m;j++){px.push(b.X[j]);py.push(b.Y[j])}
    const u=Math.min(1,(v-b.S[m])/(b.S[N]-b.S[m]));px.push(b.X[m]+(b.X[N]-b.X[m])*u);py.push(b.Y[m]+(b.Y[N]-b.Y[m])*u);
    for(let j=0;j<N;j++){const q=Math.max(0,j-1),dx=px[j+1]-px[q],dy=py[j+1]-py[q],l=Math.hypot(dx,dy)||1,h=b.w*k*Math.pow(1-b.S[j]/v,.8)/2*(j%2?1.12:.88);L.push([px[j]-dy/l*h,py[j]+dx/l*h]);M.push([px[j]+dy/l*h,py[j]-dx/l*h])}
    P2.moveTo(L[0][0],L[0][1]);for(let j=1;j<N;j++)P2.lineTo(L[j][0],L[j][1]);P2.lineTo(px[N],py[N]);for(let j=N-1;j>=0;j--)P2.lineTo(M[j][0],M[j][1]);P2.closePath();
   }
   return P2}
  return{mains:B.filter(b=>!b.d),at(g,k){k=k||1;if(g<1)return build(Math.max(0,g),k);let p=done.get(k);if(!p)done.set(k,p=build(1,k));return p}}}
 /* 尖端線條：沿著 pts（[[x,y],...]）畫一片中間粗、末端收成尖點的形狀，用 fill 填色，取代兩頭粗鈍的 stroke。w 最粗的寬度；both 兩端都尖，不給就只有最後一點是尖的 */
 function taper(pts,w,both,into){
  const P2=into||new Path2D(),n=pts.length-1,S=[0],L=[],M=[];for(let i=1;i<=n;i++)S.push(S[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));const T=S[n]||1;
  if(both&&n===1){const m=[(pts[0][0]+pts[1][0])/2,(pts[0][1]+pts[1][1])/2];return taper([pts[0],m,pts[1]],w,1,P2)}
  for(let i=0;i<=n;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(n,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,t=S[i]/T,h=w/2*(both?Math.pow(Math.sin(Math.PI*t),.7):Math.pow(1-t,.75)),nx=-(b[1]-a[1])/l*h||0,ny=(b[0]-a[0])/l*h||0;L.push([pts[i][0]+nx,pts[i][1]+ny]);M.push([pts[i][0]-nx,pts[i][1]-ny])}
  P2.moveTo(L[0][0],L[0][1]);for(let i=1;i<=n;i++)P2.lineTo(L[i][0],L[i][1]);for(let i=n-1;i>=0;i--)P2.lineTo(M[i][0],M[i][1]);P2.closePath();return P2}
 /* 小電弧：從 (x,y) 往 a 方向長 r，會折、會分岔，末端都是尖的；同一個 sd 形狀不變 */
 function spark(x,y,a,r,w,sd){const h=i=>{const s=Math.sin(sd*12.9898+i*78.233)*43758.5453;return s-Math.floor(s)},P2=new Path2D(),M=[[x,y]];let px=x,py=y;
  for(let i=1;i<=5;i++){const b=a+(i%2?1:-1)*(.35+.5*h(i)),g=r/4.4*(.75+.5*h(i+9));px+=Math.cos(b)*g;py+=Math.sin(b)*g;M.push([px,py])}taper(M,w,0,P2);
  for(const i of [2,3]){const b=a+(i%2?-1:1)*(.7+.5*h(i+20)),g=r*(.22+.16*h(i+30)),q=M[i],m=[q[0]+Math.cos(b)*g*.5,q[1]+Math.sin(b)*g*.5];taper([q,m,[m[0]+Math.cos(b+.5)*g*.5,m[1]+Math.sin(b+.5)*g*.5]],w*.55,0,P2)}return P2}
 function setQ(q){Q=Math.max(0,Math.min(2,q|0))}
 function hit(el,x,y,opt){opt=opt||{};const k=opt.big?1.5:1;
  if(el==='fire'){const n=Math.round([10,6,3][Q]*k);for(let i=0;i<n;i++){const a=rnd(0,6.283),v=rnd(60,170)*k;add({k:'em',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-60,g:-40,t:0,l:rnd(.35,.6),r:rnd(2,3.6),c:Math.random()<.5?'#ffb030':'#ff6a1a'})}
   add({k:'rg',x,y,t:0,l:.32,r0:8,r1:38*k,c:'255,130,40'});return true}
  if(el==='ice'){const n=Math.round([9,6,3][Q]*k);for(let i=0;i<n;i++){const a=rnd(0,6.283),v=rnd(70,160)*k;add({k:'sh',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-30,g:260,t:0,l:rnd(.35,.55),r:rnd(3,6),a:rnd(0,6.283),va:rnd(-8,8)})}
   add({k:'rg',x,y,t:0,l:.3,r0:6,r1:34*k,c:'190,235,255'});if(Q<2)add({k:'mist',x,y,t:0,l:.5,r:26*k});return true}
  if(el==='thunder'){const n=Math.round([7,5,3][Q]*k);for(let i=0;i<n;i++){const a=rnd(0,6.283),r=rnd(14,32)*k;add({k:'zap',x,y,a,r,t:0,l:rnd(.14,.24),sh:spark(0,0,a,r*1.25,3.6*k,Math.random()*99)})}
   add({k:'fl',x,y,t:0,l:.14,r:30*k});return true}
  /* ── 第二批：水草土風光暗 ── */
  if(el==='water'){const n=Math.round([10,6,3][Q]*k);for(let i=0;i<n;i++){const a=rnd(3.4,6.0),v=rnd(80,170)*k;add({k:'dr',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,g:420,t:0,l:rnd(.35,.55),r:rnd(2.2,3.8)})}
   add({k:'rg',x,y,t:0,l:.3,r0:6,r1:32*k,c:'110,180,255'});return true}
  if(el==='grass'){const n=Math.round([8,5,3][Q]*k);for(let i=0;i<n;i++){const a=rnd(0,6.283),v=rnd(50,130)*k;add({k:'lf',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-40,g:60,t:0,l:rnd(.45,.7),r:rnd(4,6.5),a:rnd(0,6.283),va:rnd(-9,9)})}
   add({k:'rg',x,y,t:0,l:.3,r0:6,r1:30*k,c:'120,230,90'});return true}
  if(el==='earth'){const n=Math.round([8,5,3][Q]*k);const gy=y+(opt.foot||24);for(let i=0;i<n;i++){const a=rnd(3.5,5.9),v=rnd(90,180)*k;add({k:'rk',x:x+rnd(-14,14),y:gy,vx:Math.cos(a)*v,vy:Math.sin(a)*v,g:520,t:0,l:rnd(.4,.6),r:rnd(3,5.5),a:rnd(0,6.283),va:rnd(-6,6)})}
   add({k:'ck',x,y:gy,t:0,l:.8,r:30*k,cr:crack(Math.random()*99,{n:[7,6,5][Q],len:[20*k,31*k],w:2.3*k,flat:.45,deep:[2,2,1][Q]})});return true}
  if(el==='wind'){const n=[3,2,1][Q];for(let i=0;i<n;i++)add({k:'arc',x,y:y+rnd(-10,10),t:0,l:.32,r:16+i*9,a:rnd(0,6.283),d:opt.dir||1});
   if(Q<2)for(let i=0;i<4;i++)add({k:'ln',x:x-(opt.dir||1)*rnd(10,40),y:y+rnd(-22,18),t:0,l:.25,len:rnd(18,34),d:opt.dir||1});return true}
  if(el==='light'){add({k:'cr',x,y,t:0,l:.34,r:26*k});const n=[6,4,2][Q];for(let i=0;i<n;i++){const a=rnd(0,6.283),v=rnd(40,110);add({k:'st',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,t:0,l:rnd(.35,.55),r:rnd(3,5)})}return true}
  if(el==='dark'){const n=Math.round([10,6,3][Q]*k);for(let i=0;i<n;i++){const a=rnd(0,6.283),r=rnd(26,44)*k;add({k:'in',x,y,a,r,t:0,l:rnd(.28,.4),s:rnd(3,5)})}
   if(Q<2)add({k:'sm',x,y,t:0,l:.45,r:24*k});return true}
  return false}
 function chain(pts,opt){opt=opt||{};const gap=opt.gap==null?.08:opt.gap;for(let i=0;i+1<pts.length;i++){if(C.length>=CHN[Q]*3)C.shift();C.push({a:pts[i],b:pts[i+1],d:i*gap,t:0,l:opt.life||.24,w:Math.max(1.5,(opt.w||5)-i),cl:opt.col==='fire'?['#ff8a2a','#ffe0a0']:['#9474ff','#fffacc'],al:Math.max(.45,1-i*.18),sd:Math.random()*1e4})}}
 function jag(ctx,a,b,sd,amp){const n=7,nx=-(b.y-a.y),ny=b.x-a.x,L=Math.hypot(nx,ny)||1;ctx.beginPath();ctx.moveTo(a.x,a.y);for(let i=1;i<n;i++){const t=i/n,s=Math.sin(sd+i*12.9898)*43758.5453;const j=(s-Math.floor(s)-.5)*2*amp;ctx.lineTo(a.x+(b.x-a.x)*t+nx/L*j,a.y+(b.y-a.y)*t+ny/L*j)}ctx.lineTo(b.x,b.y)}
 function step(dt){if(!P.length&&!C.length)return;const drag=Math.pow(.2,dt);for(const p of P){p.t+=dt;if(p.vx!==undefined){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=(p.g||0)*dt;p.vx*=drag}if(p.va)p.a+=p.va*dt}
  for(let i=P.length-1;i>=0;i--)if(P[i].t>=P[i].l)P.splice(i,1);
  for(const c of C)c.t+=dt;for(let i=C.length-1;i>=0;i--)if(C[i].t>=C[i].d+C[i].l)C.splice(i,1)}
 function draw(ctx){if(!P.length&&!C.length)return;ctx.save();
  for(const c of C){if(c.t<c.d)continue;const p=(c.t-c.d)/c.l,al=c.al*(1-p*p);ctx.lineCap='round';ctx.lineJoin='round';const sd=c.sd+Math.floor(c.t*18);
   if(window.MZHFX&&MZHFX.bolt&&!window._mzBoltOld){try{MZHFX.bolt(ctx,c.a,c.b,{q:Q,w:c.w,al,seed:sd%977,fire:c.cl[0]==='#ff8a2a'});continue}catch(err){}}   /* ★ 12-23 老師「不要粗糙的線條」：閃電鏈由 7 段鋸齒折線改成碎形閃電(柔光＋白芯＋分岔＋電光球，fx1223_herofx.js) */
   jag(ctx,c.a,c.b,sd,Math.min(16,4+c.w*2));
   if(Q===0){ctx.globalAlpha=al*.35;ctx.strokeStyle=c.cl[0];ctx.lineWidth=c.w*3.2;ctx.stroke()}
   ctx.globalAlpha=al;ctx.strokeStyle=Q===2?c.cl[1]:c.cl[0];ctx.lineWidth=c.w*1.15;ctx.stroke();
   if(Q<2){ctx.strokeStyle=c.cl[1];ctx.lineWidth=Math.max(1,c.w*.48);ctx.stroke()}}
  for(const p of P){const q=p.t/p.l;ctx.globalAlpha=Math.max(0,1-q);
   if(p.k==='em')stamp(ctx,'ember',p.x,p.y,p.r*(4.5-2*q),p.r*(6-3*q))
   else if(p.k==='sh'){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.a);stamp(ctx,'ice',0,0,p.r*2.8);ctx.restore()}
   else if(p.k==='rg'){ctx.strokeStyle='rgba('+p.c+','+(1-q)+')';ctx.lineWidth=4*(1-q)+1;ctx.beginPath();ctx.arc(p.x,p.y,p.r0+(p.r1-p.r0)*Math.sqrt(q),0,7);ctx.stroke()}
   else if(p.k==='mist'){ctx.globalAlpha=.45*(1-q);stamp(ctx,'mist',p.x,p.y-q*10,p.r*2*(1+q),p.r*1.45)}
   else if(p.k==='zap'){ctx.save();ctx.translate(p.x,p.y);ctx.strokeStyle='rgba(255,214,64,.55)';ctx.lineWidth=2.2;ctx.lineJoin='miter';ctx.stroke(p.sh);ctx.fillStyle='#fffee0';ctx.fill(p.sh);ctx.restore()}
   else if(p.k==='fl'){ctx.globalAlpha=.85*(1-q);stamp(ctx,'bolt',p.x,p.y,p.r*2)}
   else if(p.k==='dr')stamp(ctx,'water',p.x,p.y,p.r*2.8,p.r*(3.8-q))
   else if(p.k==='lf'||p.k==='rk'){const leaf=p.k==='lf',r=p.r*(leaf?2.7*(.34+.66*Math.min(1,q*4)):2.6);ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.a);stamp(ctx,leaf?'grass':'earth',0,0,r,leaf?r*(.78+.22*Math.sin(p.a)):r);ctx.restore()}

   else if(p.k==='ck'){const g=1-Math.pow(1-Math.min(1,q*4.5),2),D=p.cr.at(g),a=q<.45?1:1-(q-.45)/.55;ctx.save();ctx.translate(p.x,p.y+1.1);ctx.globalAlpha=a*.5;ctx.fillStyle='#ffe9c4';ctx.fill(D);ctx.translate(0,-1.1);ctx.globalAlpha=a*.95;ctx.fillStyle='#3a2213';ctx.fill(D);ctx.restore()}
   else if(p.k==='arc'){ctx.strokeStyle='rgba(210,255,230,'+(1-q)+')';ctx.lineWidth=3.5-2*q;ctx.beginPath();ctx.ellipse(p.x,p.y,p.r*(1+q),p.r*.5*(1+q),0,p.a+q*(12-5*q)*p.d,p.a+q*(12-5*q)*p.d+4.-2*q);ctx.stroke()}
   else if(p.k==='ln'){const x=p.x+p.d*q*(74-18*q);ctx.fillStyle='#eafff7';ctx.beginPath();ctx.moveTo(x,p.y-1.5);ctx.lineTo(x-p.d*p.len*(1.5-q),p.y+3);ctx.lineTo(x,p.y+1.5);ctx.fill()}
   else if(p.k==='cr')stamp(ctx,'light',p.x,p.y,p.r*(1.55+q),p.r*(1.8+q))
   else if(p.k==='st')stamp(ctx,'star',p.x,p.y,p.r*3.4)
   else if(p.k==='in'){const r=p.r*(1-q);stamp(ctx,'dark',p.x+Math.cos(p.a+q*3)*r,p.y+Math.sin(p.a+q*3)*r*.7,p.s*(4-2*q))}
   else if(p.k==='sm'){ctx.globalAlpha=.7*(1-q);stamp(ctx,'shade',p.x,p.y,p.r*(1.4+2*q))}}
  ctx.restore()}
 /* ── 持續狀態：用時間算形狀，不存粒子，數量依品質 ── */
 function flame(ctx,x,y,s,ph){const h=s*(2.4+.38*Math.sin(ph*9));stamp(ctx,'fire',x+s*.17*Math.sin(ph*5),y-h*.31,2.1*s,h)}

 const ICE=new Map();
 function status(ctx,st,b,t){if(!st)return;const w=b.w||b.h*.6,h=b.h,x=b.x,y=b.y;ctx.save();
  if(st.burn){const n=Math.min(3,st.burn.n||1),cnt=[4+n*2,2+n,1+n][Q];
   ctx.globalAlpha=.16+.04*n;ctx.fillStyle='#ff6a1a';ctx.beginPath();ctx.ellipse(x,y-h*.45,w*.5,h*.5,0,0,7);ctx.fill();ctx.globalAlpha=1;
   for(let i=0;i<cnt;i++){const u=(i*.618+.13)%1,ph=t+i*1.7,fx=x+(u-.5)*w*.85,fy=y-h*(.12+((i*.37)%1)*.62)+Math.sin(ph*3)*2;flame(ctx,fx,fy,4+n*1.4,ph)}
   if(Q<2)for(let i=0;i<3+n;i++){const ph=(t*.9+i*.31)%1,ex=x+Math.sin(i*7.1+t)*w*.4,ey=y-h*.5-ph*h*.7;ctx.globalAlpha=1-ph;ctx.fillStyle='#ffc040';ctx.beginPath();ctx.arc(ex,ey,1.8,0,7);ctx.fill()}
   ctx.globalAlpha=1}
  /* ★ 老師 12-12 九項調整：緩速＝腳下往下流的風線(不再是冰山)；冰凍＝八角冰晶；中毒泡泡縮小；暈眩＝頭上兩顆拖尾星星交叉轉；
     失明＝頭頂墨鏡；易傷＝裂開的盾牌；魔封＝頭頂白色交叉膠布。*/
  const fw=Math.max(7,w*.3),hy=y-(b.top!==undefined?b.top:h*1.1),two=st.blind&&st.magic;   /* ★ 老師 12-12 再改：墨鏡和膠布不對臉了，一律放頭頂上(b.top＝頭頂離腳底的高度 px，可省略)；兩個同時有就左右並排 */
  if(st.slow&&!st.freeze){const n=[7,5,3][Q];ctx.lineCap='round';ctx.strokeStyle='rgba(200,240,255,.35)';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(x,y,w*.6,w*.18,0,0,7);ctx.stroke();
   for(let i=0;i<n;i++){const u=(i+.5)/n,ph=(t*1.1+((i*.618)%1))%1,sx=x+(u-.5)*w*1.15+Math.sin(ph*6.28+i)*1.5,top=y-h*.46,sy=top+ph*h*.48,len=Math.max(8,h*.2);
    ctx.globalAlpha=Math.sin(ph*Math.PI)*.9;ctx.fillStyle=i%2?'#ffffff':'#aee4ff';ctx.fill(taper([[sx,sy-len*1.15],[sx+.9,sy-len*.75],[sx+1,sy-len*.4],[sx,sy]],i%2?3.4:2.6,1))}
   ctx.globalAlpha=1}
  if(st.freeze){ctx.fillStyle='rgba(235,248,255,.8)';ctx.strokeStyle='rgba(150,210,255,.9)';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(x,y,w*.62,w*.2,0,0,7);ctx.fill();ctx.stroke();
   const sp=[9,6,4][Q];for(let i=0;i<sp;i++){const u=(i+.5)/sp,sx=x+(u-.5)*w*1.1,sh=(6+((i*5.3)%1)*9)*1.4;ctx.fillStyle='rgba(240,250,255,.95)';ctx.beginPath();ctx.moveTo(sx-3.5,y+1);ctx.lineTo(sx,y-sh);ctx.lineTo(sx+3.5,y+1);ctx.closePath();ctx.fill();ctx.stroke()}
   const bw=w*1.15,bh=h*1.2,c=Math.min(bw,bh)*.28,x0=x-bw/2,x1=x+bw/2,y0=y-bh,y1=y+2;
   ctx.fillStyle='rgba(110,207,255,.29)';ctx.strokeStyle='rgba(235,250,255,.95)';ctx.lineWidth=2.5;ctx.lineJoin='miter';ctx.beginPath();ctx.moveTo(x0+c,y0);ctx.lineTo(x1-c,y0);ctx.lineTo(x1,y0+c);ctx.lineTo(x1,y1-c);ctx.lineTo(x1-c,y1);ctx.lineTo(x0+c,y1);ctx.lineTo(x0,y1-c);ctx.lineTo(x0,y0+c);ctx.closePath();ctx.fill();ctx.stroke();
   ctx.strokeStyle='rgba(255,255,255,.6)';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x0+c,y0);ctx.lineTo(x0+c*1.5,y0+c*1.4);ctx.lineTo(x0,y0+c);ctx.moveTo(x0+c*1.5,y0+c*1.4);ctx.lineTo(x0+c*1.2,y1-c*1.3);ctx.lineTo(x0,y1-c);ctx.moveTo(x0+c*1.2,y1-c*1.3);ctx.lineTo(x0+c,y1);ctx.moveTo(x1-c,y0);ctx.lineTo(x1-c*1.3,y0+c*1.2);ctx.lineTo(x1,y0+c);ctx.stroke();
   ctx.fillStyle='rgba(255,255,255,.85)';ctx.fill(taper([[x-bw*.22,y-bh*.83],[x-bw*.03,y-bh*.6]],4,1));
   const R=Math.round(Math.min(bw,bh)*.34),ic=ICE.get(R)||(ICE.set(R,crack(R+.5,{n:3,len:[R*.7,R*1.1],w:Math.max(1.8,R*.09),flat:1.15,deep:1})),ICE.get(R));ctx.save();ctx.translate(x+bw*.16,y-bh*.42);ctx.fillStyle='rgba(245,253,255,.8)';ctx.fill(ic.at(1));ctx.restore()}
  if(st.wet){/* ★ 老師 12-28 濕身水滴與腳下水圈縮小 50% */ctx.fillStyle='rgba(90,160,255,.32)';ctx.strokeStyle='rgba(170,215,255,.8)';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(x,y,w*.3,w*.09,0,0,7);ctx.fill();ctx.stroke();
   const n=[4,3,2][Q];for(let i=0;i<n;i++){const ph=(t*1.1+i/n)%1,dx=x+(((i*.618)%1)-.5)*w*.8;ctx.globalAlpha=1-ph*.6;stamp(ctx,'water',dx,y-h*(.75-ph*ph*.7),3.5,5)}ctx.globalAlpha=1}
  if(st.poison){const n=[5,3,2][Q];for(let i=0;i<n;i++){const ph=(t*.8+i/n)%1,bx=x+Math.sin(i*5.1+t*1.5)*w*.3,by=y-h*(.55+ph*.6),r=1.4+((i*3.7)%1)*1.6+ph*1;ctx.globalAlpha=ph>.85?(1-ph)*6:1;ctx.strokeStyle='#9dff6a';ctx.lineWidth=1.3;ctx.fillStyle='rgba(90,200,60,.35)';ctx.beginPath();ctx.arc(bx,by,r,0,7);ctx.fill();ctx.stroke()}ctx.globalAlpha=1}
  if(st.root){const n=[4,3,2][Q];for(let i=0;i<n;i++){const rise=.95+.05*Math.sin(t*2.4+i),sx=x+((i+.5)/n-.5)*w*.9,sw=Math.sin(t*2+i)*2;const X0=sx,X1=sx+8+sw,X2=sx-2,Y0=y+2,Y1=y-h*.15,Y2=y-h*.36*rise,V=[];for(let j=0;j<=7;j++){const u=j/7,o=1-u;V.push([o*o*X0+2*o*u*X1+u*u*X2,o*o*Y0+2*o*u*Y1+u*u*Y2])}const vine=taper(V,5.4);for(const j of [2,3,5]){const d=j%2?1:-1,g=h*.07*(1.3-j/8);taper([V[j],[V[j][0]+d*g*.6,V[j][1]-g*.35],[V[j][0]+d*g,V[j][1]-g]],2.6,0,vine)}ctx.fillStyle='#2c6b1d';ctx.fill(vine);ctx.fillStyle='#57ab3a';ctx.fill(taper(V.map(q=>[q[0]-.5,q[1]]),2.4));stamp(ctx,'grass',sx+4+sw*.5,y-h*.17,12*rise,10*rise)}
   ctx.strokeStyle='rgba(90,200,70,.7)';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,y,w*.6,w*.18,0,0,7);ctx.stroke()}
  if(st.stun){const cy=hy-5-((st.blind||st.magic)?10:0),rx=Math.max(9,w*.42),ry=3.2;
   for(let k=0;k<2;k++){const dir=k?-1:1,tilt=k?-.5:.5,ct=Math.cos(tilt),sn=Math.sin(tilt),a0=t*5.2*dir+k*3.14;
    const pt=a=>{const px=Math.cos(a)*rx,py=Math.sin(a)*ry;return [x+px*ct-py*sn,cy+px*sn+py*ct]};
    const m=[7,5,3][Q];for(let j=m;j>=1;j--){const [qx,qy]=pt(a0-dir*j*.2);ctx.globalAlpha=.55*(1-j/(m+1));ctx.fillStyle=k?'#fff3a0':'#ffd84a';ctx.beginPath();ctx.arc(qx,qy,2.6*(1-j/(m+2)),0,7);ctx.fill()}
    const [sx,sy]=pt(a0);ctx.globalAlpha=1;ctx.fillStyle=k?'#fff3a0':'#ffd84a';ctx.strokeStyle='#b8860b';ctx.lineWidth=.8;ctx.beginPath();for(let q=0;q<10;q++){const a=q*.6283-1.5708+t*3*dir,r=q%2?2:4.6;ctx.lineTo(sx+Math.cos(a)*r,sy+Math.sin(a)*r)}ctx.closePath();ctx.fill();ctx.stroke()}
   ctx.globalAlpha=1}
  if(st.blind){const fx0=x-(two?fw*1.1:0),gy=hy,lw=fw*.52,lh=Math.max(3,fw*.36),gp=fw*.5;ctx.fillStyle='#15151c';ctx.strokeStyle='#000';ctx.lineWidth=1;
   for(const sd of [-1,1]){ctx.beginPath();if(ctx.roundRect)ctx.roundRect(fx0+sd*gp-lw,gy-lh,lw*2,lh*2,lh*.7);else ctx.rect(fx0+sd*gp-lw,gy-lh,lw*2,lh*2);ctx.fill();ctx.stroke()}
   ctx.lineWidth=1.6;ctx.strokeStyle='#15151c';ctx.beginPath();ctx.moveTo(fx0-gp+lw,gy-lh*.4);ctx.lineTo(fx0+gp-lw,gy-lh*.4);ctx.moveTo(fx0-gp-lw,gy-lh*.4);ctx.lineTo(fx0-gp-lw-fw*.25,gy-lh*.9);ctx.moveTo(fx0+gp+lw,gy-lh*.4);ctx.lineTo(fx0+gp+lw+fw*.25,gy-lh*.9);ctx.stroke();
   ctx.strokeStyle='rgba(255,255,255,.7)';ctx.lineWidth=1;for(const sd of [-1,1]){ctx.beginPath();ctx.moveTo(fx0+sd*gp-lw*.6,gy+lh*.3);ctx.lineTo(fx0+sd*gp-lw*.1,gy-lh*.5);ctx.stroke()}}
  if(st.vuln){const sz=Math.max(7,w*.3),cx=x+w*.42,cy=y-h*.42+Math.sin(t*3)*1.2,gap=1.2+Math.abs(Math.sin(t*2.2))*1.6;
   const half=sd=>{ctx.save();ctx.translate(cx+sd*gap,cy);ctx.rotate(sd*.08);ctx.beginPath();ctx.moveTo(0,-sz);ctx.lineTo(sz*.25*sd,-sz*.55);ctx.lineTo(-sz*.2*sd,-sz*.1);ctx.lineTo(sz*.22*sd,sz*.35);ctx.lineTo(0,sz*1.05);ctx.quadraticCurveTo(sd*sz*.95,sz*.5,sd*sz*.9,-sz*.7);ctx.quadraticCurveTo(sd*sz*.45,-sz*.72,0,-sz);ctx.closePath();ctx.fillStyle=sd<0?'#8fa6c4':'#6f86a6';ctx.fill();ctx.strokeStyle='#2c3a50';ctx.lineWidth=1.3;ctx.stroke();ctx.restore()};
   ctx.globalAlpha=.95;half(-1);half(1);ctx.strokeStyle='#ff5a5a';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(cx,cy-sz);ctx.lineTo(cx+sz*.25,cy-sz*.55);ctx.lineTo(cx-sz*.2,cy-sz*.1);ctx.lineTo(cx+sz*.22,cy+sz*.35);ctx.lineTo(cx,cy+sz*1.05);ctx.stroke();ctx.globalAlpha=1}
  if(st.magic){const fx0=x+(two?fw*1.3:0),my_=hy,L=Math.max(5,fw*.62),tk=Math.max(2.2,fw*.2);ctx.fillStyle='#fdfdfd';ctx.strokeStyle='#8a8f98';ctx.lineWidth=.8;
   for(const a of [.6,-.6]){ctx.save();ctx.translate(fx0,my_);ctx.rotate(a);ctx.beginPath();if(ctx.roundRect)ctx.roundRect(-L,-tk/2,L*2,tk,tk*.3);else ctx.rect(-L,-tk/2,L*2,tk);ctx.fill();ctx.stroke();ctx.restore()}}
  if(st.para){const n=[3,2,1][Q];for(let i=0;i<n;i++){const k=Math.floor(t*4)+i*17,a=(Math.sin(k*12.9)*43758.5)%1,bx=x+(a-.5)*w,by=y-h*(.25+Math.abs((Math.sin(k*7.3)*1e3)%1)*.6),z=spark(bx-6,by-6,.8+(k%3-1)*.5,19,3.2,k%97);ctx.strokeStyle='rgba(120,84,0,.55)';ctx.lineWidth=1.6;ctx.stroke(z);ctx.fillStyle='#fff15a';ctx.fill(z)}}
  ctx.restore()}
 function clear(){P.length=0;C.length=0}
 /* ── 環境特效（老師 12-12「迷宮的水池區增加荒島水區的波光視覺特效。空中增加荒島的風吹草視覺特效」）──
  *  畫法照荒島 islAmb(minigame_index.html islAmbTick)：水面十字星光用 sin^6 一閃一閃＋隨風慢慢漂；空中是白色風紋＋細草＋飄葉。
  *  不綁遊戲：glints 只吃「水格清單」，wind 只吃「畫面矩形」與可選的 ok(x,y)(回傳 false 的位置不畫，例如地圖外的黑邊)。
  *  FXE.glints(ctx,cells,S,t,opt)  cells=[[格左上x,格左上y,顆數,亂數種子],...]、S 格子邊長、t 秒；opt.wind 風力倍數(預設 1)、opt.ok(x,y) 回傳 false 的位置不畫
  *  FXE.wind(ctx,dt,t,view,opt)    view={x,y,w,h} 世界座標的畫面範圍；opt.n 顆數、opt.wind 風力、opt.ok(x,y)
  *  FXE.ambClear()                 清空風的粒子(換關卡時) */
 const hs=(a,b)=>{let h=(a*374761393+b*668265263)|0;h=(h^(h>>>13))*1274126177|0;return ((h^(h>>>16))>>>0)};
 function glints(ctx,cells,S,t,opt){if(!cells.length)return;const wind=(opt&&opt.wind)||1;ctx.save();ctx.strokeStyle='#ffffff';ctx.fillStyle='#ffffff';ctx.lineWidth=1.6;ctx.lineCap='round';
  for(const c of cells){const X=c[0],Y=c[1],n=c[2],sd=c[3]|0;for(let j=0;j<n;j++){const h=hs(sd,j+1),ph=(h%628)/100,sp=1.6+((h>>>10)%14)/10;let a=Math.sin(t*sp+ph);if(a<=.35)continue;a=a*a*a;a=a*a;
    const px=6+((h>>>4)%Math.max(1,S-12)),py=6+((h>>>14)%Math.max(1,S-12)),cx=X+(((px+t*9*wind)%S)+S)%S,cy=Y+py;if(opt&&opt.ok&&!opt.ok(cx,cy))continue;const len=(2.6+((h>>>20)%30)/10)*(.6+a)*(1+.3*(wind-1));
    ctx.globalAlpha=a*.95;ctx.beginPath();ctx.moveTo(cx-len,cy);ctx.lineTo(cx+len,cy);ctx.moveTo(cx,cy-len*.7);ctx.lineTo(cx,cy+len*.7);ctx.stroke();
    ctx.globalAlpha=a*.7;ctx.beginPath();ctx.arc(cx,cy,1.3,0,6.2832);ctx.fill()}}
  ctx.restore()}
 const A=[];
 /* ★ 12-20 老師「沙漠空中飛舞的草葉移除，只飛舞風沙」：opt.sand 時只出 黃沙風紋(wind) 和 沙粒(dust) */
 function ambNew(w,h,first,wind,sand){const r=Math.random(),t=sand?(r<.4?'wind':'dust'):r<.34?'wind':r<.6?'grass':'leaf';
  return {t,x:first?rnd(0,w):rnd(-90,-20),y:rnd(-20,h),vx:rnd(46,96)*wind*(t==='wind'?1.9:1),vy:rnd(6,22)*wind,ph:rnd(0,6.283),rot:rnd(0,6.283),sz:t==='wind'?rnd(34,64)*(sand?1.5:1):t==='dust'?rnd(1.2,2.8):t==='grass'?rnd(7,12):rnd(6,10),sand:!!sand,life:0,ttl:t==='wind'?rnd(1.1,2):rnd(5,9)}}
 function fxBlade(c,L,W,bend,ph){const h=L/2,b=bend;c.beginPath();c.moveTo(-h,0);c.bezierCurveTo(-h*.4,-W*1.1-b*.4,h*.35,-W*.7-b,h,-b*1.15);c.bezierCurveTo(h*.4,-W*.15-b*.8,-h*.35,W*.55-b*.2,-h,0);c.closePath();const g=c.createLinearGradient(-h,0,h,0);g.addColorStop(0,'#4f8f2e');g.addColorStop(.55,'#86c44e');g.addColorStop(1,'#d6f2a0');c.fillStyle=g;c.fill();c.globalAlpha*=.55;c.strokeStyle='#eaffc8';c.lineWidth=Math.max(.5,W*.18);c.beginPath();c.moveTo(-h*.75,-W*.12);c.quadraticCurveTo(0,-W*.42-b*.55,h*.78,-b*1.05);c.stroke()}
 function wind(ctx,dt,t,view,opt){opt=opt||{};const n=Math.max(0,opt.n|0),wd=opt.wind||1,w=view.w,h=view.h;
  const sd=!!opt.sand;for(let i=0;i<A.length;i++)if(A[i].sand!==sd)A[i]=ambNew(w,h,true,wd,sd);
  while(A.length>n)A.pop();while(A.length<n)A.push(ambNew(w,h,true,wd,sd));if(!n)return;
  ctx.save();ctx.lineCap='round';
  for(let i=0;i<A.length;i++){let p=A[i];p.life+=dt;p.x+=(p.vx+Math.sin(t*1.7+p.ph)*18)*dt;p.y+=(p.vy+Math.cos(t*1.3+p.ph)*14)*dt;p.rot+=dt*(1.5+wd);
   if(p.x>w+80||p.y>h+40||p.life>p.ttl){A[i]=ambNew(w,h,false,wd,sd);continue}
   const X=view.x+p.x,Y=view.y+p.y;if(opt.ok&&!opt.ok(X,Y))continue;
   const a=Math.min(1,p.life*2,(p.ttl-p.life)*2);ctx.globalAlpha=a*(p.t==='wind'?(sd?.26:.32):p.t==='dust'?.75:.8);
   if(p.t==='dust'){ctx.fillStyle=(i&1)?'#f1d49a':'#d9b06a';ctx.beginPath();ctx.arc(X,Y,p.sz,0,6.2832);ctx.fill()}
   else if(p.t==='wind'){const r=p.sz*.62;ctx.fillStyle=sd?'#f6e2b4':'#edfffb';ctx.beginPath();ctx.moveTo(X-r,Y-r*.15);ctx.bezierCurveTo(X,Y-9*wd,X,Y+7*wd,X+r,Y+r*.15);ctx.bezierCurveTo(X,Y+13*wd,X,Y-8*wd,X-r,Y-r*.15);ctx.fill()}
   else if(p.t==='grass'){ctx.save();ctx.translate(X,Y);ctx.rotate(p.rot);fxBlade(ctx,p.sz*1.7,p.sz*.17,p.sz*.22*Math.sin(t*2.3+p.ph),p.ph);ctx.restore()}   /* ★ 老師 12-21「空中飄的草葉不可以是粗線條」：改畫兩端尖、有彎度和漸層的細草葉 */
   else{ctx.save();ctx.translate(X,Y);ctx.rotate(p.rot);stamp(ctx,'grass',0,0,p.sz*1.4,p.sz);ctx.restore()}}
  ctx.restore()}
 function ambClear(){A.length=0}
 window.FXE={stamp,crack,taper,spark,setQ,hit,chain,status,step,draw,clear,glints,wind,ambClear,blade:fxBlade,get n(){return P.length+C.length}};
})();
