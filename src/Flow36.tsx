import React,{useState,useRef,useEffect} from "react";
import {ArrowUpRight,ArrowDownLeft,Check,Columns2,Grid2X2,LayoutPanelLeft,Maximize2,RotateCcw} from "lucide-react";
import {Placement37} from "./Motion37.tsx";
import type {MotionSettings37} from "./motion37.ts";
import {percent36,select36,swap36,type Page36,type Ratio36} from "./flow36.ts";

type Props={config:MotionSettings37;set:(p:Partial<MotionSettings37>)=>void;place:(id:number)=>void;tr:(ru:string,en:string)=>string;rows:Page36[];tiles:number[];initial:Ratio36;
  apply:(ids:number[],dimensions:Ratio36)=>void;float:(t:Page36)=>void;advanced:()=>void};
const host=(t:Page36)=>{try{return new URL(t.url).host}catch{return ""}};
export function Flow36({tr,rows,tiles,initial,apply,float,advanced,config,set,place}:Props){
  const [picked,pick]=useState(()=>select36(tiles,rows,tiles.length));
  const [size,resize]=useState(initial);
  const selected=picked.map(id=>rows.find(t=>t.id===id&&!t.detached&&t.url)).filter((t):t is Page36=>!!t);
  const ids=selected.map(t=>t.id),count=ids.length;
  const eligible=rows.filter(t=>t.url&&!t.detached);
  function toggle(t:Page36){
    if(ids.includes(t.id))pick(ids.filter(v=>v!==t.id));
    else if(count<4)pick([...ids,t.id]);
  }
  return <div className="flow36">
    <div className="bar36">
      <b>{tr("Раскладка","Layout")}</b>
      {[2,3,4].map((n,i)=><button key={n} disabled={eligible.length<n} aria-pressed={count===n}
        onClick={()=>pick(select36(ids,rows,n))}>{[<Columns2/>,<LayoutPanelLeft/>,<Grid2X2/>][i]}{n}</button>)}
      <button title={tr("Равные доли","Equal sizes")} onClick={()=>resize({x:50,y:50})}><RotateCcw/>50%</button>
    </div>
    <div className="canvas36">
      <div className="panes36" style={{gridTemplateColumns:count<2?"1fr":size.x+"fr "+(100-size.x)+"fr",
        gridTemplateRows:count<3?"1fr":size.y+"fr "+(100-size.y)+"fr"}}>
        {selected.map((t,i)=><button key={t.id} title={tr("Сделать основной","Make primary")}
          style={i===1&&count===3?{gridArea:"1/2/3/3"}:undefined} onClick={()=>pick(swap36(ids,i))}>
          <b>{i+1}</b><span>{t.title||host(t)}</span></button>)}
        {!count&&<p>{tr("Выберите страницы ниже","Choose pages below")}</p>}
      </div>
      <div className="sizes36">
        {(["x","y"] as const).map(axis=><label key={axis}><span>{axis==="x"?tr("Ширина","Width"):tr("Высота","Height")}<b>{size[axis]}%</b></span>
          <input type="range" min="28" max="72" disabled={count<(axis==="x"?2:3)} value={size[axis]}
            onChange={e=>resize({...size,[axis]:percent36(+e.target.value)})}/></label>)}
      </div>
    </div>
    <small>{eligible.length<2?tr("Откройте хотя бы две страницы для разделения окна.","Open at least two pages to split the window."):
      tr("Нажмите плитку, чтобы сделать её основной. Стрелка открывает отдельное окно.","Click a tile to make it primary. The arrow opens a floating window.")}</small>
    <Placement37 {...{config,set,tr}}/>
    <div className="list36">
      {rows.filter(t=>t.url).map(t=><div key={t.id}>
        <button aria-pressed={ids.includes(t.id)} disabled={t.detached||(!ids.includes(t.id)&&count>=4)} onClick={()=>toggle(t)}>
          <b>{ids.includes(t.id)?ids.indexOf(t.id)+1:"+"}</b><span>{t.title||host(t)}</span><small>{host(t)}</small></button>
        {t.detached&&<button className="reposition37" onClick={()=>place(t.id)}>{tr("Разместить","Position")}</button>}
        <button disabled={t.pending} aria-label={(t.detached?tr("Вернуть ","Return "):tr("В отдельное окно ","Float "))+(t.title||host(t))}
          title={t.pending?tr("Сначала загрузите страницу","Load this page first"):t.detached?tr("Вернуть вкладку","Return tab"):tr("В отдельное окно","Float tab")}
          onClick={()=>float(t)}>{t.detached?<ArrowDownLeft/>:<ArrowUpRight/>}</button>
      </div>)}
    </div>
    <div className="bar36 bottom36">
      <button onClick={advanced}>{tr("Сохранённые раскладки","Saved layouts")}</button>
      {tiles.length>1&&<button onClick={()=>apply(tiles.slice(0,1),size)}><Maximize2/>{tr("Одна","Single")}</button>}
      <button className="go36" disabled={count<2} onClick={()=>apply(ids,size)}><Check/>{tr("Разделить","Split")} · {count}</button>
    </div>
  </div>
}

