import React,{useEffect,useMemo,useState} from "react";
import {Orbit,Clipboard,Clock3,Trash2,Copy,ArrowUpRight,ChevronLeft,ChevronRight} from "lucide-react";
import {clusters,position30,step30,clipboardText,type Page30} from "./workspace30.ts";
import {Crosshair,Puzzle,AppWindow,Languages,AudioLines,Link2,Plus,Search,Layers,PanelsTopLeft,History,Settings,Palette,Star,Activity,Download,Camera,FolderOpen,Smartphone} from "lucide-react";
type Tr=(ru:string,en:string)=>string;
export function Actions31({tr,names,open,create,restricted,noHistory,count,context,clean}:{
  tr:Tr;names:Record<string,string>;open:(key:string)=>void;create:()=>void;restricted:boolean;noHistory:boolean;count:number;context:string[];clean?:(()=>void)
}){
  const actions:[string,React.ReactNode,string?][]=[
    ["tabs",<Layers/>,names.tabs+" · "+count],["spaces",<PanelsTopLeft/>],["configure",<Palette/>,"HyperGlass"],
    ["stars",<Star/>],["log",<History/>],["downloads",<Download/>],
    ["universe30",<Orbit/>],["clipboard30",<Clipboard/>],["timeline30",<Clock3/>],
    ["capture",<Camera/>],["performance",<Activity/>,restricted?names.performance:"Argus"],["settings",<Settings/>]
  ];
  return <div className="actionGrid31">
    <button className="quick31" onClick={create}><Plus/>{tr("Новая вкладка","New tab")}<kbd>Ctrl T</kbd></button>
    <button className="quick31" onClick={()=>open("command")}><Search/>Spotlight</button>
    {!noHistory&&<>
      <button className="quick31" onClick={()=>open("files32")}><FolderOpen/>{names.files32}</button>
      <button className="quick31" onClick={()=>open("connect")}><Smartphone/>VANTA Link 5</button>
    </>}
    {!noHistory&&<>
      <button className="quick31" onClick={()=>open("tools35")}><Puzzle/>{names.tools35}</button>
      <button className="quick31" onClick={()=>open("apps35")}><AppWindow/>{names.apps35}</button>
      <button className="quick31" onClick={()=>open("flow36")}><PanelsTopLeft/>VANTA Flow</button>
      <button className="quick31" onClick={()=>open("focusMode")}><Crosshair/>{names.focusMode}</button>
      <button className="quick31" onClick={()=>open("motion37")}><Activity/>VANTA Motion</button>
      <button className="quick31 skyButton36" onClick={()=>open("aurora36")}><Palette/>{names.aurora36}</button>
      {(context.length>0||clean)&&<div className="context35">
        {context.map(k=><button key={k} onClick={()=>open(k)}>{k==="media"?<AudioLines/>:<Languages/>}{names[k]}</button>)}
        {clean&&<button onClick={clean}><Link2/>{tr("Чистая ссылка","Clean link")}</button>}
      </div>}
    </>}
    <div className="tiles31">
      {actions.filter(([key])=>(!restricted||!["log","stars","configure","universe30"].includes(key))&&(!noHistory||!["clipboard30","timeline30"].includes(key))).map(([key,icon,label])=>
        <button key={key} onClick={()=>open(key)}>{icon}<span>{label||names[key]}</span></button>)}
    </div>
    <small>VANTA 3.0 · Origin</small>
  </div>
}
export function Universe30({rows,space,select,tr,active}:{
  rows:Page30[];space:number;select:(id:number)=>void;tr:Tr;active:number
}){
  const [query,search]=useState(""),[host,mode]=useState(false),[index,pick]=useState(0),[choice,choose]=useState(0);
  const empty=tr("Новая вкладка","New tab");
  const groups=useMemo(()=>clusters(rows,space,query,host,empty),[rows,space,query,host,empty]);
  const at=Math.min(index,Math.max(0,groups.length-1)),current=groups[at];
  const page=Math.floor(at/6),start=page*6,orbit=groups.slice(start,start+6);
  const pos=current?Math.min(choice,current.list.length-1):0;
  function change(n:number){pick(n);choose(0)}
  return <div className="bench30 universe30" onKeyDown={e=>{
    if(!current||e.altKey||e.ctrlKey||e.metaKey||e.nativeEvent.isComposing)return;
    const editing=e.target instanceof HTMLInputElement;
    if(e.key==="ArrowDown"||e.key==="ArrowUp")choose(step30(pos,current.list.length,e.key==="ArrowDown"?1:-1));
    else if(!editing&&(e.key==="ArrowRight"||e.key==="ArrowLeft"))change(step30(at,groups.length,e.key==="ArrowRight"?1:-1));
    else if(e.key==="Enter"&&(editing||e.target===e.currentTarget))select(current.list[pos].id);
    else return;
    e.preventDefault();e.stopPropagation();
    if(!editing)e.currentTarget.focus({preventScroll:true});
  }} tabIndex={0}>
    <div className="bar30">
      <input autoFocus aria-label={tr("Поиск по карте","Find on map")} placeholder={tr("Название, папка или сайт","Title, folder or site")} value={query} onChange={e=>{search(e.target.value);change(0)}}/>
      {[tr("Папки","Folders"),tr("Сайты","Sites")].map((s,i)=><button key={i} aria-pressed={host===!!i} onClick={()=>{mode(!!i);change(0)}}>{s}</button>)}
    </div>
    {!current?<p>{tr("Подходящих вкладок нет","No matching tabs")}</p>:<>
      <div className="starField30">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {[19,35,48].map(r=><circle key={r} cx="50" cy="50" r={r} fill="none" stroke="#b1b8fa36" strokeWidth=".35"/>)}
          {orbit.map((g,i)=>{const p=position30(i,orbit.length);return <line key={g.name} x1={50} y1={50} x2={p.x} y2={p.y} stroke={i+start===at?"#bdbaff":"#b3c9f835"} strokeWidth=".5"/>})}
        </svg>
        <div className="core30"><Orbit/><b>{groups.reduce((n,g)=>n+g.list.length,0)}</b></div>
        {orbit.map((g,i)=>{const p=position30(i,orbit.length);return <button key={g.name} onClick={()=>change(i+start)}
          style={{left:p.x+"%",top:p.y+"%"}} title={g.name} aria-pressed={at===i+start}>
          <span>{g.name}</span><b>{g.list.length}</b></button>})}
        {groups.length>6&&<div className="pages30"><button aria-label={tr("Назад","Previous")} disabled={!page} onClick={()=>change(start-6)}><ChevronLeft/></button>
          {page+1}/{Math.ceil(groups.length/6)}<button aria-label={tr("Далее","Next")} disabled={start+6>=groups.length} onClick={()=>change(start+6)}><ChevronRight/></button></div>}
      </div>
      <div className="bar30"><strong>{current.name}</strong><small>{tr("← → группы   ↑ ↓ вкладки   Enter открыть","← → groups   ↑ ↓ tabs   Enter open")}</small></div>
      <div className="cards30">{current.list.map((t,i)=><button key={t.id} aria-current={active===t.id?"page":undefined} aria-pressed={i===pos}
        ref={el=>{if(i===pos&&el&&el.parentElement){const outer=el.parentElement;
          if(el.offsetLeft<outer.scrollLeft||el.offsetLeft+el.offsetWidth>outer.scrollLeft+outer.clientWidth)outer.scrollLeft=el.offsetLeft;
        }}} onClick={()=>select(t.id)}><span>{t.title||empty}</span><ArrowUpRight/></button>)}</div>
    </>}
  </div>
}

