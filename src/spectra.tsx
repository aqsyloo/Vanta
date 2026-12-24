import React,{useEffect,useRef,useState} from "react";
import {Activity,MousePointer2,RotateCcw} from "lucide-react";
import type {Data} from "./ui";
import type {Tr} from "./eclipse";

export const spectra={gestures18:false,directions18:["back","forward","up","down"],frameTarget:60,smartRest:true};
export function Gestures({db,save,tr}:{db:Data;save:(x:Partial<Data>)=>void;tr:Tr}){
 const options={back:tr("Назад","Back"),forward:tr("Вперёд","Forward"),up:tr("К началу страницы","Page top"),down:tr("В конец страницы","Page end"),reload:tr("Обновить","Reload"),off:tr("Нет","Off")};
 return <details className="advanced13 controls18"><summary><MousePointer2 size={16}/> {tr("Жесты мышью","Mouse gestures")} · {db.gestures18?tr("Вкл","On"):tr("Выкл","Off")}</summary>
 <label>{tr("Удерживайте правую кнопку и тяните на странице","Hold the right button and drag on a page")}<input type="checkbox" checked={db.gestures18} onChange={e=>save({gestures18:e.target.checked})}/></label>
 {["←","→","↑","↓"].map((direction,i)=><label key={i}>{direction}<select disabled={!db.gestures18} aria-label={direction} value={db.directions18[i]} onChange={e=>save({directions18:db.directions18.map((v,k)=>i===k?e.target.value:v)})}>{Object.entries(options).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>)}
 <button onClick={()=>save({directions18:spectra.directions18})}><RotateCcw/>{tr("Сбросить","Reset")}</button></details>
}
export function FrameMonitor({db,save,tr}:{db:Data;save:(x:Partial<Data>)=>void;tr:Tr}){
 const [series,set]=useState<number[]>([]),[live,run]=useState(false);
 const samples=useRef<number[]>([]);
 useEffect(()=>{
  if(!live)return;
  samples.current=[];let start=0,previous=0,last=0,id=0;
  function tick(now:number){
   if(document.hidden){run(false);return}
   if(!start)start=now;
   if(previous>0)samples.current.push(now-previous);
   previous=now;
   if(now-last>220||now-start>=5000){set([...samples.current]);last=now}
   if(now-start>=5000)run(false);else id=requestAnimationFrame(tick)
  }
  id=requestAnimationFrame(tick);return ()=>cancelAnimationFrame(id)
 },[live])
 const budget=1000/db.frameTarget,slow=series.filter(n=>n>budget*1.35).length, total=series.reduce((a,b)=>a+b,0);
 return <div className="frame18"><div><strong><Activity size={17}/> Frame Monitor</strong>
 <select aria-label={tr("Целевая частота","Target refresh rate")} value={db.frameTarget} onChange={e=>save({frameTarget:+e.target.value})}>{[60,90,120,144,165,240].map(n=><option value={n} key={n}>{n} Hz</option>)}</select>
 <button onClick={()=>run(!live)}>{live?tr("Стоп","Stop"):tr("Замер 5 с","Sample 5s")}</button></div>
 {total>0&&<><div className="bars18">{series.slice(-100).map((n,k)=><i key={k} style={{height:Math.min(100,n/budget*46)+"%",background:n>budget*1.35?"#f5bb83":"var(--accent)"}}/>)}</div>
 <small>{(1000*series.length/total).toFixed(1)} fps · {slow}/{series.length} {tr("интервалов дольше","intervals over")} {(budget*1.35).toFixed(1)} {tr("мс","ms")}</small></>}
 <p>{tr("Кадры интерфейса браузера. Частота игры измеряется отдельно.","Browser interface frames. Game frame rates are separate.")}</p></div>
}