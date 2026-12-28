"use strict";
// Project detail layers onto the same moving centre and radius as the WebGL spheres.
function worldScenes(){
 const el=document.getElementById("traces"),c=el.getContext("2d");
 const panels=Array.from(document.querySelectorAll(".exposure")),signal=document.querySelector("#signal");
 const tau=Math.PI*2,{sin,cos,hypot}=Math;
 let active=null,seed=701;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const belt=Array.from({length:460},()=>[rnd()*tau,1.22+rnd()*1.04,rnd(),rnd()]);
 const sparks=Array.from({length:184},()=>[rnd()*tau,rnd(),rnd()]);
 const sites=[[37.62,55.75],[2.35,48.86],[139.76,35.67],[77.2,28.6],[103.82,1.35],[151.2,-33.8],[29,41],[31.2,30],[18.4,-33.9],[121.5,31],[55.28,25.2],[-74,40.7],[-46.6,-23.5],[-118.2,34.1],[-99,19.4],[174.76,-36.8],[-.12,51.5]];
 const routes=[[0,1],[0,2],[0,6],[1,11],[1,7],[2,4],[2,13],[3,4],[3,0],[4,5],[5,15],[6,10],[7,8],[7,10],[8,12],[9,3],[9,2],[10,3],[11,12],[11,13],[11,16],[12,14],[13,15],[13,14],[14,11],[16,8]];
 function glow(x,y,r,col){
   const f=c.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,"#fff");f.addColorStop(.14,col);f.addColorStop(1,"transparent");
   c.fillStyle=f;c.fillRect(x-r,y-r,2*r,2*r)
 }
 function links(r,t,theta,pitch){
   const inc=.14+pitch*.082,lon=.752+theta*.087+t*.003;
   const projected=sites.map(([x,y])=>{
     const a=(x/360+.5-lon)*tau,b=y*tau/360;
     const xx=sin(a)*cos(b),z=cos(a)*cos(b),yy=cos(inc)*sin(b)+sin(inc)*z;
     return [xx*cos(-.292)-yy*sin(-.292),-(xx*sin(-.292)+yy*cos(-.292)),cos(inc)*z-sin(inc)*sin(b)]
   });
   c.globalCompositeOperation="lighter";
   for(let i=0;i<routes.length;i++){
     const [a,b]=routes[i].map(index=>projected[index]);
     if(Math.max(a[2],b[2])<-.3)continue;
     const fly=(t*.28+i*.381)%1,L=hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
     let prev=null;
     c.beginPath();
     for(let k=0;k<=52;k++){
       const u=k/52,x=glassMix(a[0],b[0],u),y=glassMix(a[1],b[1],u),z=glassMix(a[2],b[2],u);
       const m=(1+.22*L*sin(u*Math.PI))/hypot(x,y,z),px=x*m*r,py=y*m*r;
       if(z<0&&hypot(px,py)<r){prev=null;continue}
       if(prev)c.lineTo(px,py);else c.moveTo(px,py);
       prev=true;
       if(Math.abs(fly-u)<.009)glow(px,py,Math.max(3,r*.026),"#77e4ff")
     }
     c.strokeStyle="#78e6ff99";c.lineWidth=Math.max(.6,r*.0029);c.stroke()
   }
   for(const [x,y,z] of projected)if(z>.04)glow(x*r,y*r,Math.max(5,r*.035),"#98eaff")
 }
 function shield(r,t,pan){
   c.rotate(-.08+.07*cos(.4*t));
   c.scale(r*.58*(1-.18*Math.abs(pan)),r*.58);
   c.translate(.68,.23);
   c.beginPath();c.moveTo(0,-1);
   c.bezierCurveTo(.26,-.82,.58,-.71,.78,-.67);c.bezierCurveTo(.81,.22,.59,.65,0,1.01);
   c.bezierCurveTo(-.59,.65,-.81,.22,-.78,-.67);c.bezierCurveTo(-.58,-.71,-.26,-.82,0,-1);c.closePath();
   const g=c.createLinearGradient(-.6,-1,.48,1);
   for(const [n,col] of [[0,"#fffaead4"],[.25,"#ffe7bb42"],[.46,"#ffe4b71a"],[.47,"#fff5cd54"],[.64,"#896cff22"],[1,"#e3acfab0"]])g.addColorStop(n,col);
   c.fillStyle=g;c.fill();c.strokeStyle="#fff3dacc";c.lineWidth=.016;c.stroke();
   c.scale(.93,.93);c.lineWidth=.008;c.strokeStyle="#fff8";c.stroke();
   c.beginPath();c.moveTo(-.32,-.06);c.lineTo(-.085,.19);c.lineTo(.365,-.31);
   c.lineWidth=.066;c.lineJoin="round";c.lineCap="round";c.strokeStyle="#fff";c.stroke()
 }
 function animate(position,w,h,t,pose,pan,pitch){
   if(el.width!==space.width||el.height!==space.height){el.width=space.width;el.height=space.height}
   c.setTransform(D,0,0,D,0,0);c.clearRect(0,0,w,h);
   const step=Math.round(position),delta=position-step,travel=Math.abs(delta);
   if(travel>.04){
     c.save();
     c.globalCompositeOperation="lighter";
     for(const [a,d,s] of sparks){
       const z=(d+position*.53)%1,spread=.08+z*z;
       const x=cos(a)*w*.77,y=sin(a)*h*.9;
       const extent=(.002+.035*s)*z*glassEase(.04,.43,travel);
       c.globalAlpha=sin(Math.PI*z)*.63*glassEase(.04,.36,travel);
       c.lineWidth=.33+s*.85;c.strokeStyle="#aacaff";
       c.beginPath();c.moveTo(w*.5+x*spread,h*.45+y*spread);c.lineTo(w*.5+x*(spread+extent),h*.45+y*(spread+extent));c.stroke()
     }
     c.restore()
   }
   const alpha=pose?1-glassEase(.09,.385,travel):0;
   const layer=alpha>0?({3:panels[0],5:panels[1],6:panels[2],7:panels[3]})[step]:null;
   if(active!==layer){active?.classList.remove("visible");layer?.classList.add("visible");active=layer}
   if(!alpha)return;
   const {cx,cy,r,angle,compact}=pose;
   c.save();c.translate(cx,cy);c.globalAlpha=alpha;
   if(step===1){
     c.rotate(-.318);
     const incl=sin(.274+pitch*.082);
     for(const [start,rad,shade,depth] of belt){
       const a=start+t*.066/(rad**1.5);
       const x=r*rad*cos(a),y=r*rad*sin(a)*incl;
       if(y<0&&hypot(x,y/.915)<r)continue;
       c.fillStyle=shade>.84?"#ffdea9":"#c5eaff";
       c.globalAlpha=alpha*(.22+.66*shade);
       const size=Math.max(.54,r*(.001+.004*depth**4));
       c.beginPath();c.arc(x,y,size,0,tau);c.fill();
       if(shade>.98)glow(x,y,size*6,"#d1eaff")
     }
   }
   if(step===2)links(r,t,angle,pitch);
   if(step===3){
     c.lineWidth=.9;
     for(let i=0;i<80;i++){
       const a=2.4+i*.024+t*.02;
       const b=r*(i%5===0?1.115:1.074);
       c.strokeStyle=i%5===0?"#ffe1c1":"#ff9b616e";
       c.beginPath();c.moveTo(r*1.05*cos(a),r*1.05*sin(a));c.lineTo(b*cos(a),b*sin(a));c.stroke()
     }
   }
   if(step===4)shield(r,t,pan);
   c.restore();
   if(layer){
     const u=r*(compact?.92:1),offset=step===3?-.52:step===5?-.31:step===6?-.24:-.5;
     const y=step===6?.03:step===5?.18:.43;
     const style=layer.style;
     style.setProperty("--alpha",alpha);style.setProperty("--r",u+"px");
     style.setProperty("--x",(cx+u*(offset+.055*pan+delta*.7))+"px");
     style.setProperty("--y",(cy+u*(y+.027*sin(t*.71)-delta*.82))+"px");
     style.setProperty("--rx",(4-pitch*9+delta*23)+"deg");
     style.setProperty("--ry",(step===6?7+pan*14:-16+sin(t*.72)*5+pan*11+delta*44)+"deg");
     style.setProperty("--rz",(-5+2*cos(t*.56)+delta*9)+"deg");
     if(step===3){
       let d="";
       for(let i=0;i<=55;i++){
         const f=i-t*8;
         d+=(i?"L":"M")+i*4+","+(35+6*sin(f*.34)+3*cos(f*.65)-24*(.5+.5*cos(f*.53))**7+4*sin(2.4*f)).toFixed(2)
       }
       signal.setAttribute("d",d)
     }
     if(step===7)style.setProperty("--loaded",(50+46*sin(t*.74))+"%")
   }
 }
 return animate
}
