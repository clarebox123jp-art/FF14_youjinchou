/* 腳邊草葉互動：小英雄迷宮 muzha-test/grassStep.js 原樣搬來（只在這行加註）。用法見 flora.js */
// World pixels, absolute seconds. One instance per room.
(()=>{
// Static stamps packed into bounded, shared offscreen atlas pages.
const StepAtlas=(()=>{
 /* ★ 12-22 效能：圖集原本設「常讀取」放在 CPU 記憶體、每頁只有 64 格，四人戰鬥時每秒上千次沒命中→重畫＋整頁重傳顯示卡(卡頓主因)。
    改成一般畫布(顯示卡)、每頁 1536×1536＝256 格；草色也分級(見 ink)，種類變少、幾乎都命中。 */
 const pages=[],stats={hits:0,misses:0},side=96,count=256,PG=1536
 const large=new Map()
 function stamp(group,key,paint,w,h){
 if(w>96||h>96){
 const id=group+'|'+key
 if(large.has(id)){stats.hits++;return large.get(id)}
 stats.misses++
 const c=typeof document==='undefined'?new OffscreenCanvas(w,h):document.createElement('canvas')
 c.width=w;c.height=h;const g=c.getContext('2d');g.translate(w/2,h-2);paint(g)
 const item={c,x:0,y:0}
 if(large.size>=48)large.delete(large.keys().next().value)
 large.set(id,item);return item
 }
 let page=pages[group]
 if(!page){
 const c=typeof document==='undefined'?new OffscreenCanvas(PG,PG):document.createElement('canvas')
 c.width=c.height=PG;page=pages[group]={c,g:c.getContext('2d'),slots:[],keys:new Map(),pos:0}
 }
 let entry=page.keys.get(key)
 if(entry){stats.hits++;return entry}
 stats.misses++
 const k=page.pos++%count,x=k%16*side,y=(k>>4)*side,g=page.g
 if(page.slots[k])page.keys.delete(page.slots[k])
 page.slots[k]=key
 g.save();g.clearRect(x,y,side,side);g.beginPath();g.rect(x+1,y+1,w-2,h-2);g.clip();g.translate(x+w/2,y+h-2);paint(g);g.restore()
 entry={c:page.c,x,y};page.keys.set(key,entry);return entry
 }
 return {stamp,stats}
})()

function density(img,width,height,opt={}){
 const sw=opt.sw??img?.naturalWidth??img?.width,sh=opt.sh??img?.naturalHeight??img?.height
 if(![width,height,sw,sh].every(n=>Number.isFinite(n)&&n>0))throw RangeError('GrassStep.density: invalid source or world size')
 const sourceX=sw/width,sourceY=sh/height,scale=.68
 return {sourceX,sourceY,scale,sx:sourceX*scale,sy:sourceY*scale,smooth:true,quality:'low'}
}
const unit={sx:1,sy:1}
function filtering(ctx,d){if(d.smooth!=null)ctx.imageSmoothingEnabled=d.smooth;if(d.quality)ctx.imageSmoothingQuality=d.quality}
/* ★ 12-22 效能(外觀不變)：每根草原本各做一次 save→translate→transform→drawImage→restore(戰鬥中每格 200 多次)。
   改成先記住畫布目前的座標矩陣，每根草直接算好「同一個」矩陣 setTransform 後貼圖，最後一次還原；透明度與平滑設定也只設一次。 */
function bTf(ctx){const m=ctx.getTransform();return [m.a,m.b,m.c,m.d,m.e,m.f]}
function sTf(ctx,B,tx,ty,k,s){ctx.setTransform(B[0],B[1],B[0]*k+B[2]*s,B[1]*k+B[3]*s,B[0]*tx+B[2]*ty+B[4],B[1]*tx+B[3]*ty+B[5])}
window.GrassStep={density,atlasStats:StepAtlas.stats,create(sample,seed=21){
 const roots=new Map(), clamp=x=>Math.min(1,Math.max(0,x)), rnd=n=>{let x=Math.sin(n*78.233+seed)*43758.54;return x-Math.floor(x)};
 let last;
 function update(t,actors,{still=false,low=false}={}){
 const dt=Math.max(0,Math.min(.12,t-(last??t)));last=t;
 const feet=[];
 for(let a of actors){
 if(a.air||a.jump||a.fly||a.water||a.stone||a.bridge||a.surface&&a.surface!=='grass'||!sample(a.x,a.y))continue;
 for(let f of a.feet||[{x:a.x,y:a.y}])if(f.down!==false&&sample(f.x,f.y))feet.push(f);
 }
 for(let f of feet)for(let i=Math.floor(f.x/4)-6;i<=Math.floor(f.x/4)+6;i++)for(let j=Math.floor(f.y/3)-3;j<=Math.floor(f.y/3)+3;j++){
 let key=i+','+j,n=i*113+j*971;if(roots.has(key)||low&&rnd(n)>.58)continue;
 let x=i*4+rnd(n+1)*3,y=j*3+rnd(n+2)*2,c=sample(x,y);
 if(!c||rnd(n+4)<.07||Math.abs(x-f.x)>21||Math.abs(y-f.y)>7)continue;
 let [r,g,b]=c;r=Math.round(r/10)*10;g=Math.round(g/10)*10;b=Math.round(b/10)*10;let ink=(k,h)=>'rgb('+[r*k+h,g*k+h,b*k+h*.41].map(Math.round).join(',')+')';
 roots.set(key,{x,y,n,density:c.density,tall:c.tall===2?2:c.tall===1?1:0,dy:c.dy||0,d:0,v:0,opacity:0,shade:ink(.49,0),mid:ink(.84,3),sun:ink(1.04,34),side:rnd(n+3)<.5?-1:1});
 }
 let active=[];
 for(let [key,p] of roots){
 let force=0,fade=0,best=Infinity,delta=0;
 for(let f of feet){
 let dx=p.x-f.x,dy=p.y-f.y,weight=clamp((10-Math.abs(dx))/7)*clamp((4-Math.abs(dy-1))/3);
 fade=Math.max(fade,clamp((21-Math.abs(dx))/9)*clamp((7-Math.abs(dy))/4));
 const dist=dx*dx+dy*dy;
 if(weight>0&&(dist<best||dist===best&&dx<delta)){best=dist;delta=dx}
 force=Math.max(weight,force);
 }
 if(force>0){
 if(!p.lock)p.lock=Math.sign(delta)||p.side;
 p.until=t+.065;force*=p.lock
 }else if(t>=p.until)p.lock=0;
 if(still){p.d=p.v=0;p.opacity=fade}
 else {for(let k=0;k<Math.ceil(dt*120);k++){let h=dt/Math.ceil(dt*120);p.v+=((force-p.d)*620-p.v*30)*h;p.d+=p.v*h}
 p.opacity+=(fade-p.opacity)*(1-Math.exp(-dt*(fade>p.opacity?25:4)))}
 if(!fade&&p.opacity<.012){roots.delete(key);continue}
 p.wind=still?0:.48*Math.sin(t*2.4+p.x*.08+p.y*.05)+.16*Math.sin(t*4+p.n);
 if(p.tall){
 p.cap=Infinity
 for(const a of actors){
 const h=a.height>0?a.height:35;
 if(Math.abs(p.x-a.x)>(a.halfWidth??h*.5)+10||p.y+.02<a.y)continue
 const gap=p.y-p.dy-a.y+(a.dy||0)
 if(gap>22)continue
 p.cap=Math.min(p.cap,Math.max(0,gap+Math.min(a.waist??h*.34,h*.48)-.65))
 }
 }
 active.push(p)
 }
 return active.sort((a,b)=>a.y-b.y)
 }
 const palettes=new WeakMap()
 function tint(ctx,color){
 let cache=palettes.get(ctx)
 if(!cache){cache=new Map();palettes.set(ctx,cache)}
 if(cache.has(color))return cache.get(color)
 const g=ctx.createLinearGradient(0,0,0,-2.45)
 g.addColorStop(0,color.replace('rgb(','rgba(').replace(')',',0)'))
 g.addColorStop(.48,color.replace('rgb(','rgba(').replace(')',',.44)'))
 g.addColorStop(1,color)
 if(cache.size>=384)cache.clear()
 cache.set(color,g);return g
 }
 function drawVector(ctx,items){
 ctx.save();let alpha=ctx.globalAlpha;
 for(let p of items){let {x,y,n,d,wind}=p;ctx.save();ctx.translate(x,y-p.dy);x=y=0;
 ctx.globalAlpha=alpha*p.opacity*.96;
 for(let i=-1;i<=1;i++){
 let r=rnd(n+7+i),h=p.tall?Math.min(p.cap,(p.tall===2?11.5+r*6:7+r*4)*(1-.22*Math.abs(d))):(4.15+r*2.05)*(1-.19*Math.abs(d));if(h<.5)continue;let u=x+i*.42,
 dx=i*(1.38+p.tall*.6)+(rnd(n+13+i)-.5)*1.35+wind+(3.65+p.tall*.85)*d,tx=u+dx,ty=y-h,m=u+dx*.22,w=.54+rnd(n+i+22)*.32+p.tall*.19;
 ctx.fillStyle=tint(ctx,p.shade);ctx.beginPath();ctx.moveTo(u-.16,y);ctx.quadraticCurveTo(m-w,y-h*.62,tx,ty);ctx.quadraticCurveTo(m+w,y-h*.49,u+.16,y);ctx.fill();
 ctx.fillStyle=tint(ctx,i===0?p.sun:p.mid);ctx.beginPath();ctx.moveTo(u,y);ctx.quadraticCurveTo(m-.12,y-h*.62,tx,ty);ctx.quadraticCurveTo(m+w,y-h*.54,u+.14,y);ctx.fill()
 }ctx.restore()}
 ctx.restore()}
 function draw(ctx,items,source){
 const alpha=ctx.globalAlpha,B=bTf(ctx),sm0=ctx.imageSmoothingEnabled,sq0=ctx.imageSmoothingQuality;let lastD=null
 for(const p of items){
 const tier=p.tall||0,H=tier===2?17.5:tier?11:6.2,fit=tier?Math.min(1,p.cap/H):1
 if(fit<=.04)continue
 const n=Math.abs(p.n)%4,D=p.density||source||unit,{sx,sy}=D,w=2*Math.ceil(5.75*sx)+4,h=Math.ceil(H*sy)+4
 const img=StepAtlas.stamp(tier,p.shade+'/'+p.mid+'/'+n+'/'+sx+'/'+sy,g=>{
 g.scale(sx,sy);drawVector(g,[{...p,n,x:0,y:0,dy:0,d:0,wind:0,cap:H,opacity:1}])
 },w,h)
 if(D!==lastD){filtering(ctx,D);lastD=D}ctx.globalAlpha=alpha*p.opacity
 const squeeze=fit*(1-(tier?.22:.19)*Math.abs(p.d))
 sTf(ctx,B,p.x,p.y-p.dy,-(p.wind+(3.65+tier*.85)*p.d)/H,squeeze)
 ctx.drawImage(img.c,img.x,img.y,w,h,-w/(2*sx),-(h-2)/sy,w/sx,h/sy)
 }
 ctx.setTransform(B[0],B[1],B[2],B[3],B[4],B[5]);ctx.globalAlpha=alpha;ctx.imageSmoothingEnabled=sm0;ctx.imageSmoothingQuality=sq0
 }
 return {update,draw,clear(){roots.clear();last=undefined}}
}};
window.GrassStep.plants=function(){
 let patches=[],state=new Map(),last
 function contains(x,y){return patches.some(p=>((x-p.x)/p.rx)**2+((y-p.y)/p.ry)**2<=1)}
 function update(t,actors,zones,opt={}){
 let dt=Math.min(.1,Math.max(0,t-(last??t)));last=t
 const next=new Map();patches=[]
 for(const z of zones){
 if(!['leaf','bush'].includes(z.kind)||!(z.rx>0&&z.ry>0))continue
 let id=z.id??[z.kind,z.x,z.y].join(),s=state.get(id)||Array.from({length:9},()=>({d:0,v:0}))
 next.set(id,s)
 let h=z.h||16,contacts=[]
 for(const a of actors){
 if(a.air||a.jump||a.fly||a.water||a.stone||a.bridge||a.surface&&a.surface!=='grass')continue
 const dx=a.x-z.x,dy=a.y-z.y
 if(Math.abs(dx)<z.rx+(a.halfWidth||15)+6&&dy<=0)h=Math.min(h,-dy+(a.dy||0)-(z.dy||0)+(a.waist??(a.height||35)*.34)-1)
 if(Math.abs(dx)<z.rx+9&&Math.abs(dy)<z.ry+3)contacts.push({dx,dy})
 }
 const leaf=z.kind==='leaf',rgb=z.rgb||[83,121,41],tone=(k,l)=>'rgb('+rgb.map((c,i)=>Math.round(c*k+l*[1,.98,.44][i])).join(',')+')'
 for(let i=0;i<9;i++){
 const r=s[i],f=(i-4)/4;let target=0,nearest=Infinity
 for(let a of contacts){const u=f*z.rx*.6-a.dx,w=Math.hypot(u/(.7*z.rx+5),a.dy/(z.ry+3))
 if(w<nearest||w===nearest&&u<0){nearest=w;target=Math.max(0,1-w);if(target&&!r.side)r.side=Math.sign(u)||Math.sign(f)||1}}
 if(!target)r.side=0
 const k=leaf?155+i*23:345+i*15
 if(opt.still)r.v=r.d=0
 else for(let j=0;j<Math.ceil(dt*120);j++){const d=dt/Math.ceil(dt*120);r.v+=((target*r.side-r.d)*k-r.v*1.31*Math.sqrt(k))*d;r.d+=r.v*d}
 r.wind=opt.still?0:.55*Math.sin(t*2+z.x*.04+i*.82)
 }
 patches.push({...z,baseHeight:z.h||16,opacity:.19+.81*Math.min(1,Math.max(...s.map(r=>Math.abs(r.d)))*1.8),h:Math.max(0,h),s,low:opt.low,colors:[tone(.48,0),tone(.72,3),tone(1,0),tone(1.13,24),tone(1.17,55)]})
 }
 state=next;return patches.sort((a,b)=>a.y-b.y)
 }
 function drawVector(c,items){
 c.save()
 for(let p of items){
 if(p.h<2)continue
 c.save();c.translate(p.x,p.y-(p.dy||0))
 const C=p.colors,wide=p.kind==='leaf'
 const batch=[];function blade(x,y,u,v,w,k){if(!wide){batch.push({x,y,u,v,w,k});return}
 let mx=(x+u)/2,my=(y+v)/2,bend=Math.sign(u-x)*w*.39
 c.fillStyle=C[k];c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(mx-w,my-w*.55,u,v);c.quadraticCurveTo(mx+w,my+w*.4,x,y);c.fill()
 c.fillStyle=C[k+1];c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(mx+bend,my,u,v);c.quadraticCurveTo(mx+w,my+w*.4,x,y);c.fill()
 if(wide){c.strokeStyle=C[4];c.lineWidth=.28;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(mx+bend,my,u*.9+x*.1,v*.9+y*.1);c.stroke()}
 }
 for(let i of [0,8,2,6,4,1,7,3,5]){
 if(p.only!==i)continue
 const f=(i-4)/4,r=p.s[i],x=f*p.rx*(wide?.14:.44),u=f*p.rx*.78+r.wind+r.d*p.rx*.42,
 v=-p.h*(.83-.32*Math.abs(f)+.10*Math.sin(i*4))*(1-.21*Math.abs(r.d))
 c.strokeStyle=wide?C[0]:C[1];c.lineWidth=wide?.65:.28;c.beginPath();c.moveTo(x,0);c.quadraticCurveTo(x,v*.6,u,v);c.stroke()
 if(wide)blade(x*.94+u*.06,v*.17,u,v,Math.min(4.6,p.h*.26),1+i%2)
 else for(let j=0;j<6;j++){
 const a=.28+j*.118,b=x+(u-x)*a*a,y=v*a*(1.2-.2*a),side=j%2?1:-1
 blade(b,y,b+side*(2.3+Math.sin(i+j)*.9)+r.d,y-Math.min(3.4,p.h*.16),1.74,(i+j)%3)
 }
 if(!wide)for(let k=0;k<4;k++){c.fillStyle=C[k];c.beginPath();for(let b of batch){let {x,y,u,v,w}=b,mx=(x+u)/2,my=(y+v)/2;if(k!==b.k&&k!==b.k+1)continue;c.moveTo(x,y);if(k===b.k)c.quadraticCurveTo(mx-w,my-w*.55,u,v);else c.quadraticCurveTo(mx+Math.sign(u-x)*w*.39,my,u,v);c.quadraticCurveTo(mx+w,my+w*.4,x,y);c.closePath()}c.fill()}
 }
 c.restore()
 }
 c.restore()
 }
 function draw(c,items,source){
 const B=bTf(c),ga0=c.globalAlpha,sm0=c.imageSmoothingEnabled,sq0=c.imageSmoothingQuality;let lastD=null
 for(let p of items){
 if(p.h<2)continue
 const D=p.density||source||unit,{sx,sy}=D,H=p.baseHeight,w=2*Math.ceil((p.rx+5)*sx)+4,bh=Math.ceil((H+2)*sy)+4;const wide=p.kind==='leaf',key=sx+'/'+sy+'/'+H+'/'+p.colors[2]+'/'+p.rx+'/'+(p.low?1:0)
 for(let i of [0,8,2,6,4,1,7,3,5]){
 if(p.low&&i%2)continue
 const r=p.s[i],f=(i-4)/4,root=f*p.rx*(wide?.14:.44),h=p.h*(1-.21*Math.abs(r.d))
 const im=StepAtlas.stamp(wide?4:3,key+'/'+i,g=>{
 g.scale(sx,sy);drawVector(g,[{...p,x:0,y:0,h:H,dy:0,s:Array(9).fill({wind:0,d:0}),only:i}])
 },w,bh)
 if(D!==lastD){filtering(c,D);lastD=D}c.globalAlpha=ga0*p.opacity
 sTf(c,B,p.x+root,p.y-(p.dy||0),-(r.wind+r.d*p.rx*.42)/(H*.7),h/H)
 c.drawImage(im.c,im.x,im.y,w,bh,-w/(2*sx)-root,-(bh-2)/sy,w/sx,bh/sy)
 }
 }
 c.setTransform(B[0],B[1],B[2],B[3],B[4],B[5]);c.globalAlpha=ga0;c.imageSmoothingEnabled=sm0;c.imageSmoothingQuality=sq0
 }
 return {update,draw,contains,clear(){patches=[];state.clear();last=undefined}}
};

})();