// Paint at most 24 frames per second, with no rendering loop for a still scene.
export function Aurora36({live,paused=false}:{live:boolean;paused?:boolean}){
  const node=useRef<HTMLCanvasElement>(null),clock=useRef(0);
  useEffect(()=>{
    const canvas=node.current!,c=canvas.getContext("2d");if(!c)return;
    let px=0,py=0,x=0,y=0,last=0,frame=0;
    const move=(e:PointerEvent)=>{px=e.clientX/innerWidth-.5;py=e.clientY/innerHeight-.5};
    function paint(){
      const w=canvas.width,h=canvas.height;
      if(!w||!h||!c)return;
      const t=live?clock.current:0,hour=new Date().getHours();
      const colors=hour<6||hour>=20?["#6d72ff","#bd6eff","#3deddb"]:hour<16?["#437dff","#5ad3ff","#7affcf"]:["#7251ff","#f494d2","#54ddee"];
      const bg=c.createLinearGradient(0,0,0,h);
      bg.addColorStop(0,"#070d24");bg.addColorStop(.55,"#151632");bg.addColorStop(1,"#040b19");
      c.fillStyle=bg;c.fillRect(0,0,w,h);
      for(let j=0;j<125;j++){
        c.fillStyle="rgba(208,231,255,"+(.3+.23*Math.cos(j+t))+")";
        c.fillRect((j*.61803399%1)*w,((j+2)*.713519%1)*h,1.5,1.5)
      }
      c.globalCompositeOperation="screen";
      colors.forEach((color,k)=>{
        const glow=c.createRadialGradient(w*(.18+.32*k+.15*x),h*(.27+.11*k),0,w*(.18+.32*k+.15*x),h*(.27+.11*k),w*.56);
        glow.addColorStop(0,color+"42");glow.addColorStop(1,color+"00");
        c.fillStyle=glow;c.fillRect(0,0,w,h);
        for(let i=0;i<42;i++){
          const a=i/42;
          c.beginPath();
          for(let j=-1;j<=91;j++){
            const u=j/90;
            const v=.34+.125*k+.17*Math.sin(6*u+.7*k+t*.42+x)+.085*Math.cos(9*u+t*.29+1.6*k)
              +a*a*(.19+.11*Math.sin(8*u+k+t*.55))+.13*y;
            c.lineTo(u*w,v*h);
          }
          c.strokeStyle=color;c.globalAlpha=(1-a)*.16+.014;
          c.lineWidth=Math.max(.85,h*(.00085+.013*a));c.stroke();
        }
        c.globalAlpha=1;
      });
      c.globalCompositeOperation="source-over";
    }
    const resize=()=>{canvas.width=Math.min(1680,canvas.clientWidth);canvas.height=Math.min(1080,canvas.clientHeight);paint()};
    const tick=(ms:number)=>{
      if(ms-last>=1000/24){
        clock.current+=Math.min(70,ms-last)/1000;last=ms;
        x+=(px-x)*.12;y+=(py-y)*.12;paint();
      }
      frame=requestAnimationFrame(tick);
    };
    const obs=new ResizeObserver(resize);obs.observe(canvas);resize();
    if(live&&!paused){window.addEventListener("pointermove",move,{passive:true});frame=requestAnimationFrame(tick)}
    return ()=>{obs.disconnect();cancelAnimationFrame(frame);window.removeEventListener("pointermove",move)};
  },[live,paused]);
  return <canvas aria-hidden="true" ref={node} className="aurora36"/>;
}
export function Wallpaper36({mode,change,quiet,tr}:{mode:number;change:(n:number)=>void;quiet:boolean;tr:Props["tr"]}){
  return <div className="flow36">
    <div className="sample36"><Aurora36 live={mode!==2&&!quiet}/></div>
    <div className="bar36">{[tr("Обычный фон","Original"),tr("Живой","Live"),tr("Статичный","Still")].map((s,i)=>
      <button key={i} onClick={()=>change(i)} aria-pressed={i===mode}>{i===mode&&<Check/>}{s}</button>)}</div>
    <small>{quiet?tr("Анимация приостановлена настройками движения или питания.","Motion or power settings paused the animation."):
      tr("Живой фон реагирует на курсор и время суток. Выбор сохраняется для новых вкладок.","The live sky follows the pointer and local time. Your choice is saved for new tabs.")}</small>
  </div>
}
