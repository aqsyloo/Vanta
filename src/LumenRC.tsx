import {proximity,rest} from "./lumenMotion";
import {spring} from "./hyperGlass";
import React,{useEffect,useRef,useState} from "react";

export function ReleaseCard({tr,done}:{tr:(ru:string,en:string)=>string;done:()=>void}) {
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const dialog=ref.current;dialog?.showModal();return ()=>dialog?.close()},[]);
 return <dialog ref={ref} className="release29" onCancel={done} aria-labelledby="rc-heading" onKeyDown={e=>e.stopPropagation()}>
    <div className="releaseCover29"><small>VANTA　 /　 Light</small>
    <h2 id="rc-heading">{tr("Новое в Light","New in Light")}</h2></div>
    <div className="releaseBody29">
      <b>{tr("Больше места для вкладок","More room for tabs")}</b>
      <p>{tr("Когда вкладок много, в панели остаются значки сайтов и название открытой страницы. Наведите курсор на значок, чтобы увидеть страницу.","When tabs fill the bar, the active title stays visible beside the site icons. Hover over an icon to preview the page.")}</p>
      <b>{tr("Свет и движение","Light and motion")}</b>
      <p>{tr("Подсветка следует за выбранной вкладкой. Перетащите вкладку, чтобы поменять порядок.","The highlight follows your selection. Drag a tab to reorder it.")}</p>
      <button type="button" onClick={done} autoFocus>{tr("Продолжить","Continue")}</button>
    </div>
 </dialog>
}
// Only a previously decoded still is composited on top. Never run two GPU scenes.
export function SceneFade({scene,enabled}:{scene:number;enabled:boolean}) {
  const prior=useRef(0);
  const [leaving,swap]=useState(0);
  React.useLayoutEffect(()=>{
    const last=prior.current;
    prior.current=enabled?scene:0;
    if(!enabled || last===scene || !last || !scene){swap(0);return}
    swap(last);
    const timer=setTimeout(()=>swap(0),450);
    return ()=>clearTimeout(timer);
  },[scene,enabled]);
  return leaving&&enabled?<div key={leaving} className="veil29" aria-hidden="true"
    style={{backgroundImage:"url('/continuum/scene"+leaving+".webp')"}}/>:null;
}
export function Dial({date}:{date:Date}){
 const min=date.getMinutes(),hour=date.getHours()%12;
 return <svg className="dial29" viewBox="0 0 42 42" aria-hidden="true">
   <circle cx="21" cy="21" r="20" fill="#ffffff0a" stroke="#fff6"/>
   <g stroke="currentColor" strokeLinecap="round">
     {Array.from({length:12},(_,i)=><path key={i} d="M21 4v2" transform={"rotate("+i*30+" 21 21)"} opacity={i%3?.45:1}/>)}
     <path strokeWidth="2.8" d="M21 21V12" transform={"rotate("+(hour*30+min*.5)+" 21 21)"}/>
     <path strokeWidth="1.75" d="M21 21V8" transform={"rotate("+min*6+" 21 21)"}/>
   </g>
   <circle cx="21" cy="21" r="2" fill="var(--accent)"/>
 </svg>
}
// Apply one transform per affected item. Read menu geometry only on entry or resize.
export function useDockLens(enabled:boolean,tempo:number,count:number,bounce=0){
 const ref=useRef<HTMLElement>(null);
 React.useLayoutEffect(()=>{
   const root=ref.current;
   if(!root || !enabled) return;
   const buttons=Array.from(root.querySelectorAll("button"));
   const nodes=buttons.map(el=>({el,center:0,lift:rest(0),phase:0}));
   let frame=0,prev=0,origin=0,dirty=true,clientX:number|undefined;
   const render=(now:number)=>{
     frame=0;
     if(dirty && clientX!==undefined){
       // Read only the untransformed layout. Lifting an icon cannot move its hit box.
       origin=root.getBoundingClientRect().left;
       for(const n of nodes)n.center=n.el.offsetLeft+n.el.offsetWidth/2;
       dirty=false;
     }
     const dt=prev?Math.min(64,Math.max(1,now-prev)):8;
     prev=now;
     let running=false;
     for(const n of nodes){
       const goal=clientX===undefined ? 0 : proximity(clientX-origin-n.center);
       if(n.lift.x===goal && n.lift.v===0)continue;
       n.lift=spring(n.lift,goal,dt,Math.min(260,tempo*.85),bounce);
       if(Math.abs(n.lift.x-goal)<.001 && Math.abs(n.lift.v)<.0001)n.lift=rest(goal);
       else running=true;
       const next=Math.round(1000*n.lift.x)/1000;
       if(next!==n.phase){
         n.phase=next;
         if(next===0)n.el.style.removeProperty("--lift29");
         else n.el.style.setProperty("--lift29",String(next));
       }
     }
     if(running)frame=requestAnimationFrame(render);
     else prev=0;
   };
   const queue=()=>{if(!frame)frame=requestAnimationFrame(render)};
   const move=(e:PointerEvent)=>{if(e.pointerType!=="touch"){clientX=e.clientX;queue()}};
   const end=()=>{clientX=undefined;queue()};
   const resize=()=>{dirty=true;if(clientX!==undefined)queue()};
   const observer=new ResizeObserver(resize);observer.observe(root);
   root.addEventListener("pointermove",move,{passive:true});
   root.addEventListener("pointerleave",end);
   window.addEventListener("resize",resize);
   return ()=>{
     cancelAnimationFrame(frame);observer.disconnect();
     root.removeEventListener("pointermove",move);root.removeEventListener("pointerleave",end);
     window.removeEventListener("resize",resize);
     for(const {el} of nodes)el.style.removeProperty("--lift29");
   };
 },[enabled,tempo,count,bounce]);
 return ref;
}

