window.MZDetail=(()=>{
const tau=Math.PI*2,{sin,cos}=Math,random=i=>{let x=sin(i*97.413+8)*32971;return x-Math.floor(x)}
const tint=id=>['kiss','fairy','charm','blossom','rain'].includes(id)?'#ff8aca':['roots','strangle','grow','absorb','stele','branch','poison','bind'].includes(id)?'#bbf770':id==='nap'?'#9edaff':id==='bleed'?'#ff354c':id==='seed'?'#d797ff':'#ffae4d'
function dust(g,x,y,r,c){let m=g.createRadialGradient(x,y,0,x,y,r);m.addColorStop(0,c);m.addColorStop(.33,c+'8c');m.addColorStop(1,c+'00');g.fillStyle=m;g.fillRect(x-r,y-r,r*2,r*2)}
function bits(g,id,x,y,p,q){
 const c=tint(id),big=['burst','arrival'].includes(id),count=[24,13,5][q]
 g.save();g.translate(x,y)
 for(let i=0;i<count;i++){
 let u=Math.min(1,Math.max(0,(p-.18*random(i))/(.4+.42*random(i+131)))),a=i*2.4,R=(big?122:56)*(.25+.75*random(i+3))*Math.sqrt(u),X=cos(a)*R,Y=sin(a)*R*.49-42*sin(u*3.14)
 if(id==='bleed'||id==='poison'||id==='burn'){X*=.49;Y=id==='bleed'?u*u*33:-u*(id==='burn'?17:42)}
 if(!u||u===1)continue
 g.save();g.translate(X,Y);g.rotate(a+4*u);g.globalAlpha*=.72*sin(Math.PI*u)
 if((big||id==='roots'||id==='strangle')&&i%3===0){
 let r=3+random(i+13)*7;g.fillStyle='#533033';g.beginPath();g.moveTo(-r,-r*.4);g.lineTo(0,-r);g.lineTo(r,r*.26);g.lineTo(-r*.22,r);g.closePath();g.fill();g.fillStyle='#99583d';g.beginPath();g.moveTo(0,0);g.lineTo(r,r*.26);g.lineTo(-r*.22,r);g.fill()
 g.fillStyle='#d6a96a';g.beginPath();g.moveTo(-r,-r*.4);g.lineTo(0,-r);g.lineTo(r,r*.26);g.fill()
 }else{
 g.globalCompositeOperation='lighter';g.fillStyle=c;g.beginPath();g.ellipse(0,0,1+random(i)*4,.94,0,0,tau);g.fill();if(i%4===0)dust(g,0,0,8,c)}
 g.restore()}
 if(big){g.globalCompositeOperation='lighter';g.globalAlpha*=Math.sin(p*Math.PI)
 for(let i=0;i<6;i++){let X=sin(i*34+p)*57,Y=-125*random(i+2)-30
 let f=g.createLinearGradient(X,Y,X,20);f.addColorStop(0,c+'00');f.addColorStop(.73,c+'4d');f.addColorStop(1,'#fffada00');g.fillStyle=f;let w=5+8*random(i);g.beginPath();g.moveTo(X,Y);g.lineTo(X+w,0);g.lineTo(X,20);g.lineTo(X-w,0);g.fill()}}
 g.restore()
}
const CK=new Map(),ck=(F,r,q)=>{const k=r+'|'+q;let v=CK.get(k);if(!v)CK.set(k,v=F.crack(r+.71,{n:[9,7,5][q],len:[r*.6,r*1.02],w:r*.07,flat:1,deep:q>1?1:2}));return v}
function floor(g,id,o,p,q){
 if(['nap','firefall','steal','absorb','charm','fairy','wither'].includes(id))return
 const c=tint(id),line=id==='pounce',big=id==='arrival'||id==='burst',r=big?103:Math.min(64,o.r||50)
 g.save();g.translate(o.x,o.y);g.globalAlpha*=Math.min(1,(1-p)*2.2)
 if(id==='bind'){g.translate(o.w*.5,o.h*.65)}
 if(line){g.rotate(o.a);g.scale(1,.55);for(let i=0;i<12;i++){g.globalAlpha=.43*(1-p);dust(g,(i+.5)*o.len/12,0,36,'#fa5425')}}
 else{
 g.scale(1,.49);g.save();g.globalAlpha*=.6;dust(g,0,0,r*1.12,'#231320');g.restore()
 let stone=['roots','strangle','arrival','bind','seed'].includes(id)
 if(['claw','wake','nine'].includes(id)){
  g.save();g.rotate(-.44+o.a*.24)
  for(let j=-1;j<=1;j++){
   let x=r*.65,y=j*12
   for(let k=0;k<2;k++){let f=g.createLinearGradient(-x,0,x,0)
    f.addColorStop(0,'#42132900');f.addColorStop(.5,k?'#ffbe6d':'#3d1025eb');f.addColorStop(1,'#f16c2300')
    g.beginPath();g.moveTo(-x,y);g.quadraticCurveTo(0,y-19+k*3,x,y);g.quadraticCurveTo(0,y-7-k*5,-x,y);g.fillStyle=f;g.fill()}
  }
  g.restore()
 }
 /* 地裂：末端尖、會分岔（FXE.crack），沒載到才用原本的折線 */
 const F=window.FXE,cr=stone&&F&&F.crack?ck(F,Math.round(r),q):null
 if(cr){const D=cr.at(Math.min(1,p*5+.15));g.save();g.translate(0,3);g.fillStyle='#ffc98566';g.fill(D);g.translate(0,-3);g.fillStyle='#381820';g.fill(D);g.restore()}
 if(stone)for(let i=0;i<[12,7,4][q];i++){
 g.save();g.rotate(i*2.4);let L=(.4+.6*random(i))*r
 if(!cr){g.strokeStyle='#381820';g.lineWidth=3;g.beginPath();g.moveTo(0,0);g.lineTo(L*.44,6);g.lineTo(L*.64,-5);g.lineTo(L,2);g.stroke();g.strokeStyle='#ffac5177';g.lineWidth=1;g.stroke()}
 g.globalAlpha*=.64;dust(g,L*(.89+p),-19*p,16+29*p,'#e5b689');g.restore()}
 g.globalCompositeOperation='source-over';g.globalAlpha*=.55*(1-p);g.lineWidth=2+7*(1-p);g.strokeStyle=c;g.beginPath();g.arc(0,0,r*Math.sqrt(p),0,tau);g.stroke()
 g.lineWidth=1.2;g.strokeStyle='#fffce1';g.stroke();dust(g,0,0,r*.88,c)}
 g.restore()
}
return {floor,bits}
})()
