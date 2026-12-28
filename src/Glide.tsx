import {useDockLens} from "./LumenRC";
import React,{useEffect,useRef,useState} from "react";
import {Star,Languages,Gamepad2,Music2,Download,Layers,Smartphone,Globe,Check,X,Plus,Lock,LayoutGrid,Settings2,Send,SquarePlay,MessageCircle} from "lucide-react";
import {glide26,dockTools,finishes26,pinURL,switchOrder} from "./glide26";
import type {Data,Tab} from "./ui";

type Tr=(ru:string,en:string)=>string;
type Settings=typeof glide26;
const icons=[Star,Download,Music2,Languages,Layers,Gamepad2,Smartphone];
function tools(tr:Tr){
  return [tr("Избранное","Favorites"),tr("Загрузки","Downloads"),tr("Медиа","Media"),tr("Переводчик","Translator"),tr("Пространства","Spaces"),tr("Игры","Gaming"),"VANTA Link"];
}
export function GlassSettings({db,save,tr,url,unavailable}:{db:Data;save:(v:Partial<Data>)=>void;tr:Tr;url:string;unavailable:boolean}) {
  const [address,setAddress]=useState(""), [error,warn]=useState(false);
  function pin(){
    const link=pinURL(address||url);
    if(!link||db.pins26.includes(link)){warn(true);return}
    save({pins26:[...db.pins26,link]});setAddress("");warn(false);
  }
  const fixed=!db.liquidGlass || db.material26==="Obsidian" || db.lite26 || db.oled16;
  return <div className="design26">
    <div className="heading26">Liquid Glass
      <button type="button" className="toggleGlass" role="switch" aria-label="Liquid Glass"
        aria-checked={db.liquidGlass} onClick={()=>save({liquidGlass:!db.liquidGlass})}><i/></button>
    </div>
    <div className="glassSource" role="group" aria-label={tr("Фон окна","Window backdrop")}>
      {([tr("Обои VANTA","VANTA wallpaper"),"Mica","Acrylic"] as const).map((text,index)=>
        <button key={index} type="button" disabled={!db.liquidGlass || (index>0 && fixed)}
          aria-pressed={index===0 ? !db.desktopGlass || db.glass<2 : db.desktopGlass && db.glass===index+1 && !(index===2&&db.clearGlass37&&db.hyperGlass)}
          onClick={()=>save({desktopGlass:index>0,glass:index+1,clearGlass37:false,aurora36:0})}>{text}</button>)}
    </div>
    {db.liquidGlass && db.desktopGlass && <p className="sourceHint">{unavailable ?
      tr("Сейчас видны обои VANTA. Системное стекло недоступно в этом режиме.","VANTA wallpaper is shown while the system backdrop is unavailable.") :
      db.glass===3 && db.clearGlass37 && db.hyperGlass && !db.aurora36 ? tr("Включено стекло рабочего стола в HyperGlass.","Desktop glass is enabled in HyperGlass.") :
      db.glass===3 ? tr("Acrylic размывает фон за окном. Эффект зависит от настроек Windows.","Acrylic blurs what is behind the window, subject to Windows settings.") :
      tr("Mica подбирает оттенок по обоям Windows.","Mica takes its color from the Windows wallpaper.")}</p>}
    <label className="transparency">{tr("Прозрачность","Transparency")}
      <input type="range" min="0" max="80" step="1" value={100-db.glassAlpha}
        disabled={fixed} aria-valuetext={(100-db.glassAlpha)+"%"}
        onChange={e=>save({glassAlpha:100-Number(e.target.value)})}/>
      <output>{fixed ? "—" : (100-db.glassAlpha)+"%"}</output>
    </label>
    <label className="transparency">{tr("Размытие","Blur")}
      <input type="range" min="0" max="55" disabled={fixed} value={db.glassBlur}
        onChange={e=>save({glassBlur:Number(e.target.value)})}/>
      <output>{fixed ? "—" : db.glassBlur}</output>
    </label>
    <div className="materials26">{finishes26.map((name,i)=>
      <button key={name} disabled={!db.liquidGlass} aria-pressed={name===db.material26} onClick={()=>save({material26:name})}>
        <span className={"swatch26 m"+i}><i><b/><b/><b/></i></span>
        <span>{name}{name===db.material26&&<Check size={15}/>}</span>
      </button>)}</div>
    <div className="surface30" role="group" aria-label={tr("Стекло панелей","Panel glass")}>
      {[tr("Стекло","Glass"),tr("Матовый","Frosted"),tr("Сплошной","Solid")].map((name,i)=>
        <button key={i} aria-pressed={i===(!db.liquidGlass?2:db.lite26?1:0)}
          onClick={()=>save({liquidGlass:i!==2,lite26:i===1})}>{name}</button>)}
    </div>
    <label>{tr("Показывать Dock у нижнего края","Reveal Dock at the bottom edge")}<input type="checkbox" checked={db.dock26} onChange={()=>save({dock26:!db.dock26})}/></label>
    {db.dock26&&<>
      <div className="pins26">{db.pins26.map(p=><button key={p} title={tr("Открепить","Unpin")+" · "+p} onClick={()=>save({pins26:db.pins26.filter(x=>x!==p)})}>{new URL(p).hostname}<X size={14}/></button>)}</div>
      {db.pins26.length<6&&<div className="add26"><input aria-label={tr("Адрес для Dock","Dock URL")} value={address} onChange={e=>{setAddress(e.target.value);warn(false)}} placeholder={pinURL(url)||"https://"} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();e.stopPropagation();pin()}}}/><button onClick={pin}><Plus size={16}/>{tr("Закрепить","Pin")}</button></div>}
      {error&&<p role="status">{tr("Введите новый HTTPS-адрес","Enter a new HTTPS address")}</p>}
      <div className="pins26">{dockTools.map((t,i)=><button key={t} aria-pressed={db.tools26.includes(t)} onClick={()=>save({tools26:db.tools26.includes(t)?db.tools26.filter(x=>x!==t):[...db.tools26,t]})}>{tools(tr)[i]}</button>)}</div>
    </>}
    <label>{tr("Недавние вкладки по Ctrl + Tab","Recent tabs with Ctrl + Tab")}<input type="checkbox" checked={db.mru26} onChange={()=>save({mru26:!db.mru26})}/></label>
  </div>;
}
export function Dock({animate,db,open,go,tr,send,bounce=0}:{bounce?:number;animate:boolean;db:Settings & Pick<Data,"tempo">;open:(x:string)=>void;go:(x:string)=>void;tr:Tr;send:(op:string,data:object)=>void}){
  const lens=useDockLens(animate,db.tempo,db.pins26.length+db.tools26.length,bounce);
  const [show,reveal]=useState(false), timer=useRef(0);
  // Keep the native page clear of the fading dock. Re-entry cancels the shrink.
  const reserved = useRef(false);
  useEffect(()=>{
    if (show) {
      if (!reserved.current) send("dockSize26",{height:108});
      reserved.current = true;
      return;
    }
    const collapse=()=>{reserved.current=false;send("dockSize26",{height:5})};
    if (!reserved.current || !animate) return collapse();
    const shrink=window.setTimeout(collapse,165);
    return ()=>clearTimeout(shrink);
  },[show,animate]);
  useEffect(()=>()=>{clearTimeout(timer.current);send("dockSize26",{height:0})},[]);
  const enter=()=>{clearTimeout(timer.current);reveal(true)};
  const leave=()=>{clearTimeout(timer.current);timer.current=window.setTimeout(()=>reveal(false),320)};
  return <div className={"edge26"+(show?" open26":"")} onMouseEnter={enter} onMouseLeave={leave} onFocus={enter} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))leave()}}
    onKeyDown={e=>{if(e.key==="Escape"){e.currentTarget.querySelector<HTMLElement>(":focus")?.blur();reveal(false)}}}>
    <nav ref={lens} aria-label="VANTA Dock" className="dock26">
      {db.pins26.map(url=>{
        const host=new URL(url).hostname.replace(/^www\./,"");
        const Logo=host==="youtube.com"?SquarePlay:host==="web.telegram.org"?Send:host==="discord.com"?MessageCircle:Globe;
        return <button key={url} aria-label={host} title={url} onClick={()=>go(url)}><Logo/><span>{host}</span></button>
      })}
      {!!db.pins26.length&&<i/>}
      {dockTools.map((t,i)=>{const Icon=icons[i];return db.tools26.includes(t)&&<button key={t} aria-label={tools(tr)[i]} onClick={()=>open(t)}><Icon/><span>{tools(tr)[i]}</span></button>})}
      <button aria-label={tr("Настроить","Customize")} onClick={()=>open("ultimate")}><Settings2/><span>{tr("Настроить","Customize")}</span></button>
    </nav>
  </div>
}

