import {Dual39,Names39} from "./Dual39";
import React,{useEffect,useMemo,useRef,useState} from "react";
import {Activity,FolderOpen,Download,ArrowRight,Plus,X,Columns2,HardDrive,Search,FileText} from "lucide-react";
import {browse32,media32,pathOf,saveCopy32,stash32,type Sort32,category,grouped,metrics,size,directURL,zipList,type Point,type Job30} from "./workbench.ts";
type Tr=(ru:string,en:string)=>string;
type Send=(op:string,data:object)=>void;
import {Prisma42} from "./Prisma42.tsx";

let sequence=0;
function QuickLook({file,tr}:{file:File,tr:Tr}){
  const [data,show]=useState(""),[digest,setDigest]=useState("");
  const [entries,archive]=useState<string[]>();
  const kind=category(file.name),mime32=media32(file.name);
  useEffect(()=>{
    let valid=true,object="";
    show("");setDigest("");archive(undefined);
    async function read(){
      if(kind==="image" && file.size<=16*1024*1024) {
        const mime=file.name.split(".").at(-1)?.toLowerCase().replace(/^jpg$/,"jpeg");
        object=URL.createObjectURL(file.slice(0,file.size,"image/"+mime));
        show(object);
      }else if(mime32){
        object=URL.createObjectURL(file.slice(0,file.size,mime32));show(object);
      }else if(kind==="text"){
        const s=await file.slice(0,65536).text(); if(valid)show(s+(file.size>65536?"\n…":""));
      }else if(kind==="zip"){
        const list=await zipList(file);
        if(valid)archive(list);
      }
    }
    read().catch(()=>{if(valid)show(tr("Не удалось прочитать файл","Cannot preview file"))});
    return ()=>{valid=false;if(object)URL.revokeObjectURL(object)};
  },[file]);
  return <div className="peek30">
    <strong>{file.name} <small>{size(file.size)}</small></strong>
    <small>{new Date(file.lastModified).toLocaleString()}</small>
    {kind==="image"&&data.startsWith("blob:")?<img src={data} alt={file.name}/>:
      mime32&&data.startsWith("blob:")?React.createElement(mime32.startsWith("audio/")?"audio":"video",{
        controls:true,preload:"metadata",src:data,onError:()=>show(tr("Кодек не поддерживается","Unsupported codec"))}):
      entries?<Names39 names={entries} tr={tr}/>:data?<pre>{data}</pre>:kind==="image"&&file.size>16*1024*1024?<p>{tr("Просмотр изображений до 16 МиБ","Preview up to 16 MiB")}</p>:null}
    {file.size<=64*1024*1024&&<button disabled={digest==="…"} onClick={async()=>{
      setDigest("…");
      try {const bytes=await crypto.subtle.digest("SHA-256",await file.arrayBuffer());
        setDigest(Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join(""))}
      catch{setDigest(tr("Ошибка чтения","Read error"))}
    }}>SHA-256</button>}
    {digest&&<code>{digest}</code>}
  </div>;
}
type Folder={id:number,name:string,files:File[],dir?:FileSystemDirectoryHandle};
type Edit32=(file:File)=>void;
type LocalWindow=Window & {
  showSaveFilePicker?:(options:{suggestedName:string,startIn?:FileSystemDirectoryHandle})=>Promise<FileSystemFileHandle>;
  showDirectoryPicker?:()=>Promise<FileSystemDirectoryHandle & {values():AsyncIterable<FileSystemHandle>}>;
};
const localWindow=window as LocalWindow;
function Pane({folder,tr,stash,edit,other}:{folder:Folder,tr:Tr,stash:(f:File)=>void,edit?:Edit32,other?:Folder}){
  const [q,filter]=useState(""),[choice,select]=useState<File>(),[peek,preview]=useState(false),[limit,more]=useState(60);
  const [kind,pick]=useState(""),[sort,order]=useState<Sort32>("path"),[notice,tell]=useState(""),[busy,wait]=useState(false);
  const files=useMemo(()=>browse32(folder.files,q,kind,sort),[folder,q,kind,sort]);
  const totals=useMemo(()=>{
    const bins:Record<string,number>={};
    for(const f of files){const k=category(f.name);bins[k]=(bins[k]||0)+f.size}
    return Object.entries(bins).sort((a,b)=>b[1]-a[1]);
  },[files]);
  const bytes=totals.reduce((a,b)=>a+b[1],0);
  const labels:Record<string,string>={image:tr("Фото","Images"),setup:tr("Установщики","Installers"),zip:"ZIP",text:tr("Текст","Text"),media:tr("Медиа","Media"),other:tr("Прочее","Other")};
  const labelsSort={path:tr("По имени","Name"),date:tr("Новые сверху","Newest"),size:tr("По размеру","Largest"),kind:tr("По типу","Type")};
  async function copy(file:File){
    if(!localWindow.showSaveFilePicker||busy)return;
    wait(true);tell("");
    try{
      const handle=await localWindow.showSaveFilePicker({suggestedName:file.name,...(other?.dir?{startIn:other.dir}:{})});
      await saveCopy32(file,handle);
      tell(tr("Копия сохранена","Copy saved")+" · "+handle.name);
    }catch(error){if((error as Error).name!=="AbortError")tell(tr("Не удалось сохранить копию","Could not save copy"))}
    finally{wait(false)}
  }
  return <div className="pane30">
    <div className="bar30"><Search size={16}/><input aria-label={tr("Поиск по папке","Search folder")} placeholder={folder.name} value={q}
      onChange={e=>{filter(e.target.value);more(60);select(undefined)}}/>
      <select aria-label={tr("Категория","Category")} value={kind} onChange={e=>{pick(e.target.value);select(undefined);more(60)}}>
        <option value="">{tr("Все типы","All types")}</option>
        {Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}
      </select>
      <select aria-label={tr("Сортировка","Sort")} value={sort} onChange={e=>order(e.target.value as Sort32)}>
        {Object.entries(labelsSort).map(([k,v])=><option key={k} value={k}>{v}</option>)}
      </select>
    </div>
    <div className="bar30"><HardDrive size={14}/>{files.length} · {size(bytes)}
      <div className="usage30">{totals.map(([k,v],i)=><i key={k} style={{width:100*v/Math.max(1,bytes)+"%",background:["#95c9ff","#d6aeff","#84dfbe","#ffcba3","#fa9ea9","#888da3"][i]}} title={labels[k]+" · "+size(v)}/>)}</div>
    </div>
    <div className="view32">
    <div className="list30">{files.slice(0,limit).map((file,i)=>
      <button key={i} title={pathOf(file)} aria-pressed={choice===file}
        draggable onDragStart={e=>{e.dataTransfer.effectAllowed="copy";e.dataTransfer.items.add(file)}}
        onClick={()=>{select(file);preview(true)}} onKeyDown={e=>{
          if(e.code==="Space"){e.stopPropagation();e.preventDefault();select(file);preview(choice!==file||!peek)}
        }}>
        <FileText size={14}/><span>{pathOf(file)}</span><small>{size(file.size)}</small></button>)}
      {!files.length&&<p>{tr("Нет файлов","No files")}</p>}
      {files.length>limit&&<button onClick={()=>more(limit+100)}>+ {Math.min(100,files.length-limit)}</button>}
    </div>
    {choice&&peek&&<div><QuickLook key={folder.files.indexOf(choice)} file={choice} tr={tr}/>
      <div className="bar30">
        <button onClick={()=>stash(choice)}>+ {tr("На полку","Add to shelf")}</button>
        {edit&&/\.(jpe?g|png|webp)$/i.test(choice.name)&&<button onClick={()=>edit(choice)}>{tr("Редактировать","Edit image")}</button>}
        {localWindow.showSaveFilePicker&&<button disabled={busy} onClick={()=>copy(choice)}><Download size={15}/>
          {other?.dir?tr("Копия в ","Copy to ")+other.name+"…":tr("Сохранить копию…","Save a copy…")}</button>}
      </div>
    </div>}
    </div>
    {notice&&<small role="status">{notice}</small>}
  </div>;
}
export function Files({tr,shelf,hold,edit,send}:{send:Send;tr:Tr;shelf:File[];hold:React.Dispatch<React.SetStateAction<File[]>>;edit?:Edit32}){
  const [folders,update]=useState<Folder[]>([]),[tab,open]=useState(0),[split,dual]=useState(false),[notice,tell]=useState("");
  const picker=useRef<HTMLInputElement>(null),filePicker=useRef<HTMLInputElement>(null);
  const [managed,setManaged]=useState(true),[external,highlight]=useState(false);
  const active=folders.find(f=>f.id===tab)||folders[0];
  function activate(f:Folder){
    open(f.id);
    update(previous=>[f,...previous.filter(v=>v!==f)]);
  }
  const stack=active?[active,...folders.filter(f=>f!==active).slice(0,split?1:0)]:[];
  function add(files:File[],name?:string,dir?:FileSystemDirectoryHandle){
    const id=++sequence;
    const item={id,name:name||(files.length===1?files[0].name:tr("Выборка ","Selection ")+id),files,dir};
    update(list=>[item,...list]);open(id);tell("");
  }
  async function choose(){
    if(!localWindow.showDirectoryPicker){picker.current?.click();return}
    try{
      const dir=await localWindow.showDirectoryPicker();
      const files:File[]=[];
      for await(const entry of dir.values()){
        if(entry.kind==="file")files.push(await (entry as FileSystemFileHandle).getFile());
      }
      add(files,dir.name,dir);
    }catch(err){
      if((err as Error).name!=="AbortError")tell(tr("Нет доступа к папке. Попробуйте «С подпапками».","Cannot access folder. Try Include subfolders."));
    }
  }
  function take(e:React.ChangeEvent<HTMLInputElement>,folder:boolean){
    const files=Array.from(e.target.files||[]);e.target.value="";
    if(files.length)add(files,folder?pathOf(files[0]).split("/")[0]:undefined);
  }
  return <div className={"bench30 filesBench32"+(external?" drop39":"")}
    onDragOver={e=>{
      if(!e.dataTransfer.types.includes("Files"))return;
      e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect="copy";highlight(true)
    }}
    onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))highlight(false)}}
    onDrop={e=>{
      e.preventDefault();e.stopPropagation();highlight(false);
      const files=Array.from(e.dataTransfer.files);
      if(!files.length)return;
      setManaged(false);add(files,tr("Перенесённые файлы","Dropped files"));
      hold(prev=>files.slice(0,12).reduceRight((list,f)=>stash32(list,f),prev));
    }}>
    <div className="bar30 modes39">
      <button aria-pressed={managed} onClick={()=>setManaged(true)}><Columns2 size={16}/>{tr("Папки","Folders")}</button>
      <button aria-pressed={!managed} onClick={()=>setManaged(false)}><FileText size={16}/>{tr("Просмотр и полка","Preview & shelf")}{shelf.length?" · "+shelf.length:""}</button>
      <small>{external?tr("Отпустите для просмотра","Release to preview"):tr("Сюда можно перетащить файлы из Проводника","Drop files here from Explorer")}</small>
    </div>
    {managed?<Dual39 tr={tr} send={send}/>:<>
    <input hidden ref={picker} type="file" multiple {...{webkitdirectory:""}} onChange={e=>take(e,true)}/>
    <input hidden ref={filePicker} type="file" multiple onChange={e=>take(e,false)}/>
    <div className="bar30">
      <button onClick={choose}><FolderOpen size={16}/>{tr("Папка","Folder")}</button>
      {localWindow.showDirectoryPicker&&<button onClick={()=>picker.current?.click()}>{tr("С подпапками","Include subfolders")}</button>}
      <button onClick={()=>filePicker.current?.click()}><Plus size={16}/>{tr("Выбрать файлы","Choose files")}</button>
      <button aria-pressed={split} disabled={folders.length<2} onClick={()=>dual(!split)}><Columns2 size={16}/>{tr("Две панели","Two panes")}</button>
    </div>
    {!stack.length&&<p>{tr("Пробел открывает просмотр. После закрытия останется только полка, до смены пространства или приватного режима.","Space previews a file. Only shelf items remain on close, until switching space or privacy mode.")}</p>}
    {notice&&<p role="status">{notice}</p>}
    <div className="bar30 folders32">{folders.map(f=><div className="bar30" key={f.id}>
      <button aria-pressed={stack.includes(f)} onClick={()=>activate(f)}>{f.name}</button>
      <button aria-label={tr("Закрыть ","Close ")+f.name} onClick={()=>{update(folders.filter(v=>v!==f));if(folders.length<=2)dual(false)}}><X size={14}/></button>
    </div>)}</div>
    {shelf.length>0&&<div className="bar30 shelf32">
      <button onClick={()=>add(shelf,tr("Полка","Shelf"))}>{tr("Полка","Shelf")} · {shelf.length}/12</button>
      {shelf.map((f,i)=><div key={i} className="bar30">
        <button title={f.name} draggable onDragStart={e=>e.dataTransfer.items.add(f)} onClick={()=>add([f])}><span>{f.name}</span></button>
        <button aria-label={tr("Снять с полки ","Remove from shelf ")+f.name} onClick={()=>hold(shelf.filter(s=>s!==f))}><X size={12}/></button>
      </div>)}
      <button onClick={()=>hold([])}>{tr("Очистить полку","Clear shelf")}</button>
    </div>}
    {!stack.length&&<div className="empty32"><FolderOpen size={38}/><strong>{tr("Откройте папку или выберите файлы","Open a folder or choose files")}</strong>
      <small>{tr("Фото, видео, аудио, текст и содержимое ZIP","Images, video, audio, text and ZIP contents")}</small></div>}
    <div className="panes30">{stack.map(f=><Pane key={f.id} folder={f} tr={tr} edit={edit} other={stack.find(v=>v!==f)}
      stash={file=>hold(prev=>stash32(prev,file))}/>)}</div>
    </>}
  </div>;
}
export function Tools30(props:React.ComponentProps<typeof Prisma42>){
  return <Prisma42 {...props}/>;
}

