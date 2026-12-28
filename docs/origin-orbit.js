"use strict";
// orbit.js supplies the GPU materials and the canvas fallback.
const space=document.querySelector("#cosmos"),fallback=document.querySelector("#stillWorld");
const tones=["#111322","#407bd8","#ab5438","#ffe2a2","#4388ea","#a79481","#eaab4d","#6dc8dc"];
let gl,renderPlanet,warmNext,D=1,time=0,yaw=0,pitch=0,dirty=false,velocity=0;
let wake=()=>{};
const smoothFlight=x=>{
 const a=Math.max(0,Math.min(1,x));
 return a*a*(3-2*a)
};

function orbitCamera(motion,bodies,onFrame) {
 const home=document.getElementById("home"),ctx=fallback.getContext("2d");
 const sky=document.getElementById("stars"),near=document.getElementById("nearStars");
 const bloom=document.querySelector(".bloom");
 if(window.offlineWorlds)sources17.splice(0,window.offlineWorlds.length,...window.offlineWorlds);
 const count=bodies.length,wrap=i=>(i+count)%count;
 let width=0,height=0,then=0,raf=0,visible=true,ready=false,started=false;
 let position=0,target=0,previous=-1,scale=1,stopped=false,x=0,y=0,pan=0;
 const pending=new Map();

 // Cache decoded maps and prepare the adjacent planets before they enter the frame.
 function preload(i){
   const body=bodies[wrap(i)],map=body===8?3:body;
   if(!pending.has(map)){
     const ids=map===4?[4,8,9]:map===3?[3,10]:[map];
     pending.set(map,Promise.all(ids.map(load17)).then(ok=>{
       if(gl&&!ok.every(Boolean))useFallback();
       if(gl)warmNext?.(map);
       return ok.every(Boolean)
     }))
   }
   return pending.get(map)
 }
 function stars(){
   let seed=99;
   const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   const far=sky.getContext("2d"),close=near.getContext("2d");
   for(const c of [far,close]){
     c.canvas.width=Math.round(width*D);c.canvas.height=Math.round(height*D);
     c.setTransform(D,0,0,D,0,0)
   }
   for(let i=0;i<720;i++){
     far.fillStyle="rgba(220,241,255,"+rand()*.85+")";far.beginPath();
     far.arc(rand()*width,rand()*height,.18+rand(),0,Math.PI*2);far.fill()
   }
   for(let i=0;i<Math.min(290,width*height/4100);i++){
     const x=rand()*width,y=rand()*height,r=.3+rand()**3*1.35;
     const glow=close.createRadialGradient(x,y,0,x,y,6*r);
     glow.addColorStop(0,"#ffffffbd");glow.addColorStop(.14,"#d1e4ff55");glow.addColorStop(1,"#dae3ff00");
     close.fillStyle=glow;close.fillRect(x-6*r,y-6*r,r*12,r*12)
   }
 }
 function size(){
   width=home.clientWidth;height=home.clientHeight;
   D=Math.min(window.devicePixelRatio||1,1.65,2050/width,Math.sqrt(2350000/(width*height)));
   for(const c of [space,fallback]){c.width=Math.round(width*D);c.height=Math.round(height*D)}
   if(gl)gl.viewport(0,0,space.width,space.height);
   ctx.setTransform(D,0,0,D,0,0);
   stars();dirty=true;wake()
 }
 // Lumen's arc and depth curve, anchored to Origin's desktop and phone layouts.
 function draw(i){
   const body=bodies[wrap(i)],d=position-i,arc=Math.sin(d*Math.PI);
   const away=smoothFlight((d-.08)/.88),enter=smoothFlight((-d-.06)/.92);
   const compact=width<=760&&!(width>=500&&height<=490);
   const base=compact?Math.min(width*.32,height*.168):Math.min(width*.209,height*.315);
   const radius=base*(body===8||body===3?(compact?.75:.865):body===7?.86:1);
   const cx=width*((compact?.51:.723)+away*.72-enter*.16+arc*.038)+pan*12;
   const cy=height*((compact?.32:.48)-away*.16+enter*.116+arc*.052)+pitch*8+3*Math.sin(.53*time);
   yaw=pan+.08*Math.sin(time*.12)+d*.49;
   const zoom=1+(scale-1)*smoothFlight(1-2*Math.abs(d));
   renderPlanet(body,cx,cy,radius*zoom*(1+away*1.55-enter*.84),1-smoothFlight((Math.abs(d)-.24)/.76))
 }
 function animate(now){
   raf=0;
   if(!visible||document.hidden||!ready)return;
   const dt=Math.max(.001,Math.min(.06,(now-then)/1000));
   const reduced=motion.matches,goal=reduced?Math.round(target):target;
   if(!dirty&&position===goal&&dt<1/30){wake();return}
   then=now;dirty=false;
   const old=position;
   position=reduced?goal:position+(goal-position)*(1-Math.exp(-dt/.145));
   if(Math.abs(position-goal)<.001)position=goal;
   velocity=(position-old)/dt;
   if(!reduced&&!stopped)time+=dt;
   const step=1-Math.exp(-dt*6.4);
   pan=reduced?0:pan+(x-pan)*step;pitch=reduced?0:pitch+(y-pitch)*step;
   const n=Math.round(position),index=wrap(n);
   if(position!==previous){
     const drift=reduced?0:Math.sin(position*Math.PI)**2;
     sky.style.transform="scale("+(1+.055*drift)+")";
     near.style.transform="translate3d("+(-1.6*drift)+"%,"+(1.45*drift)+"%,0) scale("+(1+.34*drift)+")";
     near.style.opacity=String(.56+.36*drift);
     bloom.style.opacity=String(1-.9*drift);
     onFrame(index,position-n);
     if(previous===-1||Math.round(previous)!==n){
       preload(n);preload(n+1);preload(n-1)
     }
     previous=position
   }
   if(gl)gl.clear(gl.COLOR_BUFFER_BIT);else ctx.clearRect(0,0,width,height);
   // The approaching planet sits behind the departing foreground planet.
   draw(Math.ceil(position));
   if(!Number.isInteger(position))draw(Math.floor(position));
   const renderer=gl?"WebGL":"preview";
   if(home.dataset.renderer!==renderer)home.dataset.renderer=renderer;
   if(Number.isInteger(position)&&position===goal){
     const sphere=String(bodies[index]);
     if(home.dataset.sphere!==sphere)home.dataset.sphere=sphere
   }else if(home.dataset.sphere)delete home.dataset.sphere;
   if(position!==goal||(!reduced&&((gl&&!stopped)||Math.abs(x-pan)+Math.abs(y-pitch)>.003)))wake()
 }
 wake=()=>{if(!raf&&ready&&visible&&!document.hidden)raf=requestAnimationFrame(animate)};
 async function init(){
   const ok=await Promise.all([load17(0),load17(5),load17(10),preload(Math.round(target))]);
   try{if(ok.every(Boolean))initGPU();else useFallback()}catch{useFallback()}
   ready=true;size()
 }
 function seek(value,jump=false,loop=0){
   target=value;
   if(jump||!started){position=target;previous=-1}
   else if(loop)position-=loop*count;
   if(!started){started=true;init()}
   if(position!==target||jump)delete home.dataset.sphere;
   preload(Math.floor(value));preload(Math.ceil(value));
   dirty=true;wake()
 }
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible){dirty=true;wake()}},{threshold:0}).observe(home);
 new ResizeObserver(()=>{if(ready)size()}).observe(home);
 document.addEventListener("visibilitychange",()=>{dirty=true;wake()});
 motion.addEventListener("change",()=>{dirty=true;wake()});
 space.addEventListener("webglcontextlost",e=>{e.preventDefault();useFallback()});
 return {
   seek,
   pan(a,b){x=a;y=b;dirty=true;wake()},
   stop(v){stopped=v;dirty=true;wake()},
   zoom(v){scale=v;dirty=true;wake()}
 }
}