type Cycle={ids:number[];pos:number};
export function useGlideSwitch(active:number,space:number,rows:Tab[],recent:{current:number[]},select:(id:number)=>void) {
  const cycle=useRef<Cycle|null>(null), timer=useRef(0);
  const [preview,setPreview]=useState<Cycle|null>(null);
  function finish(cancel=false,choice?:number){
    if(!cycle.current)return;
    clearTimeout(timer.current);
    const c=cycle.current;cycle.current=null;
    setPreview(null);
    const id=choice??(c&&c.ids[c.pos]);
    if(!cancel&&id&&rows.some(t=>t.id===id&&!t.detached&&t.space===space))select(id);
  }
  function advance(reverse:boolean){
    let c=cycle.current;
    if(!c){
      const ids=switchOrder(rows,recent.current,active,space);
      if(ids.length<2)return;
      c={ids,pos:0};
      timer.current=window.setTimeout(()=>setPreview(cycle.current),170);
    }
    const next={ids:c.ids,pos:(c.pos+(reverse?-1:1)+c.ids.length)%c.ids.length};
    cycle.current=next;
    if(preview)setPreview(next);
  }
  useEffect(()=>{finish(true);return ()=>clearTimeout(timer.current)},[space,active]);
  return {advance,finish,preview,cycle};
}
export function Switcher({cycle,rows,tr,previews,hide,finish}:{cycle:Cycle;rows:Tab[];tr:Tr;previews:Record<number,string>;hide:boolean;finish:(cancel:boolean,choice?:number)=>void}){
  const page=Math.floor(cycle.pos/5)*5;
  return <div className="switch26" role="dialog" aria-modal="true" aria-label="VANTA Switch" onClick={()=>finish(true)}>
    <div onClick={e=>e.stopPropagation()}>
      <div className="head26"><LayoutGrid size={18}/>VANTA Switch <small>{cycle.pos+1} / {cycle.ids.length}</small></div>
      <div className="cards26">{cycle.ids.slice(page,page+5).map((id,i)=>{
        const t=rows.find(x=>x.id===id);
        const quiet=hide||!t||t.space===3;
        const image=!quiet&&t?.url&&previews[id];
        return <button key={id} disabled={!t} aria-pressed={page+i===cycle.pos} onClick={()=>finish(false,id)}>
          <div>{quiet?<Lock/>:!t?.url?<LayoutGrid/>:image?<img alt="" src={image}/>:t?.icon?<img alt="" className="icon26" src={t.icon}/>:<Globe/>}</div>
          <span>{quiet?tr("Скрыто","Hidden")+" "+(page+i+1):t?.title||tr("Новая вкладка","New tab")}</span>
        </button>
      })}</div>
      <div className="foot26" role="status">{tr("Отпустите Ctrl для перехода","Release Ctrl to switch")} <span>Esc · {tr("Отмена","Cancel")}</span></div>
    </div>
  </div>
}
