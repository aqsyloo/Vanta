import React, {useEffect,useMemo,useRef} from "react";
import {Aperture, Sparkles, RotateCcw, SlidersHorizontal, Waves} from "lucide-react";
import {hyperDefaults,makeBevel,spring,encodeGlass,decodeGlass,type Hyper} from "./hyperGlass";
import type {Data} from "./ui";

type Tr=(ru:string,en:string)=>string;
type Settings={db:Data,save:(patch:Partial<Data>)=>void,tr:Tr,active:boolean,native:boolean};
const presets=[
  {name:"Dew",hgBend:32,hgEdge:28,hgLight:44,hgSpring:16,hgDepth:30},
  {name:"Prism",hgBend:58,hgEdge:50,hgLight:62,hgSpring:46,hgDepth:54},
  {name:"Glacier",hgBend:94,hgEdge:80,hgLight:82,hgSpring:78,hgDepth:78}
];
export function HyperStudio({db,tr,save,active,native}:Settings) {
  const desktop=db.desktopGlass&&db.glass===3&&db.clearGlass37&&!db.aurora36;
  const [theme,input]=React.useState("");
  const restored=decodeGlass(theme.trim());
  function range(key:"hgBend"|"hgEdge"|"hgLight"|"hgSpring"|"hgDepth",name:string){
    return <label className="hgRange" key={key}><span>{name}</span>
      <input type="range" min="0" max="100" step="1" value={db[key]} aria-label={name}
        disabled={key==="hgSpring"?!db.hgMotion:key==="hgBend"?!db.depthPrism:false}
        onChange={e=>save({[key]:Number(e.target.value)})}/><output>{db[key]}%</output>
    </label>;
  }
  function toggle(key:keyof Hyper|"traceLight"|"depthPrism"|"oled16",name:string) {
    return <button type="button" className="hgToggle" key={key} role="switch" aria-checked={!!db[key]}
      onClick={()=>save({[key]:!db[key]})}>{name}<i/></button>;
  }
  const enable={hyperGlass:true,liquidGlass:true,lite26:false,oled16:false,
    ...(db.material26==="Obsidian"?{material26:"Diamond" as const}:{})};
  return <div role="region" className="hgStudio" aria-label="HyperGlass">
    <div className="hgHead"><Aperture size={20}/><b>HyperGlass</b><small>3.0</small>
      <button type="button" className="hgReset" onClick={()=>save({...hyperDefaults,...enable,traceLight:true,depthPrism:true})}
        title={tr("Сбросить HyperGlass","Reset HyperGlass")} aria-label={tr("Сбросить HyperGlass","Reset HyperGlass")}><RotateCcw size={15}/></button>
      <button className="hgToggle" role="switch" aria-checked={db.hyperGlass} aria-label="HyperGlass"
        onClick={()=>save(db.hyperGlass?{hyperGlass:false}:enable)}><i/></button>
    </div>
    {db.hyperGlass && <>
      <div className="hgSwatch"><div className="hgBall"/><div className="hgSample">
        <Sparkles size={17}/><span>VANTA</span><Waves size={18}/></div></div>
      {!active&&<p role="status">{tr("Эффекты приостановлены. Проверьте режим стекла, экономию энергии и системные настройки.","Effects paused. Check the glass mode, power saving and system preferences.")}</p>}
      <div className="clearTools37">
        <div className="hgPresets" role="group" aria-label={tr("Фон HyperGlass","HyperGlass backdrop")}>
          <button type="button" aria-pressed={!db.desktopGlass||!!db.aurora36} onClick={()=>save({desktopGlass:false,aurora36:0})}>{tr("Обои","Wallpaper")}</button>
          <button type="button" aria-pressed={db.desktopGlass&&db.glass===3&&!db.clearGlass37&&!db.aurora36}
            onClick={()=>save({...enable,glass:3,desktopGlass:true,clearGlass37:false,aurora36:0})}>Acrylic</button>
          <button type="button" aria-pressed={desktop}
            onClick={()=>save({...enable,glass:3,desktopGlass:true,clearGlass37:true,aurora36:0})}>{tr("Стекло","Glass")}</button>
        </div>
        {desktop&&<p role="status">{native?tr("За стеклом виден размытый рабочий стол. Сайты остаются непрозрачными.","Glass reveals the blurred desktop. Sites remain opaque."):
          tr("Системное стекло недоступно. Видны обои VANTA.","System glass is unavailable. Showing VANTA wallpaper.")}</p>}
        <label className="hgRange"><span>{tr("Прозрачность","Transparency")}</span>
          <input type="range" min="0" max="80" step="1" value={100-db.glassAlpha} disabled={!db.liquidGlass||db.oled16||db.lite26||db.material26==="Obsidian"}
            onChange={e=>save({glassAlpha:100-Number(e.target.value)})}/><output>{100-db.glassAlpha}%</output>
        </label>
      </div>
      <div className="hgPresets">{presets.map(({name,...patch})=><button type="button" key={name}
        aria-pressed={Object.entries(patch).every(([k,v])=>db[k as keyof Hyper]===v)}
        onClick={()=>save({...enable,...patch,depthPrism:true,hgMotion:true})}>{name}</button>)}</div>
      {range("hgBend",tr("Преломление","Refraction"))}
      {range("hgEdge",tr("Толщина края","Rim width"))}
      {range("hgLight",tr("Блики","Highlights"))}
      {range("hgDepth",tr("Глубина","Depth"))}
      <div className="hgOptions">
        {toggle("depthPrism",tr("Линза","Lens"))}
        {toggle("traceLight",tr("Свет за курсором","Follow pointer"))}
        {toggle("hgReflection",tr("Отражения","Reflections"))}
        {toggle("hgBloom",tr("Свечение","Glow"))}
        {toggle("hgBorderless",tr("Без границ","Borderless"))}
        {toggle("oled16","OLED Black")}
      </div>
      <div className="hgHead hgMotionHead"><SlidersHorizontal size={16}/>VANTA Motion</div>
      {range("hgSpring",tr("Упругость","Bounce"))}
      <div className="hgOptions">{toggle("hgMotion",tr("Пружина","Spring"))}{toggle("hgWave",tr("Волна","Ripple"))}</div>
      <label className="hgToggle">{tr("Подсветка в ритм звука ПК","Pulse with PC audio")}
        <input type="checkbox" checked={db.pulse30} onChange={()=>save({pulse30:!db.pulse30})}/></label>
    </>}
    <details className="hgShare"><summary>{tr("Обмен темами HyperGlass","Share HyperGlass themes")}</summary>
      <p>{tr("Код передаёт только внешний вид и анимацию. Для копирования нажмите Ctrl+C.","The code includes appearance and motion only. Press Ctrl+C to copy.")}</p>
      <input aria-label={tr("Код текущей темы","Current theme code")} readOnly value={encodeGlass(db)} onFocus={e=>e.target.select()}/>
      <input aria-label={tr("Импорт темы","Import theme")} value={theme} placeholder="VANTA:HG1:…" maxLength={768} onChange={e=>input(e.target.value)}/>
      {theme&&!restored&&<p role="status">{tr("Неверный код","Invalid code")}</p>}
      <button disabled={!restored} onClick={()=>{if(restored){save(restored);input("")}}}>{tr("Применить тему","Apply theme")}</button>
    </details>
  </div>;
}

