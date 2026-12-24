// Runs in the web document. No access to browser commands or native IPC.
((actions)=>{
 const previous=window.__vantaPointer18;
 if(previous instanceof AbortController)previous.abort();
 if(!actions.length)return;
 const controller=new AbortController(), options={capture:true,signal:controller.signal};
 window.__vantaPointer18=controller;
 let origin,blockUntil=0;
 addEventListener("pointerdown",e=>{
  origin=e.isTrusted&&e.button===2&&e.pointerType==="mouse"&&!e.shiftKey?{x:e.clientX,y:e.clientY,id:e.pointerId}:null;
  blockUntil=0
 },options);
 addEventListener("pointercancel",()=>origin=null,options);
 addEventListener("blur",()=>origin=null,options);
 addEventListener("pointerup",e=>{
  if(!origin||!e.isTrusted||origin.id!==e.pointerId||e.button!==2)return;
  const dx=e.clientX-origin.x,dy=e.clientY-origin.y;
  origin=null;
  if(Math.max(Math.abs(dx),Math.abs(dy))<64)return;
  const command=actions[Math.abs(dx)>Math.abs(dy)?(dx<0?0:1):(dy<0?2:3)];
  if(!command||command==="off")return;
  blockUntil=performance.now()+350;
  if(command==="back")history.back();
  if(command==="forward")history.forward();
  if(command==="reload")location.reload();
  if(command==="up"||command==="down")scrollTo({top:command==="up"?0:document.documentElement.scrollHeight,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
 },options);
 addEventListener("contextmenu",e=>{if(e.isTrusted&&performance.now()<blockUntil)e.preventDefault()},options)
})(/*directions*/);