import React from "react";
import {Leaf, Gamepad2, Gem, SlidersHorizontal, Laptop, ArrowUpRight, Check, Download, ShieldCheck} from "lucide-react";
import {profiles,parseLook,percent} from "./beta";
import type {Data} from "./ui";
import {scenes} from "./continuum";
type Tr=(ru:string,en:string)=>string;
type Settings={db:Data;save:(v:Partial<Data>)=>void;tr:Tr};
const icons=[Gem,SlidersHorizontal,Gamepad2,Leaf];
export function Engines({db,tr,save}:Settings) {
  const hints=[tr("Обои до 60 кадров/с. При высокой нагрузке частота снижается.","Wallpapers up to 60 fps. A busy system lowers the frame rate."),
    tr("Эффекты учитывают заряд и загрузку системы.","Effects adapt to battery and system load."),
    tr("Игровой режим постоянно активен. Применяются настройки игр ниже.","Gaming stays on and uses the settings below."),
    tr("Статичные обои, меньше анимаций и ранний сон фоновых вкладок.","Still wallpapers, less motion and earlier idle tab sleep.")];
  return <div className="engine28">
    <strong>{tr("Профиль производительности","Performance profile")}</strong>
    <div>{profiles.map((label,i)=>{
      const Icon=icons[i];
      return <button key={label} aria-pressed={db.profile28===label} onClick={()=>save({profile28:label})}>
        <Icon size={18}/><span>{label}</span>{db.profile28===label&&<Check size={14}/>}
      </button>
    })}</div>
    <p>{hints[profiles.indexOf(db.profile28)]}</p>
  </div>
}
export function MotionControls({db,save,tr}:Settings) {
  return <div className="timing28"><span>{tr("Переходы","Transitions")}</span>
    {[0,135,210,295].map((tempo,i)=><button key={i} aria-pressed={tempo===db.tempo}
      onClick={()=>save({tempo})}>{[tr("Выкл.","Off"),tr("Быстро","Fast"),tr("Плавно","Smooth"),tr("Мягко","Gentle")][i]}</button>)}
  </div>
}
export function LookCard({value,apply,cancel,tr}:{value:string;apply:(v:ReturnType<typeof parseLook>)=>void;cancel:()=>void;tr:Tr}){
  const look=parseLook(value);
  if(!look)return null;
  return <div className="look28">
    <img alt="" src={"/continuum/scene"+look.scene+".webp"}/>
    <div><b>{scenes[look.scene-1]} · {look.material26}</b>
      <p>{tr("Заменить фон этого пространства и материал браузера?","Replace this space’s background and the browser material?")}</p>
      <button onClick={()=>{apply(look);cancel()}}>{tr("Применить","Apply")}</button>
      <button onClick={cancel}>{tr("Отмена","Cancel")}</button>
    </div>
  </div>
}
export function Inbound({items,open,tr}:{items:{url:string;at:number}[];open:(key:string)=>void;tr:Tr}){
  return <div className="incoming28">
    {items.length?items.slice(0,3).map(({url})=><button key={url} title={url} onClick={()=>open(url)}>
      <Laptop size={14}/><span>{new URL(url).hostname}</span><ArrowUpRight size={14}/>
    </button>):<button onClick={()=>open("")}>{tr("Открыть VANTA Link","Open VANTA Link")}<ArrowUpRight size={14}/></button>}
  </div>
}
export function Activity28({tr,progress,meter,install,open}:{
 tr:Tr;progress?:{done:number;total:number};meter?:{percent:number};install:string;open:(p:string)=>void}){
 const download=progress?percent(progress.done,progress.total):null;
 if(!progress&&install!=="fetching"&&install!=="staged")return null;
 return <div className="activity28">
  {progress&&<button onClick={()=>open("downloads")}><Download size={15}/>{tr("Загрузки","Downloads")}
    {download!==null&&<><progress max="100" value={download}/>{download}%</>}</button>}
  {["fetching","staged"].includes(install)&&<button onClick={()=>open("settings")}><ShieldCheck size={15}/> VANTA · {install==="staged"?tr("Готово к установке","Ready to install"):(meter?.percent??0)+"%"}</button>}
 </div>
}
