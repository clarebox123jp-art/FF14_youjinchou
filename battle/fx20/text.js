/* Codex 1220 03_text 戰鬥浮字(1220 D 版)：技能名深底圓角框＋元素圖騰、增益上升雙箭、元素傷害字(九色明暗描邊＋左側圖騰)、暴擊金翼。
   字框畫法逐行照 Codex 03_text/index.html 的 fx()，只拆成兩半：
   paint() 畫「整張字卡」(遊戲端存進快取圖，不每格重畫)；flecks() 畫字框外的微光(會避開其他字框，省電／關特效不畫)。
   type：0 技能名、1 增益、2 一般傷害、3 暴擊。座標以字卡中心為原點，字級用 Codex 原尺寸(16/16/23/31)，遊戲端再依自己的字級縮放。 */
(()=>{
const FS=[16,16,23,31];
function font(type){return '900 '+FS[type]+'px system-ui,sans-serif'}
function size(c,type,s){c.font=font(type);const l=c.measureText(s).width,r=l/2+10;return {l,r,x0:-r-20,x1:r+20,y0:-24,y1:24}}
// Codex fx() 非 pass 部分(原點＝字卡中心)
function paint(c,type,s,p,pic,k){
 const crit=type===3,n=type>=2;c.textBaseline='middle';c.textAlign='center';c.lineJoin='round';c.font=font(type)
 let l=c.measureText(s).width,r=l/2+10
 function icon(x){if(!pic)return;c.save();c.shadowColor='#020616cc';c.shadowOffsetY=2;c.shadowBlur=k?0:2;c.drawImage(pic,x,-10,20,20);c.restore()}
 if(!type){c.save();c.fillStyle='#040918e6';c.shadowColor='#03071699';c.shadowOffsetY=2;c.shadowBlur=k?0:4;c.beginPath();c.roundRect(-r-12,-13,2*r+24,30,10);c.fill();c.restore();c.beginPath();c.roundRect(-r-12,-15,2*r+24,30,10);let bg=c.createLinearGradient(0,-15,0,15);bg.addColorStop(0,'#233452f7');bg.addColorStop(.46,'#101f36f5');bg.addColorStop(1,'#080f21fa');c.fillStyle=bg;c.fill();c.strokeStyle=p.main;c.lineWidth=1.3;c.stroke()
  c.beginPath();c.moveTo(-r+1,-12.5);c.lineTo(r,-12.5);c.strokeStyle=p.light+'62';c.lineWidth=.85;c.stroke()
  c.beginPath();c.moveTo(-r+16,-8);c.lineTo(-r+16,8);c.strokeStyle=p.light+'68';c.stroke();icon(-r-7);c.fillStyle='#030716';c.fillText(s,10,1.2);c.fillStyle='white';c.fillText(s,10,0);return}
 if(type===1){c.strokeStyle=p.light;c.shadowColor=p.main+"70";c.shadowBlur=k?0:7;c.lineCap='round';for(let i of [-5,2]){c.beginPath();c.moveTo(-r-6,i+4);c.lineTo(-r,i);c.lineTo(-r+6,i+4);c.save();c.shadowColor='#061222bb';c.shadowOffsetY=3;c.shadowBlur=1;c.strokeStyle='#061222bb';c.lineWidth=5.4;c.stroke();c.restore();c.strokeStyle=p.dark;c.lineWidth=5;c.stroke();c.strokeStyle=i<0?p.light:p.main;c.lineWidth=2.6;c.stroke();c.shadowBlur=0;c.beginPath();c.moveTo(-r-5,i+3);c.lineTo(-r,i-.5);c.strokeStyle='#ffffffbd';c.lineWidth=1;c.stroke()}}
 else{icon(-r-13)}
 if(crit){let wing=c.createLinearGradient(0,-15,0,10);wing.addColorStop(0,'#fffce0');wing.addColorStop(.46,'#ffdf65');wing.addColorStop(1,'#ec8d22');c.fillStyle=wing;c.strokeStyle='#703615';c.lineWidth=2;c.beginPath();c.moveTo(r-6,4);c.lineTo(r+9,-15);c.lineTo(r+6,-3);c.lineTo(r+12,-5);c.lineTo(r-4,10);c.closePath();c.save();c.shadowColor='#16070bbb';c.shadowOffsetY=3;c.shadowBlur=k?0:3;c.stroke();c.restore();c.fill()
  c.fillStyle='#af4b0cb8';c.beginPath();c.moveTo(r+9,-15);c.lineTo(r+6,-3);c.lineTo(r-3,6);c.fill();c.fillStyle='#fff7bf';c.beginPath();c.moveTo(r-6,4);c.lineTo(r+9,-15);c.lineTo(r-3,4);c.fill()}
 let g=c.createLinearGradient(0,-12,0,14);g.addColorStop(0,'white');g.addColorStop(.45,p.light);g.addColorStop(1,p.main)
 c.shadowBlur=0;let x=crit?2:8;c.strokeStyle='#071020b5';c.lineWidth=crit?8:6;c.strokeText(s,x,n?2:1.4);c.strokeStyle=p.dark;c.lineWidth=crit?7:5;c.strokeText(s,x,0);c.shadowBlur=0;c.fillStyle=g;c.fillText(s,x,0)}
// 微光小點：Codex 用 shadowBlur 5 的小橢圓；這裡把發光小點先畫成一張小圖重複貼，外觀相同、不必每格開陰影
const DOT=new Map()
function dot(col,glow){const key=col+glow;let d=DOT.get(key);if(d)return d;d=document.createElement('canvas');d.width=d.height=24;const q=d.getContext('2d');q.shadowBlur=5;q.shadowColor=glow;q.fillStyle=col;q.beginPath();q.ellipse(12,12,1.2,1.6,0,0,7);q.fill();DOT.set(key,d);return d}
// Codex fx(...,pass=1)：o.i 種子、a 0~1 生命、z 目前放大、cx/cy 字卡中心(世界座標)、sc 字卡縮放、zones 其他字框(世界座標 {x,y,w,h})
function flecks(c,o,a,p,cx,cy,z,sc,zones){
 const crit=o.type===3,r=o.r;c.save();c.globalCompositeOperation='lighter'
 for(let i=0;i<(crit?16:10);i++){
  let seed=Math.abs(Math.sin(73*i+o.i*31+1)),u=a/(.34+.65*seed)
  if(u>=1)continue
  let side=i%2?1:-1,dx=side*(r+16+seed*7+u*(8+seed*16)),dy=13*Math.sin(i*4+o.i)-u*17
  let X=cx+dx*z*sc,Y=cy+dy*z*sc,gap=1e9
  for(const b of zones)gap=Math.min(gap,Math.max(Math.abs(X-b.x)-b.w/2,Math.abs(Y-b.y)-b.h/2)/sc)
  if(gap<=8)continue
  c.save();c.globalAlpha*=Math.min(1,(gap-8)/9)*Math.sin(Math.PI*u)**.8*.25
  c.translate(X,Y);c.scale(sc*z,sc*z)
  if(i%3===0){
   c.rotate(Math.atan2(side*(8+seed*16),17))
   let tail=c.createLinearGradient(0,-1,0,6);tail.addColorStop(0,p.light);tail.addColorStop(.46,p.main+'88');tail.addColorStop(1,p.main+'00')
   c.fillStyle=tail;c.beginPath();c.moveTo(-1,0);c.quadraticCurveTo(-.48,2.4,0,6);c.quadraticCurveTo(.48,2.4,1,0);c.closePath();c.fill()
  }else{c.rotate(i+u);const w=.55+seed*.7,h=i%3?1+seed:1.35;c.drawImage(dot(i%3?p.light:'#fff',p.main),-12*w/1.2,-12*h/1.6,24*w/1.2,24*h/1.6)}
  c.restore()}
 c.restore()}
window.Text1220={FS,font,size,paint,flecks}
})();
