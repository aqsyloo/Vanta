import React,{useEffect,useRef,useState} from "react";
import {History,Plus,Upload,Download,ChevronLeft,ChevronRight,Trash2,Pin,Layers,Check,ArrowUpRight,Clock3} from "lucide-react";
import {matchSnapshot,readProject,selectedProject,packProject,saveDownload,type Page30} from "./workspace30.ts";
import type {Moment} from "./lumen.ts";
type Tr=(ru:string,en:string)=>string;
type Props={
  tr:Tr;moments:Moment[];space:number;rows:Page30[];capture:(label:string)=>boolean;
  restore:(m:Moment,live:Map<number,number>,layout:boolean)=>void;
  auto:boolean;toggle:(b:boolean)=>void;remove:(m:Moment)=>void;incoming:Moment|null;
};
export function Timeline30(props:Props){
  const {tr,space,auto,toggle,capture,moments}=props;
  const [stamp,choose]=useState(0),[imported,preview]=useState(props.incoming);
  const [error,invalid]=useState(false),[label,rename]=useState("");
  const input=useRef<HTMLInputElement>(null),ticket=useRef(0);
  const local=moments.filter(m=>m.space===space);
  const index=Math.max(0,local.findIndex(m=>m.when===stamp));
  const item=imported||local[index];
  useEffect(()=>()=>{ticket.current++},[]);
  const reset=()=>{ticket.current++;preview(null);invalid(false)};
  function take(){
    if(!capture(label.trim()||tr("Вручную","Manual")))return;
    choose(0);reset();rename("");
  }
  async function load(file:File){
    const req=++ticket.current;
    try{
      const data=file.size<=524288?readProject(await file.text(),space):null;
      if(req!==ticket.current)return;
      if(!data)invalid(true);else{invalid(false);preview(data)}
    }catch{if(req===ticket.current)invalid(true)}
  }
  return <div className="bench30 time33">
    <div className="bar30 tools33">
      <input placeholder={tr("Название снимка","Snapshot name")} aria-label={tr("Название снимка","Snapshot name")}
        maxLength={44} value={label} onChange={e=>rename(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.nativeEvent.isComposing){e.preventDefault();take()}}}/>
      <button className="accent33" onClick={take}><Plus/>{tr("Сделать снимок","Take snapshot")}</button>
      <button aria-pressed={auto} onClick={()=>toggle(!auto)} title={tr("До выхода или смены пространства","Until switching spaces or exiting")}><Clock3/>{tr("Авто · 1 мин","Auto · 1 min")}</button>
      <input hidden ref={input} type="file" accept=".json,application/json" onChange={e=>{
        const file=e.target.files?.[0];e.target.value="";if(file)void load(file);
      }}/>
      <button onClick={()=>input.current?.click()}><Upload/>{tr("Импорт JSON","Import JSON")}</button>
    </div>
    {error&&<p role="alert">{tr("Проект не принят. Проверьте адреса и размер до 512 КиБ.","Invalid project. Check URLs and file size up to 512 KiB.")}</p>}
    {auto&&<p>{tr("При изменениях сохраняется снимок раз в минуту до смены пространства или выхода.","Changes are saved every minute until you switch space or exit.")}</p>}
    {item?<div className="timeGrid33">
      <div className="rail33">
        <div className="bar30"><History/><b>{tr("Снимки","Snapshots")}</b><small>{moments.length} / 12</small></div>
        <div className="moments33">
          {imported&&<button aria-pressed={true}><Upload/>{tr("Входящий проект","Incoming project")}</button>}
          {local.map((m,i)=><button key={m.when} aria-pressed={!imported&&index===i} onClick={()=>{reset();choose(m.when)}}>
            <span>{m.label}</span><small>{new Date(m.when).toLocaleString(undefined,{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"})} · {m.pages.length}</small>
          </button>)}
        </div>
        {!imported&&local.length>1&&<div className="bar30">
          <button disabled={index===local.length-1} aria-label={tr("Раньше","Older")} onClick={()=>choose(local[index+1].when)}><ChevronLeft/></button>
          <input type="range" min={0} max={local.length-1} aria-label={tr("Момент","Snapshot")} value={local.length-1-index} onChange={e=>choose(local[local.length-1-Number(e.target.value)].when)}/>
          <button disabled={!index} aria-label={tr("Позже","Newer")} onClick={()=>choose(local[index-1].when)}><ChevronRight/></button>
        </div>}
      </div>
      <Review33 {...props} key={(imported?"import":"local")+item.when} item={item} imported={!!imported} cancel={reset}/>
    </div>:<div className="empty33"><History/><strong>{tr("Вернитесь к нужным вкладкам","Revisit your tabs")}</strong>
      <p>{tr("Откройте HTTPS-страницы и сохраните снимок или выберите проект с другого устройства.","Save a snapshot of HTTPS pages or import a project from another device.")}</p></div>}
    <small>{tr("До 12 снимков на все пространства, по 64 HTTPS-вкладки. При заполнении заменяется самый старый снимок.","Up to 12 snapshots across all spaces, 64 HTTPS tabs each. The oldest is replaced when full.")}</small>
  </div>
}
function Review33({tr,item,rows,imported,restore,cancel,remove}:Props&{item:Moment;imported:boolean;cancel:()=>void}){
  const found=matchSnapshot(item,rows);
  const missing=item.pages.filter(p=>!found.has(p.id));
  const [ids,pick]=useState(()=>new Set((missing.length?missing:item.pages).map(p=>p.id)));
  const [layout,setLayout]=useState(false);
  const selected=selectedProject(item,ids),pack=selected&&packProject(selected);
  return <div className="review33">
    <strong>{imported?tr("Проверьте входящий проект","Review incoming project"):item.label}</strong>
    <div className="bar30 tally33">
      <span>{tr("Уже открыто","Already open")} · {found.size}</span>
      <span>{tr("Отсутствует","Missing")} · {missing.length}</span>
      <small>{tr("Выбрано","Selected")} · {ids.size}</small>
    </div>
    <div className="bar30">
      <button onClick={()=>pick(new Set(missing.map(p=>p.id)))} disabled={!missing.length}>{tr("Только недостающие","Only missing")}</button>
      <button onClick={()=>pick(ids.size===item.pages.length?new Set():new Set(item.pages.map(p=>p.id)))}>
        {ids.size===item.pages.length?tr("Снять выбор","Clear selection"):tr("Выбрать все","Select all")}</button>
    </div>
    <div className="links33">
      {[...missing,...item.pages.filter(p=>found.has(p.id))].map(p=><label key={p.id} title={p.url}>
        <input type="checkbox" checked={ids.has(p.id)} onChange={()=>pick(old=>{
          const next=new Set(old);if(!next.delete(p.id))next.add(p.id);return next;
        })}/>
        <span><bdi dir="ltr">{p.url}</bdi>{p.folder&&<small><Layers/> <bdi>{p.folder}</bdi></small>}</span>
        {p.pin&&<Pin/>}
        <small>{found.has(p.id)?<><Check/>{tr("Открыта","Open")}</>:<><Plus/>{tr("Добавить","Add")}</>}</small>
      </label>)}
    </div>
    <label><input type="checkbox" checked={layout} onChange={e=>setLayout(e.target.checked)}/>
      {tr("Применить фон и раскладку снимка","Apply wallpaper and layout")}</label>
    <div className="bar30">
      <button className="accent33" disabled={!selected} onClick={()=>selected&&restore(selected,found,layout)}><ArrowUpRight/>{tr("Восстановить","Restore")} · {ids.size}</button>
      {imported?<button onClick={cancel}>{tr("Отмена","Cancel")}</button>:<button aria-label={tr("Удалить снимок","Delete snapshot")} onClick={()=>{
        if(confirm(tr("Удалить снимок?","Delete snapshot?")+"\n"+item.label))remove(item)
      }}><Trash2/></button>}
      {selected&&<details className="export33"><summary>{tr("Экспорт проекта","Export project")}</summary>
        {pack?<><p>{tr("Проверьте пути и названия папок. Пропущено вкладок","Check paths and folder names. Skipped tabs")} · {pack.skipped}</p>
          <ol>{pack.pages.map(p=><li key={p.id}><bdi>{p.folder}</bdi> <bdi dir="ltr">{p.url}</bdi></li>)}</ol>
          <button onClick={()=>saveDownload(pack.data,"VANTA-project.json","application/json")}><Download/>{tr("Сохранить JSON","Save JSON")}</button></>:
          <p>{tr("Нужны HTTPS-ссылки без параметров и фрагментов.","Choose HTTPS links without queries or fragments.")}</p>}
      </details>}
    </div>
  </div>
}