import {report30,saveDownload,type Footprint} from "./workspace30.ts";
import {traffic41} from "./budget41.ts";
export function Argus({traffic,targetCap,history,rows,jobs,tr,network,select,tracks}:{traffic:Record<number,number>;targetCap:number;tracks:Map<number,Footprint[]>;history:Point[],rows:{id:number,title?:string,pending?:boolean}[],jobs:Record<number,Job30>,tr:Tr,network?:number,select:(id:number)=>void}){
  const [count,span]=useState(60), [sort,order]=useState("mb");
  const points=history.slice(-count);
  const processes=grouped(rows.filter(t=>!t.pending),jobs);
  const bytes=(ids:number[])=>traffic41(ids,traffic);
  if(sort==="network")processes.sort((a,b)=>(bytes(b.ids)??-1)-(bytes(a.ids)??-1));
  if(sort==="cpu")processes.sort((a,b)=>(b.cpu||0)-(a.cpu||0));
  const memory=metrics(points,"mb");
  const [picked,pick]=useState(0);
  const target=processes.find(p=>p.pid===picked)||processes[0];
  const trail=target?(tracks.get(target.pid)||[]).slice(-count):[];
  const trace=metrics(trail.map(p=>({...p,cpu:0,ram:0})),"mb");
  function downloadReport(){
    const cut=new Map(processes.map(p=>[p.pid,(tracks.get(p.pid)||[]).slice(-count)]));
    saveDownload(report30(points,processes,cut),"VANTA-Argus.csv","text/csv;charset=utf-8");
  }
  return <div className="bench30">
    <strong><Activity size={18}/>VANTA Argus <small>{tr("Замеры","Samples")} · {points.length}</small></strong>
    <div className="bar30">{[15,60,120].map(n=><button key={n} aria-pressed={count===n} onClick={()=>span(n)}>{n}</button>)}
      <button onClick={downloadReport} disabled={!points.length&&!processes.length}><Download/>{tr("Отчёт","Report")} · CSV</button>
      {network!=null&&<small>{tr("Сеть ПК","PC network")} · {size(network)}/s</small>}</div>
    <div className="meters30">{(["cpu","ram","gpu","mb"] as const).map((key,i)=>{
      const m=metrics(points,key),unit=key==="mb"?" MiB":"%";
      return <div key={key} style={{color:["#8dc7ff","#d1a6ff","#8fe0be","#ffb298"][i]}}>
        <small>{key==="mb"?"VANTA":key.toUpperCase()}</small><b>{m.last!=null?m.last+unit:"—"}</b>
        <svg viewBox="0 0 200 44" preserveAspectRatio="none" aria-hidden="true"><path d={m.path} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke"/></svg>
        <small>Ø {m.average!=null?m.average+unit:"—"}</small></div>
    })}</div>
    {memory.delta!==undefined&&<p>{tr("Изменение памяти VANTA","VANTA memory change")} · {memory.delta>0?"+":""}{memory.delta} MiB</p>}
    <div className="bar30">{tr("Процессы вкладок","Tab processes")}
      {["mb","cpu","network"].map(k=><button key={k} aria-pressed={k===sort} onClick={()=>order(k)}>{k==="cpu"?"CPU":k==="network"?tr("Сеть","Network"):"RAM"}</button>)}</div>
    {target&&<div className="pid30">
      <div className="bar30"><b>PID {target.pid} · {target.mb??"—"} MiB</b>
        <small>{trace.delta===undefined?tr("Ожидание замеров","Gathering samples"):"Δ "+(trace.delta>0?"+":"")+trace.delta+" MiB"}</small>
        <button onClick={()=>select(target.ids[0])}>{tr("К вкладке","Open tab")}</button></div>
      {trail.length>1&&<svg viewBox="0 0 200 44" preserveAspectRatio="none" aria-hidden="true"><path d={trace.path} fill="none" stroke="#90d5f7" strokeWidth="2" vectorEffect="non-scaling-stroke"/></svg>}
      <small>{tr("Память процесса измеряется при открытом Argus","Process memory is sampled with Argus open")} · {trail.length}</small>
    </div>}
    <div className="list30">{processes.map(g=><button key={g.pid} aria-pressed={target?.pid===g.pid} onClick={()=>pick(g.pid)}>
      <small>PID {g.pid}</small><span>{rows.find(t=>t.id===g.ids[0])?.title||"VANTA"} {g.ids.length>1?"+"+(g.ids.length-1):""}</span>
      <small>{targetCap>0&&((jobs[g.ids[0]]?.limit41??0)<0?tr("Лимит недоступен","Cap unavailable"):jobs[g.ids[0]]?.limit41===targetCap?"CPU ≤ "+targetCap+"%":tr("Без лимита","Uncapped"))}　↓ {bytes(g.ids)===undefined?"—":size(bytes(g.ids)!)}　·　{g.cpu??"—"}% · {g.mb??"—"} MiB</small></button>)}</div>
    <p>{tr("↓ Объём по данным открытых страниц процесса. Кеш и часть сторонних ресурсов могут не учитываться. После навигации отсчёт начинается заново.","↓ Transfer sizes reported by current pages per process. Cache and some third-party resources may be missing. Navigation resets the count.")}</p>
    <p>{tr("Общие процессы учтены один раз. CPU, GPU и RAM в графиках относятся ко всему ПК.","Shared processes appear once. CPU, GPU and RAM charts cover the entire PC.")}</p>
  </div>;
}
