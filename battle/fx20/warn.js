window.Warning1220=(function(){
const TAU=2*Math.PI
function level(s){return s.OP_FXOFF||s._mzFxOff||s.mzLite==='on'||s.mzLite===true?2:Math.max(0,Math.min(2,s.MZQ|0))}
function draw(c,o,opt={}){
 if(!(o.t>=0&&o.t<o.dur)||o.hide||!['r','c','f','box','all'].includes(o.sh))return false
 const q=level(opt),line=opt.line,all=o.sh==='all',circle=o.sh==='c',fan=o.sh==='f',rect=o.sh==='r',gp=o.gp||1,p=Math.max(0,Math.min(1,o.t/o.dur)),hot=p*p*p
 const r=o.r||0,lock=o.lock===true,amber=o.col!=='r',color=amber?'#ff9224':'#ff2941',glint=amber?'#ffe38d':'#ffd3b9',w=rect?o.len:o.w,h=rect?o.w:o.h
 const S=(o.safe||[]).map(a=>({x:a.x-o.x,y:a.y-o.y,r:a.r}))
 function path(s){let v=new Path2D
 if(circle)v.arc(0,0,r*s,0,TAU)
 else if(fan){v.moveTo(0,0);v.arc(0,0,r*s,-o.sp,o.sp);v.closePath()}
 else v.rect(0,rect?-h/2:0,w*s,h)
 return v}
 function exclude(skip){for(let a of S){if(a===skip)continue;let v=new Path2D;v.rect(-12,-12,w+24,h+24);v.moveTo(a.x+a.r,a.y);v.ellipse(a.x,a.y,a.r,a.r*gp,0,0,TAU);c.clip(v,'evenodd')}}
 c.save();c.translate(o.x,o.y);if(rect||fan)c.rotate(o.a)
 let outer=path(1),inward=path(Math.max(.003,p)),base=c.globalAlpha
 function stroke(P,col,b,a){c.globalAlpha=base*a;c.lineWidth=b;c.strokeStyle=col;c.stroke(P)}
 /* ★ 效能(外觀不變)：圓形與長方形預警不再用「裁切」畫內半邊描邊(裁切讓大面積填色與描邊慢 2～3 倍)，
    改成往內縮 1/4 線寬、用一半線寬描邊，畫出來的範圍與原本裁切後完全相同；扇形與全場(有安全區)照舊用裁切。 */
 const y0=rect?-h/2:0,fast=!all&&!fan&&(circle?r>=16:(w>=30&&h>=30))
 if(fast){
 const ins=(s,d)=>{let v=new Path2D;if(circle)v.arc(0,0,Math.max(0,r*s-d),0,TAU);else v.rect(d,y0+d,Math.max(0,w*s-2*d),Math.max(0,h-2*d));return v}
 const strokeIn=(s,col,b,a)=>stroke(ins(s,b/4),col,b/2,a)
 c.lineJoin='miter';c.lineCap='butt'
 if(!line){
 const large=circle&&!amber&&!lock&&(o.large??(r>=120)),danger=o.danger||o.src?.boss; c.fillStyle=large?(danger&&p>.7?"#ff263e":"#ff3c32"):color;c.globalAlpha=base*(large?.12+.12*p+(danger?.09:0):((lock?.24:circle&&r<=60?.14:.084)+hot*.082));c.fill(outer)
 c.globalAlpha=base*(large?.35:lock?.095:.051);c.fill(inward)
 if(q<2){for(let j=4;j>0;j--)strokeIn(1,color,4+j*(lock?4:6),.045+.025*hot)}
 }
 strokeIn(1,'#71152e',5.6,.8);strokeIn(1,color,4.4,.98)
 c.globalCompositeOperation='lighter';strokeIn(1,glint,1.65+hot,.58+.4*hot)
 if(p>.02){
 const pl=(lw,col,a)=>{let v=new Path2D;if(circle){if(r*p<lw/2){c.save();c.clip(inward);v.arc(0,0,r*p,0,TAU);stroke(v,col,lw,a);c.restore();return}v.arc(0,0,r*p-lw/4,0,TAU)}else{const x1=w*p,x0=Math.max(0,x1-lw/2);v.moveTo((x0+x1)/2,y0);v.lineTo((x0+x1)/2,y0+h);stroke(v,col,x1-x0,a);return}stroke(v,col,lw/2,a)}
 if(!line&&q<2)pl(10,color,.09)
 pl(2,glint,.46+hot*.37)}
 if(!line){
 const N=[25,13,4][q],phase=opt.still?0:p
 if(!circle){c.save();c.clip(outer)}
 for(let i=0;i<N;i++){
 const f=(i*.618034+phase*(.3+.1*(i%5)))%1,u=(i*.3819+phase*(.84+i%3*.46))%1,A=f*TAU
 let x,y
 if(circle){x=Math.cos(A)*(r-3-u*12);y=Math.sin(A)*(r-3-u*12)}
 else{x=w*f;y=y0+(i%2?h-4-u*10:4+u*10)}
 c.globalAlpha=base*Math.sin(Math.PI*u)*.87;c.fillStyle=i%3?glint:color;c.beginPath();c.ellipse(x,y,i%3?1.3:3.7,.83,A+1.57,0,TAU);c.fill()}
 if(!circle)c.restore()
 if(lock&&circle)for(let k=0;k<4;k++){c.save();c.rotate(k*TAU/4);c.translate(r-4,0);c.fillStyle='#ffdcc1';c.globalAlpha=base*.85;c.beginPath();c.moveTo(0,-5);c.lineTo(-7-3*hot,0);c.lineTo(0,5);c.fill();c.restore()}
 }
 c.restore();return true}
 c.save();c.clip(outer);if(all)exclude()
 if(!line){
 const large=circle&&!amber&&!lock&&(o.large??(r>=120)),danger=o.danger||o.src?.boss; c.fillStyle=large?(danger&&p>.7?"#ff263e":"#ff3c32"):color;c.globalAlpha=base*(large?.12+.12*p+(danger?.09:0):((lock?.24:all?.16:circle&&r<=60?.14:.084)+hot*.082));c.fill(outer)
 if(!all){c.globalAlpha=base*(large?.35:lock?.095:.051);c.fill(inward)}
 if(q<2){for(let j=4;j>0;j--)stroke(outer,color,4+j*(lock?4:6),.045+.025*hot)}
 }
 stroke(outer,'#71152e',5.6,.8);stroke(outer,color,4.4,.98)
 c.globalCompositeOperation='lighter';stroke(outer,glint,1.65+hot,.58+.4*hot)
 if(!all&&p>.02){
 c.save();c.clip(inward)
 let v=new Path2D()
 if(circle||fan)v.arc(0,0,r*p,fan?-o.sp:0,fan?o.sp:TAU)
 else{v.moveTo(w*p,rect?-h/2:0);v.lineTo(w*p,rect?h/2:h)}
 if(!line&&q<2)stroke(v,color,10,.09)
 stroke(v,glint,2,.46+hot*.37);c.restore()}
 if(!line){
 const N=[25,13,4][q],phase=opt.still?0:p
 for(let i=0;i<N;i++){
 const f=(i*.618034+phase*(.3+.1*(i%5)))%1,u=(i*.3819+phase*(.84+i%3*.46))%1,A=fan?(f*2-1)*o.sp:f*TAU
 let x,y
 if(circle||fan){x=Math.cos(A)*(r-3-u*12);y=Math.sin(A)*(r-3-u*12)}
 else{x=w*f;y=(rect?-h/2:0)+(i%2?h-4-u*10:4+u*10)}
 c.globalAlpha=base*Math.sin(Math.PI*u)*.87;c.fillStyle=i%3?glint:color;c.beginPath();c.ellipse(x,y,i%3?1.3:3.7,.83,A+1.57,0,TAU);c.fill()}
 if(lock&&circle)for(let k=0;k<4;k++){c.save();c.rotate(k*TAU/4);c.translate(r-4,0);c.fillStyle='#ffdcc1';c.globalAlpha=base*.85;c.beginPath();c.moveTo(0,-5);c.lineTo(-7-3*hot,0);c.lineTo(0,5);c.fill();c.restore()}
 }
 c.restore()
 if(all)for(let a of S){
 c.save();exclude(a);let v=new Path2D;v.ellipse(a.x,a.y,a.r,a.r*gp,0,0,TAU)
 if(!line)stroke(v,'#52ffab',10,.17);stroke(v,'#69ffc4',2.6,1);stroke(v,'#d9fff1',1,.96);c.restore()
 if(!line&&opt.labels!==false){c.font='bold 16px sans-serif';c.textAlign='center';c.fillStyle='#eafff6';c.strokeStyle='#114937';c.lineWidth=3;c.strokeText('安全',a.x,a.y+6);c.fillText('安全',a.x,a.y+6)}}
 c.restore();return true
}
return {draw,level}
})()

