"use strict";
// The existing sphere shader in orbit.js owns the materials. This scene owns
// the camera, frame scheduling and the hand-off to the photography chapters.
const space=document.querySelector("#cosmos"),fallback=document.querySelector("#stillWorld");
const tones=["#111322","#407bd8","#ab5438","#ffe2a2","#4388ea","#a79481","#eaab4d","#6dc8dc"];
let gl,renderPlanet,warmNext,D=1,time=0,yaw=0,pitch=0,dirty=false,velocity=0;
let wake=()=>{};
function orbitCamera(motion) {
 const home=document.getElementById("home");
 const ctx=fallback.getContext("2d");
 if(window.offlineWorlds)sources17.splice(0,window.offlineWorlds.length,...window.offlineWorlds);
 let width=0,height=0,then=0,start=0,raf=0,showing=false,visible=true;
 let old=0,current=0,turn=1,x=0,y=0,serial=0,scale=1,stopped=false,ready;
 const reduced=()=>motion.matches||stopped;
 function size(){
   width=home.clientWidth;height=home.clientHeight;
   D=Math.min(window.devicePixelRatio||1,1.65,2050/width);
   for(const c of [space,fallback]){c.width=Math.round(width*D);c.height=Math.round(height*D)}
   if(gl)gl.viewport(0,0,space.width,space.height);
   ctx.setTransform(D,0,0,D,0,0);dirty=true;wake()
 }
 function animate(now){
   raf=0;if(!showing||!visible||document.hidden||!current||!renderPlanet)return;
   const dt=Math.max(0,Math.min(.06,(now-then)/1000));
   if(!dirty&&!old&&dt<1/28){wake();return}
   then=now;dirty=false;
   const still=reduced();
   if(!still)time+=dt;
   const at=old&&!still?Math.min(1,Math.max(0,(now-start)/1250)):1;
   const k=at*at*(3-2*at);
   const compact=width<=760;
   const centerX=width*(compact?.51:.723),centerY=height*(compact?.32:.48);
   const base=compact?Math.min(width*.32,height*.168):Math.min(width*.209,height*.315);
   if(gl)gl.clear(gl.COLOR_BUFFER_BIT);else ctx.clearRect(0,0,width,height);
   const step=1-Math.exp(-dt*6.4);
   yaw+=(x-yaw)*step;pitch+=(y-pitch)*step;
   const draw=(body,travel,a)=>{
     let r=base*(body===8||body===3?(compact?.75:.865):body===7?.86:1);
     const leaving=travel>0;
     const z=Math.abs(travel);
     const cx=centerX-turn*travel*width*(compact?.84:.74)+(still?0:x*12);
     const cy=centerY+Math.sin(z*1.7)*height*(leaving?.18:-.14)+(still?0:y*8+3*Math.sin(.53*time));
     const zoom=leaving?1+2.35*z*z:1-.73*z;
     renderPlanet(body,cx,cy,r*zoom*scale,a)
   };
   if(old&&k<1)draw(old,k,Math.max(0,1-k*1.45));
   draw(current,k-1,old?Math.min(1,k*1.6):1);
   if(k===1){old=0;home.dataset.sphere=String(current)}
   home.style.setProperty("--drift",String(k));
   if(!still&&(gl||old||Math.abs(x-yaw)>.004))wake()
 }
 wake=()=>{if(!raf&&visible&&showing&&!document.hidden)raf=requestAnimationFrame(animate)};
 function init(){
   if(!ready)ready=Promise.all([0,5,10].map(load17)).then(ok=>{
     try{if(ok.every(Boolean))initGPU();else useFallback()}
     catch{useFallback()}
     size();
   });
   return ready
 }
 async function show(index,direction,hero){
   const key=++serial;
   showing=true;turn=direction;
   const body=hero?8:index+1;
   const need=body===4?[4,8,9]:[body===8?3:body];
   const [,good]=await Promise.all([init(),Promise.all(need.map(load17))]);
   if(key!==serial)return;
   if(gl&&!good.every(Boolean))useFallback();
   const before=current;
   old=before===body?0:before;current=body;start=performance.now();scale=1;
   dirty=true;delete home.dataset.sphere;
   home.dataset.renderer=gl?"WebGL":"preview";
   wake();
 }
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;wake()},{threshold:.01}).observe(home);
 window.addEventListener("resize",size);
 document.addEventListener("visibilitychange",wake);
 motion.addEventListener("change",()=>{dirty=true;wake()});
 space.addEventListener("webglcontextlost",e=>{e.preventDefault();useFallback();home.dataset.renderer="preview";dirty=true;wake()});
 return {
   show,
   hide(){serial++;current=old=0;showing=false;delete home.dataset.sphere;cancelAnimationFrame(raf);raf=0},
   pan(a,b){if(reduced())return;x=a;y=b;dirty=true;wake()},

   stop(v){stopped=v;dirty=true;wake()},
   zoom(v){scale=v;dirty=true;wake()}
 }
}