function bevelURL(width:number,edge:number){
  const canvas=document.createElement("canvas");
  canvas.width=width;canvas.height=64;
  const ctx=canvas.getContext("2d");
  if(!ctx)return "";
  const im=ctx.createImageData(width,64);
  im.data.set(makeBevel(width,64,edge));
  ctx.putImageData(im,0,0);
  return canvas.toDataURL();
}
export function HyperOptics({edge,bend}:{edge:number,bend:number}){
  const maps=useMemo(()=>[640,256].map(w=>bevelURL(w,edge)),[edge]);
  return <svg width="0" height="0" aria-hidden="true" style={{position:"absolute",pointerEvents:"none"}}>
    <defs>{maps.map((map,i)=><filter id={i?"hgShort":"hgLong"} key={i} x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
      <feImage preserveAspectRatio="none" href={map} result="normal"/>
      <feDisplacementMap in="SourceGraphic" in2="normal" scale={bend*(i?.7:1)} xChannelSelector="R" yChannelSelector="G"/>
    </filter>)}</defs>
  </svg>;
}

const surfaces=".hgSample,.rail27,.timeA,.searchA,.dock26,header .address,aside.center31,.island button,.hgPresets button";
export function HyperInput({glint,ripple,tempo,bounce}:{glint:boolean,ripple:boolean,tempo:number,bounce:number}){
  const ref=useRef<HTMLSpanElement>(null);
  useEffect(()=>{
    const root=ref.current?.parentElement;
    if(!root || !tempo)return;
    const fx=new Set<Animation>();
    let frame=0,previous:HTMLElement|null=null,latest:PointerEvent|null=null;
    let core:HTMLElement|null=null;
    function resetCore(){
      core?.style.removeProperty("--light-turn");
      core?.style.removeProperty("--light-tilt");
      core=null;
    }
    function clear(){
      resetCore();
      previous?.style.removeProperty("--hgX");previous?.style.removeProperty("--hgY");
      previous=null;
    }
    function paint(){
      frame=0;
      const e=latest;
      const el=(e?.target as Element|null)?.closest<HTMLElement>(surfaces);
      if(previous!==el)clear();
      if(!el||!e)return;
      const logo=(e.target as Element)?.closest<HTMLElement>("button.brand");
      if(logo!==core)resetCore();
      if(logo){
        core=logo;
        const b=logo.getBoundingClientRect();
        core.style.setProperty("--light-turn",((e.clientX-b.left)/b.width-.5)*36+"deg");
        core.style.setProperty("--light-tilt",(.5-(e.clientY-b.top)/b.height)*32+"deg");
      }
      const rect=el.getBoundingClientRect();
      el.style.setProperty("--hgX",(e.clientX-rect.left)+"px");
      el.style.setProperty("--hgY",(e.clientY-rect.top)+"px");
      previous=el;
    }
    function move(e:PointerEvent){
      if(e.pointerType==="touch")return;
      latest=e;
      if(!frame)frame=requestAnimationFrame(paint);
    }
    function end(){
      latest=null;cancelAnimationFrame(frame);frame=0;clear();
    }
    function track(a:Animation){
      fx.add(a);
      a.onfinish=a.oncancel=()=>fx.delete(a);
    }
    function press(e:PointerEvent){
      if(e.button!==0||!(e.target instanceof Element))return;
      const el=e.target.closest<HTMLElement>("button:not(:disabled)");
      if(!el || !el.closest("header,.rail27,.dock26,.hgStudio,.searchA,.island,.islandBody,.settingsNav,.aLinks"))return;
      const rect=el.getBoundingClientRect();
      if(rect.width>420||!rect.height)return;
      const glyph=el.querySelector<HTMLElement>("svg,img");
      if(glyph&&!el.closest(".dock26")){
        const keys=Array.from({length:25},(_,i)=>{
          const s=spring({x:0,v:0},1,i/24,1,bounce);
          return {scale:String(.79+.21*s.x)};
        });
        track(glyph.animate(keys,{duration:tempo*1.25,easing:"linear"}));
      }
      if(!ripple)return;
      const layer=document.createElement("span");
      layer.className="hgWave";layer.setAttribute("aria-hidden","true");
      Object.assign(layer.style,{top:rect.top+"px",left:rect.left+"px",width:rect.width+"px",height:rect.height+"px",
        borderRadius:getComputedStyle(el).borderRadius});
      const wave=layer.appendChild(document.createElement("i"));
      const r=Math.hypot(rect.width,rect.height);
      Object.assign(wave.style,{width:2*r+"px",height:2*r+"px",left:e.clientX-rect.left-r+"px",top:e.clientY-rect.top-r+"px"});
      document.body.append(layer);
      const a=wave.animate([{opacity:.95,transform:"scale(.01)"},{opacity:0,transform:"scale(1)"}],
        {duration:Math.min(520,tempo*1.85),easing:"cubic-bezier(.15,.55,.3,1)"});
      fx.add(a);a.onfinish=a.oncancel=()=>{layer.remove();fx.delete(a)};
    }
    if(glint)root.addEventListener("pointermove",move,{passive:true});
    root.addEventListener("pointerleave",end);
    root.addEventListener("pointerdown",press,true);
    return ()=>{
      end();root.removeEventListener("pointermove",move);
      root.removeEventListener("pointerleave",end);
      root.removeEventListener("pointerdown",press,true);
      for(const a of fx)a.cancel();
    };
  },[glint,ripple,tempo,bounce]);
  return <span hidden ref={ref}/>;
}