// Attach the sheet to the actual pill, even when the window is moved or scaled.
// Clip one outline for the rim, backdrop and tint. Labels are never stretched.
export function useIslandReveal(open:boolean, tempo:number, hide:()=>void, bounce=0) {
 const pill=useRef<HTMLDivElement>(null), sheet=useRef<HTMLDivElement>(null);
 const reveal=useRef<Animation|null>(null);
 const close=React.useCallback(()=>{
   const animation=reveal.current;
   if(!animation || !sheet.current || animation.playState==="idle"){hide();return}
   if(animation.playbackRate<0)return;
   animation.onfinish=hide;
   animation.playbackRate=-1.35;
   animation.play();
 },[hide]);
 React.useLayoutEffect(()=>{
   const root=pill.current,body=sheet.current;
   if(!root||!body||!open||!tempo)return;
   const a=root.getBoundingClientRect(),b=body.getBoundingClientRect();
   if(a.width<1||a.height<1||b.width<1||b.height<1)return;
   const x=a.left+a.width/2-b.left-b.width/2,y=a.top-b.top;
   const side=Math.max(0,(b.width-a.width)/2),bottom=Math.max(0,b.height-a.height);
   const duration=Math.min(315,Math.round(tempo*1.14));
   const frames=Array.from({length:21},(_,i)=>{
     const t=i/20;
     const q=1-spring(rest(0),1,t,1,bounce).x;
     const margin=Math.max(0,(t-.48)*115);
     const edge=(side*q-margin)+"px";
     return {
       transform:"translate3d("+x*q+"px,"+y*q+"px,0)",
       clipPath:"inset("+(-margin)+"px "+edge+" "+(bottom*q-margin)+"px round "+(27-10*q+margin)+"px)",
       opacity:Math.min(1,.22+t*3.4)
     };
   });
   const animation=body.animate(frames,{duration,easing:"linear",fill:"backwards"});
   reveal.current=animation;
   return ()=>{
     animation.onfinish=null;animation.cancel();reveal.current=null;
   };
 },[open,tempo,bounce]);
 return {pill,sheet,close};
}
