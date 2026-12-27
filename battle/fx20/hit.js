(()=>{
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
const {sin,cos,PI}=Math, tau=2*PI, sat=x=>Math.min(1,Math.max(0,x)),rnd=i=>(Math.sin(i*76.43+12)*9361.53%1+1)%1, cache=new Map()
function glow(c,x,y,w,h,col,a){
 if(a<=0)return
 gdraw(c,gspr(col+'|h',[[0,col+'ff'],[.22,col+'9a'],[.6,col+'2b'],[1,col+'00']]),x,y,Math.abs(w),Math.abs(h),sat(a));c.globalAlpha=sat(a)
}
function ribbon(c,L,w,col,hot,alpha,zig=false){
 if(L<.05||w<.01)return
 const g=c.createLinearGradient(-L,0,0,0)
 g.addColorStop(0,col+'00');g.addColorStop(.38,col+'51');g.addColorStop(.8,col+'c8');g.addColorStop(1,hot)
 c.save();c.globalAlpha=sat(alpha);c.fillStyle=g
 for(let pass=0;pass<2;pass++){
 const b=w*(pass?.15:.54)
 c.beginPath();c.moveTo(-L,0)
 if(zig){c.lineTo(-L*.37,w*.96-b*.35);c.lineTo(-L*.54,-b*.54)}
 else c.quadraticCurveTo(-L*.36,-b*.33,0,-b)
 c.lineTo(0,-b);c.quadraticCurveTo(b,0,0,b)
 if(zig){c.lineTo(-L*.38,b*.55);c.lineTo(-L*.28,w*.96+b*.3)}
 else c.quadraticCurveTo(-L*.36,b*.33,-L,0)
 c.closePath();if(pass){c.fillStyle='#fffdf2';c.globalAlpha=alpha*.38;let light=c.createLinearGradient(-L,0,0,0);light.addColorStop(0,'#ffffff00');light.addColorStop(1,'#ffffff');c.fillStyle=light}
 c.fill()}
 c.restore()
}
function chip(c,el,s,rot,col,hot,shade,alpha,low){
 const p=new Path2D(),rock=el==='earth',ice=el==='ice',drop=el==='water'||el==='fire',leaf=el==='grass'
 if(rock){p.moveTo(-1.3,-.44);p.lineTo(-.4,-1.2);p.lineTo(1,-.82);p.lineTo(1.45,.32);p.lineTo(.48,.99);p.lineTo(-1,.72)}
 else if(ice||el==='thunder'){p.moveTo(-1.35,0);p.lineTo(-.26,-.86);p.lineTo(ice?3:1.8,-.08);p.lineTo(.15,1)}
 else if(leaf){p.moveTo(-1.7,0);p.quadraticCurveTo(0,-1.9,2.2,0);p.quadraticCurveTo(0,1.9,-1.7,0)}
 else if(drop){p.moveTo(-2.1,0);p.bezierCurveTo(.2,-.3,.55,-1.6,1.35,-.38);p.bezierCurveTo(1.7,1.24,.34,1.21,-2.1,0)}
 else if(el==='light'){for(let l=0;l<8;l++){let t=l*PI/4,m=l%2?.43:1.8;p.lineTo(cos(t)*m,sin(t)*m)}}
 else{p.moveTo(-2,-1.2);p.quadraticCurveTo(.5,1.1,2,-1);p.quadraticCurveTo(.5,2.4,-2,-1.2)}
 p.closePath()
 c.globalCompositeOperation='source-over';c.scale(s,s)
 const dx=sin(rot),dy=cos(rot)
 if(rock||ice||leaf||el==='water'){
 c.save();c.translate(.42*dx,.42*dy);c.fillStyle=shade;c.globalAlpha=alpha*.9;c.fill(p);c.restore()}
 let g=c.createLinearGradient(-dx,-dy,dx,dy);g.addColorStop(0,hot);g.addColorStop(.46,col);g.addColorStop(1,shade)
 c.globalAlpha=alpha;c.fillStyle=g;c.fill(p)
 if(low)return
 c.clip(p);c.beginPath();c.moveTo(-1.45,0);c.lineTo(-.22,-.25);c.lineTo(ice?3:2.2,0);c.lineTo(.28,1.1);c.closePath()
 c.fillStyle=shade;c.globalAlpha=.36*alpha;c.fill()
 c.beginPath();c.moveTo(-1.22,0);c.lineTo(-.22,-.25);c.lineTo(ice?2.7:1.7,0)
 c.lineWidth=.19;c.strokeStyle=hot;c.globalAlpha=.88*alpha;c.stroke()
 c.fillStyle='#fffef0';c.beginPath();c.ellipse(.24-dx*.44,-dy*.45,.34,.14,0,0,7);c.fill()
}

function draw(c,f,opt={}){
 let {el,k}=f,u=f.t/f.life;const PL=EL9.C[el]||f.pal;   /* ★ 12-23 無屬性也走同一套精緻畫法：f.pal={main,light,dark} */if(!(f.life>0&&u>=0&&u<1)||!PL)return false
 const off=opt.off||window.OP_FXOFF||window._mzFxOff,low=off||opt.low||window.mzLite,heavy=f.heavy||f.fin,slash=k==='slash',arc=k==='chargeArc',wave=k==='chargeWave',sweep=arc||wave||slash,shot=k==='shotImpact',v=1-u,e=1-v**3,b=heavy?1.34:1,
 col=PL.main,hot=PL.light,shade=PL.dark,white='#fffefa',r=slash?46:sweep?f.r*(.34+.66*e):0,half=wave?PI:arc?1.35:1.1,center=0,wide=wave&&f.r>200
 c.save();c.globalCompositeOperation="source-over";c.translate(f.x,f.y-(f.lift||0));c.rotate(f.a||0);if(!sweep)c.translate(0,6);c.lineCap='round'
 function stroke(color,width,alpha){c.globalAlpha=sat(alpha);c.strokeStyle=color;c.lineWidth=width;c.stroke()}
 function line(x,y,l,m){c.beginPath();c.moveTo(x,y);c.lineTo(l,m)}
 if(!sweep){c.save();c.translate(0,18);c.scale(1,.32);let w=(7+28*e)*b
 glow(c,0,0,w*1.4,w,shade,v*.67)
 if(!off){c.beginPath();c.arc(0,3,w,0,tau);stroke(shade,3*v,.41*v)}
 if(!off){for(let i=0;i<8;i++){let a=i*PI/4+.2;c.beginPath();c.arc(0,0,w,a,a+.53);stroke(col,2*v+.3,v*.65);if(heavy&&i%2){c.beginPath();c.arc(0,0,w*1.32,a+.1,a+.5);stroke(hot,1.4*v+.2,v*.5)}}}   /* ★ 12-23 重擊：拿掉像車輪的放射直線，改外圈短光弧 */
 c.restore()}
 c.globalCompositeOperation='lighter'
 if(sweep){if(!slash&&!off){c.save();c.globalCompositeOperation='source-over';c.beginPath();c.arc(sin(f.a||0)*(wide?8:3),cos(f.a||0)*(wide?8:3),r,-half,half);stroke(shade,(wide?11:5)*v,.46*v);c.restore()}
 if(!slash&&!off){c.globalCompositeOperation="source-over";c.beginPath();c.arc(0,0,r*.83,-half,half);stroke(shade,(wide?21:7)*v,v*.38);c.globalCompositeOperation="lighter"}
 for(let j=0;j<(low?1:3);j++){
 let rad=r-j*(slash?5:7),end=half+center-j*.16,st=-half+center+j*.17
 if(rad<1)continue
 if(j>0&&!wave){
 const edge=c.createLinearGradient(0,rad*sin(st),0,rad*sin(end))
 edge.addColorStop(0,col+'00');edge.addColorStop(.52,col+'76');edge.addColorStop(.9,hot);edge.addColorStop(1,hot+'00')
 c.beginPath()
 for(let side of [1,-1])for(let z=0;z<=24;z++){let t=side>0?z/24:1-z/24,ang=st+(end-st)*t,rr=rad+side*2.6*b*v*t*Math.min(1,10*(1-t));c.lineTo(cos(ang)*rr,sin(ang)*rr)}
 c.closePath();c.fillStyle=edge;c.globalAlpha=.46*v/j;c.fill();continue}
 c.beginPath();c.arc(0,0,rad,st,end)
 if(!j){
 let w=(wide?39:slash?12:17)*b*v
 for(let z=low?2:5;z>0;z--)stroke(col,w*z/(low?2:5)+.15,.046*v)
 if(slash){
 c.save();c.globalCompositeOperation='source-over';c.beginPath()
 for(let i=0;i<=24;i++){let t=i/24,a=-1.1+2.2*t;c.lineTo(cos(a)*46,sin(a)*46)}
 for(let i=24;i>=0;i--){let t=i/24,a=-1.1+2.2*t,R=46-(15*v+3)*sin(PI*t**1.35)**1.1;c.lineTo(cos(a)*R,sin(a)*R)}
 c.closePath();let blade=c.createRadialGradient(0,0,46-(15*v+3),0,0,46)
 blade.addColorStop(0,shade+'00');blade.addColorStop(.42,shade+'90');blade.addColorStop(.74,col);blade.addColorStop(1,hot)
 c.fillStyle=blade;c.globalAlpha=.67*v;c.fill();c.restore();c.beginPath();c.arc(0,0,rad,st,end)
 }}
 stroke(col,4*b*v+.2,.33*v/(j+1));stroke(white,(wide?5:1.6)*v+.1,.53*v/(j+1))
 if(!j&&!off){let a=wave?0:st+(end-st)*sat(u*3.8)
 glow(c,cos(a)*r,sin(a)*r,25,20,col,.44*v);glow(c,cos(a)*r,sin(a)*r,10,9,white,.38*v)}}
 }else{
 let w=(12+22*sat(u*9))*b*v
 glow(c,0,0,w*1.6,w*1.22,col,.38*v);glow(c,0,0,w*.39,w*.27,white,.39*v)
 if(shot&&!off){glow(c,-22*v,0,50*v,3,col,.29*v*v);ribbon(c,74*v,5*b*v,col,hot,.67*v*v)}
 c.save();for(let i=0;i<(low?2:4);i++){c.rotate(i?PI/4:-.18);glow(c,0,0,w*(i%2?.7:1.35),2.7*b,hot,.23*v*v)}c.restore()
 }
 let n=off?0:low?6:wide?68:wave?38:heavy?44:30
 for(let i=0;i<n;i++){
 let j=i+5,h=rnd(j),q=u/(.54+.46*rnd(j+22));if(q>=1)continue;let fade=(1-q)*sat((q+.018)*8)
 let a=sweep?center+half*(2*(i+h)/n-1):i*2.4+h*.45,d=(sweep?1:.84)*((sweep?0:.16)+(sweep?1:.84)*(1-(1-q)**2))*(14+39*rnd(j+8))*b,
 A=a+(el==='wind'||el==='grass'?q:0),x=cos(a)*r+cos(A)*d,y=sin(a)*r+sin(A)*d*.83,
 size=(wide?3:1)*(1.1+3*h)*(1-q)*b
 if(el==='dark'){x=cos(a)*(r+45*(1-q));y=sin(a)*(r+45*(1-q))}
 if(el==='fire')y-=q*q*26
 if(el==='water'||el==='earth')y+=q*q*38-q*12
 if(shot)x+=q*14;if(sweep&&i%4===0&&!low)glow(c,x,y,size*3,size*2,col,.23*fade);if(!sweep&&y< -9&&Math.abs(x)<13)continue
 if(i%3===0){glow(c,x,y,size*3.3,size*3.3,col,.29*fade);glow(c,x,y,size,size,white,.42*fade);continue}
 let solid=i%3===1&&['ice','earth','grass','water'].includes(el),rot=A+(i%2?q*3:0)
 if(solid&&!low){
 let foot=wave?0:slash||arc?28:18,theta=f.a||0,alt=foot-(sin(theta)*x+cos(theta)*y)
 if(alt>=-3&&alt<34){c.save();c.globalCompositeOperation='source-over'
 c.rotate(-theta);glow(c,cos(theta)*x-sin(theta)*y,foot+1,size*2.3,size*.73,'#160f1f',fade*.78*sat(1-alt/37));c.restore()}
 }
 c.save();c.translate(x,y);c.rotate(i%3===1?rot:A+(el==='dark'?PI:0))
 if(i%3===1)chip(c,el,size*(solid?1.23:1),rot+(f.a||0),col,hot,shade,.94*fade,low)
 else{c.globalCompositeOperation='source-over';ribbon(c,size*(el==='thunder'?6:4.2),size*1.18,col,hot,fade*.93,el==='thunder')}
 c.restore()
 }
 c.restore();return true
}
window.Hit1220={draw}
})()


