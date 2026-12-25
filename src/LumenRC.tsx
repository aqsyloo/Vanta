import React,{useEffect,useRef,useState} from "react";

export function ReleaseCard({tr,done}:{tr:(ru:string,en:string)=>string;done:()=>void}) {
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const dialog=ref.current;dialog?.showModal();return ()=>dialog?.close()},[]);
 return <dialog ref={ref} className="release29" onCancel={done} aria-labelledby="rc-heading" onKeyDown={e=>e.stopPropagation()}>
    <section><small>VANTA　 /　 2.0.0 RC</small>
    <h2 id="rc-heading">{tr("Новое в Lumen","New in Lumen")}</h2></section>
    <article>
      <b>{tr("12 новых живых обоев","12 new live wallpapers")}</b>
      <p>{tr("Откройте название обоев слева на новой вкладке. Посмотрите результат перед применением и включите Zen, чтобы оставить только логотип и поиск.","Select the wallpaper name on a new tab to preview a scene. Turn on Zen to keep just the logo and search.")}</p>
      <b>VANTA Link 4.1</b>
      <p>{tr("Нажмите правой кнопкой на вкладку HTTPS и выберите «Отправить на устройство». Получатель подтверждает передачу.","Right-click an HTTPS tab and choose Send to device. The recipient confirms the transfer.")}</p>
      <button onClick={done} autoFocus>{tr("Продолжить","Continue")}</button>
    </article>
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
export function useDockLens(enabled:boolean){
 const ref=useRef<HTMLElement>(null);
 useEffect(()=>{
   const root=ref.current;
   if(!root||!enabled)return;
   let frame=0,x=0;
   let nodes:{el:HTMLElement;center:number;phase:string}[]=[];
   function layout(){
     nodes=Array.from(root!.querySelectorAll<HTMLElement>("button")).map(el=>{
       const rect=el.getBoundingClientRect();
       return {el,center:rect.left+rect.width/2,phase:""};
     });
   }
   function render(){
     frame=0;
     for(const node of nodes){
       const d=Math.min(1,Math.abs(node.center-x)/91);
       const strength=(1+Math.cos(Math.PI*d))/2;
       const next=strength.toFixed(2);
       if(node.phase===next)continue;
       node.phase=next;
       node.el.style.setProperty("--lift29",next);
     }
   }
   const move=(e:PointerEvent)=>{
     if(e.pointerType==="touch")return;
     if(!nodes.length)layout();
     x=e.clientX;
     if(!frame)frame=requestAnimationFrame(render);
   };
   const end=()=>{
     cancelAnimationFrame(frame);frame=0;
     for(const n of nodes)n.el.style.removeProperty("--lift29");
     nodes=[];
   };
   root.addEventListener("pointermove",move,{passive:true});
   root.addEventListener("pointerleave",end);
   window.addEventListener("resize",end);
   return ()=>{end();root.removeEventListener("pointermove",move);root.removeEventListener("pointerleave",end);window.removeEventListener("resize",end)};
 },[enabled]);
 return ref;
}
