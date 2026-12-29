import React,{useState,useLayoutEffect,useRef} from "react";
import {ArrowDownLeft,ArrowUpRight,Check,Columns2,PanelLeft,PanelRight,RefreshCw,RotateCcw} from "lucide-react";
import {motionDefaults37,frames37,type MotionSettings37} from "./motion37.ts";
import type {Data} from "./ui";

type Tr=(ru:string,en:string)=>string;
type Settings={config:MotionSettings37;set:(p:Partial<MotionSettings37>)=>void;tr:Tr};
export function Placement37({config,set,tr}:Settings){
  return <div className="placement37">
    <div role="group" aria-label={tr("Положение окна","Window position")}>
      {[tr("Слева","Left"),tr("Центр","Center"),tr("Справа","Right")].map((s,i)=>
        <button key={i} aria-pressed={i===config.slot} title={s} onClick={()=>set({slot:i})}>
        {[<PanelLeft/>,<Columns2/>,<PanelRight/>][i]}{s}</button>)}
    </div>
    <div role="group" aria-label={tr("Размер окна","Window size")}>
      {["S","M","L"].map((s,i)=><button key={s} aria-pressed={i===config.size}
        onClick={()=>set({size:i})}>{s}</button>)}
    </div>
  </div>
}
function Vista37({sun}:{sun:boolean}){
  return <svg viewBox="0 0 530 188" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="sky37" x2="0.35" y2="1">
        <stop stopColor={sun?"#482157":"#141c54"}/><stop offset=".6" stopColor={sun?"#ef7968":"#356ea3"}/>
        <stop offset="1" stopColor={sun?"#ffc580":"#84f6da"}/>
      </linearGradient>
      <linearGradient id="peak37" x2=".8" y2="1">
        <stop stopColor={sun?"#90466a":"#244883"}/><stop offset="1" stopColor="#121831"/>
      </linearGradient>
    </defs>
    <path d="M0 0H530V188H0Z" fill="url(#sky37)"/>
    {Array.from({length:48},(_,i)=><circle key={i} cx={(i*113)%530} cy={(i*53)%87} r={i%4?.6:1.2} opacity=".56" fill="white"/>)}
    <circle cx="388" cy="92" r="44" fill={sun?"#ffecd0":"#d6fff5"}/>
    <path d="M0 94 44 99 97 76 129 103 181 62 242 123 287 98 324 122 355 101 401 127 448 93 512 69 530 91V188H0Z" fill="url(#peak37)"/>
    <path d="M131 104 181 62 242 123 214 107 204 108 181 75 172 90 170 84Z" fill="#e1edff" opacity=".57"/>
    <path d="M0 109 40 127 135 104 207 147 275 129 310 141 393 119 430 129 530 89V188H0Z" fill="#17284b" opacity=".83"/>
    <path d="M0 126Q145 188 264 155T530 119V188H0Z" fill="#0b162e"/>
    <path d="M0 182 90 161 160 166 232 159 174 172 252 188H0" fill="#a5ceff" opacity=".26"/>
  </svg>
}
export function Motion37({db,save,tr,quiet}:{db:Data;save:(p:Partial<Data>)=>void;tr:Tr;quiet:boolean}){
  const config=db.motion37,set=(p:Partial<MotionSettings37>)=>save({motion37:{...config,...p}});
  const [sun,change]=useState(false),[out,float]=useState(false);
  const scene=useRef<HTMLDivElement>(null),pane=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    if(quiet||!config.dissolve)return;
    const a=scene.current?.animate([{opacity:.23},{opacity:1}],{duration:config.ms,easing:"ease-out"});
    return ()=>a?.cancel();
  },[sun,quiet,config.dissolve,config.ms]);
  useLayoutEffect(()=>{
    if(quiet||!config.elastic)return;
    const a=pane.current?.animate(frames37(db.hgSpring),{duration:Math.min(680,config.ms*1.6),easing:"linear"});
    return ()=>a?.cancel();
  },[out,quiet,config.elastic,config.ms,db.hgSpring]);
  const toggle=(s:string,v:boolean,f:()=>void)=><button role="switch" aria-checked={v} onClick={f}>{s}<i/></button>;
  return <div className="flow36 motion37">
    <div className={"stage37 "+(sun?"sun37":"")}>
      <div ref={scene}><Vista37 sun={sun}/></div>
      <div ref={pane} className={out?"mini37 pop37":"mini37"}>
        <span><i/><i/><i/>　{sun?tr("Закат","Dusk"):tr("Север","North")}</span>
        <b>{sun?"19:40":"03:15"}</b>
      </div>
      <div className="play37">
        <button onClick={()=>change(!sun)}><RefreshCw/>{tr("Сменить вид","Switch view")}</button>
        <button onClick={()=>float(!out)}>{out?<ArrowDownLeft/>:<ArrowUpRight/>}{out?tr("Вернуть","Return"):tr("Отделить","Detach")}</button>
      </div>
    </div>
    <div className="bar36 presets37">
      {[[150,16],[220,46],[360,85]].map(([ms,b],i)=>{
        const on=config.ms===ms&&db.hgSpring===b&&db.hgMotion;
        return <button key={ms} aria-pressed={on}
          onClick={()=>save({hgMotion:true,hgSpring:b,motion37:{...config,ms,dissolve:true,elastic:true}})}>
          {on&&<Check/>}{[tr("Быстро","Quick"),tr("Плавно","Smooth"),tr("Упруго","Bouncy")][i]}</button>
      })}
      <button title={tr("Сбросить","Reset")} aria-label={tr("Сбросить","Reset")} onClick={()=>save({hgMotion:true,hgReflection:true,hgSpring:46,motion37:motionDefaults37})}><RotateCcw/></button>
    </div>
    <label>{tr("Переход","Transition")}<input type="range" min="110" max="560" step="10" value={config.ms}
      onChange={e=>set({ms:+e.target.value})}/><output>{config.ms} {tr("мс","ms")}</output></label>
    <label>{tr("Упругость","Bounce")}<input type="range" min="0" max="100" value={db.hgSpring}
      onChange={e=>save({hgSpring:+e.target.value})}/><output>{db.hgSpring}%</output></label>
    <div className="options37">
      {toggle(tr("Анимации","Motion"),db.hgMotion,()=>save({hgMotion:!db.hgMotion}))}
      {toggle(tr("Переходы страниц","Page transitions"),config.dissolve,()=>set({dissolve:!config.dissolve}))}
      {toggle(tr("Пружина окна","Window spring"),config.elastic,()=>set({elastic:!config.elastic}))}
      {toggle(tr("Отражения","Reflections"),db.hgReflection,()=>save({hgReflection:!db.hgReflection}))}
    </div>
    <small>{quiet?tr("Движение отключено настройками HyperGlass, системы или питания.","HyperGlass, system or power settings disabled motion."):
      tr("Здесь можно проверить эффекты. Положение и размер окна меняются в VANTA Flow.","Try the effects here. Adjust window size and placement in VANTA Flow.")}</small>
  </div>
}