export type Clip30={text:string;image?:File};
function Picture30({image}:{image:File}){
  const [url,set]=useState("");
  useEffect(()=>{const u=URL.createObjectURL(image);set(u);return ()=>URL.revokeObjectURL(u)},[image]);
  return url?<img src={url} alt="PNG"/>:null;
}
export function Clipboard30({tr,items,set,link}:{link:()=>void;tr:Tr;items:Clip30[];set:React.Dispatch<React.SetStateAction<Clip30[]>>}){
  const [text,edit]=useState(""),[status,info]=useState("");
  function add(image?:File){
    const value=image?"":clipboardText(text);
    if(image?(image.type!=="image/png"||image.size>2097152):!value){
      info(tr("Не добавлено. Проверьте формат, размер и наличие секретных данных.","Not added. Check format, size and possible secrets."));return;
    }
    set(prev=>[{text:value,image},...prev.filter(c=>image||c.text!==value)].slice(0,20));edit("");info("");
  }
  async function copy(c:Clip30){
    try{
      if(c.image)await navigator.clipboard.write([new ClipboardItem({"image/png":c.image})]);
      else await navigator.clipboard.writeText(c.text);
      info(tr("Скопировано","Copied"));
    }catch{info(tr("Нет доступа к буферу","Clipboard unavailable"))}
  }
  return <div className="bench30 clips30">
    <strong><Clipboard/>{tr("Буфер этого пространства","Workspace clipboard")} <small>{items.length} / 20</small></strong>
    <p>{tr("Вставляйте только то, что хотите сохранить. Записи хранятся в памяти до смены пространства, блокировки или выхода.","Paste only items you want to keep. Switching spaces, locking or quitting clears this in-memory list.")}</p>
    <textarea rows={3} value={text} onChange={e=>edit(e.target.value)} aria-label={tr("Текст или ссылка","Text or link")}
      placeholder={tr("Текст, ссылка или Ctrl+V для PNG до 2 МБ","Text, link or Ctrl+V for PNG up to 2 MB")}
      onPaste={e=>{const file=e.clipboardData.files[0];if(file){e.preventDefault();add(file)}}}/>
    <div className="bar30"><button disabled={!text.trim()} onClick={()=>add()}><Plus/>{tr("Добавить","Add")}</button>
      <button disabled={!items.length} onClick={()=>{set([]);edit("");info("")}}>{tr("Очистить всё","Clear all")}</button>
      <small role="status">{status}</small></div>
    {items.some(c=>!c.image)&&<button className="bridge40" onClick={link}><Smartphone/>{tr("Отправить текст через VANTA Link","Share text via VANTA Link")} <ArrowUpRight/></button>}
    {items.map((c,i)=><div className="clip30" key={i}>
      {c.image?<Picture30 image={c.image}/>:<span dir="auto">{c.text}</span>}
      <button onClick={()=>void copy(c)} aria-label={tr("Копировать","Copy")}><Copy/></button>
      <button onClick={()=>{set(old=>old.filter(x=>x!==c));info("")}} aria-label={tr("Удалить","Delete")}><Trash2/></button>
    </div>)}
  </div>
}
export {Timeline30} from "./Timeline33.tsx";
