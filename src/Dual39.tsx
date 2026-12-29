import React,{useEffect,useRef,useState} from "react";
import {FolderOpen,ArrowRightLeft,Search,Archive,FileText,RefreshCw,Check,Copy,MoveRight,X,HardDrive,ChevronRight} from "lucide-react";
import {archive39,entries39,plan39,visibleName39} from "./archive39.ts";
import {size} from "./workbench.ts";
type Tr=(ru:string,en:string)=>string;
type Entry={name:string,size:number};
type Dir={title:string,items:Entry[],limited:boolean};
type Result={status:string,key:number,slots?:(Dir|null)[],names?:string[]};
type Item={side:number,index:number};
type Review=Item&{move:boolean};
let seq=0;
export function Names39({names,tr}:{names:string[],tr:Tr}){
 const [query,filter]=useState(""),[n,more]=useState(80);
 const found=React.useMemo(()=>entries39(names,query),[names,query]);
 return <div className="names39">
   <div className="bar30"><Search size={15}/><input aria-label={tr("Поиск в архиве","Search archive")} placeholder={tr("Найти в архиве","Find an entry")} value={query} onChange={e=>{filter(e.target.value);more(80)}}/>
     <small>{found.length} / {names.length}</small></div>
   <div className="rows39" key={query}>
    {found.slice(0,n).map((name,i)=><div key={i}><FileText size={14}/><bdi>{name}</bdi></div>)}
    {!found.length&&<p>{names.length?tr("Ничего не найдено","No matches"):tr("Пустой архив","Empty archive")}</p>}
    {found.length>n&&<button onClick={()=>more(n+100)}>{tr("Ещё","More")} · {Math.min(100,found.length-n)}</button>}
   </div>
 </div>
}
export function Dual39({tr,send}:{tr:Tr,send:(op:string,data:object)=>void}){
 const [slots,update]=useState<(Dir|null)[]>([null,null]),[search,filter]=useState(["",""]);
 const [notice,tell]=useState(""),[review,ask]=useState<Review>(),[busy,wait]=useState(false);
 const [listing,show]=useState<{name:string,names:string[]}>(),[selected,pick]=useState<Item>(),[over,hover]=useState(-1);
 const pending=useRef<{key:number,action:string,name:string,side:number}|undefined>(undefined);
 const drag=useRef<(Item&{id:number,x:number,y:number,moved:boolean})|undefined>(undefined);
 const suppress=useRef(false);
 function track(e:React.PointerEvent<HTMLButtonElement>,release=false){
   const item=drag.current;
   if(!item||item.id!==e.pointerId)return;
   if(Math.hypot(e.clientX-item.x,e.clientY-item.y)>6)item.moved=true;
   const node=document.elementFromPoint(e.clientX,e.clientY)?.closest("[data-slot39]");
   const target=node?Number(node.getAttribute("data-slot39")):-1;
   const valid=item.moved&&target>=0&&item.side!==target&&!!slots[target];
   if(release){
     drag.current=undefined;hover(-1);
     suppress.current=item.moved;
     if(valid)prepare({side:item.side,index:item.index},false);
   }else hover(valid?target:-1);
 }
 const [max,more]=useState([80,80]);
 const labels:Record<string,string>={
   cancel:"",exists:tr("Такое имя уже занято. Файлы не заменены.","That name is taken. No files replaced."),
   busy:tr("Дождитесь окончания операции","Wait for the current operation"),
   picker:tr("Выбор папки недоступен","Folder picker unavailable"),
   folder:tr("Выберите доступную папку","Choose an accessible folder"),
   changed:tr("Файл изменился. Обновите список.","File changed. Refresh the list."),
   missing:tr("Файл не найден. Обновите список.","File missing. Refresh the list."),
   write:tr("Не удалось записать файл. Проверьте права и место.","Could not write file. Check permissions and storage."),
   archive:tr("Не удалось прочитать оглавление. Проверьте формат и шифрование.","Cannot list this archive. Check format and encryption."),
   limit:tr("Слишком большое оглавление","Directory is too large")
 };
 useEffect(()=>{
   function receive(e:Event){
     const result=(e as CustomEvent<Result>).detail,req=pending.current;
     if(!req||req.key!==result.key)return;
     pending.current=undefined;wait(false);
     if(result.status!=="ok"){tell(labels[result.status]??labels.folder);return}
     if(result.slots)update(result.slots);
     if(result.names)show({name:req.name,names:result.names});
     else {
       pick(undefined);show(undefined);
       if(req.action==="pick")filter(old=>old.map((q,i)=>i===req.side?"":q));
       if(["copy","move"].includes(req.action))tell((req.action==="copy"?tr("Скопировано","Copied"):tr("Перемещено","Moved"))+" · "+req.name);
     }
   }
   window.addEventListener("files39Result",receive);
   return ()=>{window.removeEventListener("files39Result",receive);send("files39",{action:"clear"})}
 },[]);
 function run(action:string,side=0,index=-1){
   if(pending.current)return;
   const key=++seq;
   pending.current={key,action,side,name:slots[side]?.items[index]?.name||""};
   wait(true);tell("");ask(undefined);send("files39",{action,key,side,index});
 }
 function prepare(item:Item,move:boolean){
   const {side,index}=item,from=slots[side]?.items[index],to=slots[1-side];
   if(!from||!to||busy)return;
   show(undefined);pick(item);ask(undefined);
   if(plan39(from.name,to.items.map(f=>f.name),side,1-side)==="exists"){tell(labels.exists);return}
   tell("");ask({...item,move});
 }
 const focus=selected&&slots[selected.side]?.items[selected.index];
 return <div className="dual39" aria-busy={busy}>
  <div className="bar30 top39"><ArrowRightLeft size={17}/><b>{tr("Две папки","Two folders")}</b>
   <small>{tr("Перетащите файл во вторую панель для копирования","Drag a file to the other pane to copy")}</small>
   <button disabled={busy||!slots.some(Boolean)} onClick={()=>run("refresh")}><RefreshCw size={14}/>{tr("Обновить","Refresh")}</button>
  </div>
  <div className="pair39">{slots.map((dir,side)=>{
    const files=dir?.items.map((item,index)=>({...item,index})).filter(f=>f.name.toLowerCase().includes(search[side].trim().toLowerCase()))||[];
    return <div className={"slot39"+(over===side?" over39":"")} key={side} data-slot39={side}>
     <div className="bar30 folder39"><i>{side?"B":"A"}</i>
       <button disabled={busy} onClick={()=>run("pick",side)} aria-label={tr("Выбрать папку ","Choose folder ")+(side?"B":"A")}>
        <FolderOpen size={16}/><span>{dir?.title||tr("Выбрать папку","Choose folder")}</span>
       </button>{dir&&<small>{files.length}{dir.limited?" / 2000+":""}</small>}
     </div>
     {dir?<><div className="bar30"><Search size={14}/><input aria-label={tr("Поиск в ","Search in ")+dir.title} placeholder={tr("Поиск по имени","Filter by name")} value={search[side]}
       onChange={e=>{const s=e.target.value;filter(old=>old.map((q,i)=>i===side?s:q));more(old=>old.map((m,i)=>i===side?80:m));pick(undefined);ask(undefined);show(undefined)}}/></div>
       <div className="rows39">
       {files.slice(0,max[side]).map(f=><button key={f.index} title={f.name} disabled={busy} draggable={false}
        aria-pressed={selected?.side===side&&selected.index===f.index}
        onPointerDown={e=>{
          suppress.current=false;
          if(e.button!==0||!e.isPrimary||!slots[1-side])return;
          drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,side,index:f.index};
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={e=>track(e)} onPointerUp={e=>track(e,true)}
        onLostPointerCapture={()=>{drag.current=undefined;hover(-1)}}
        onPointerCancel={()=>{drag.current=undefined;hover(-1)}}
        onClick={e=>{if(e.detail!==0&&suppress.current){suppress.current=false;return}pick({side,index:f.index});ask(undefined);show(undefined);tell("");if(archive39(f.name))run("archive",side,f.index)}}>
        {archive39(f.name)?<Archive size={16}/>:<FileText size={16}/>}<span>{f.name}</span><small>{size(f.size)}</small></button>)}
       {!files.length&&<p>{tr("Нет файлов","No files")}</p>}
       {files.length>max[side]&&<button onClick={()=>more(old=>old.map((m,i)=>i===side?m+100:m))}>+ {Math.min(100,files.length-max[side])}</button>}
       </div>
     </>:<div className="void39"><HardDrive size={28}/><small>{side?tr("Вторая папка","Second folder"):tr("Первая папка","First folder")}</small></div>}
    </div>
  })}</div>
  {busy&&<p role="status">{tr("Обработка…","Working…")}</p>}
  {notice&&<p role="status">{notice}</p>}
  {focus&&selected&&!review&&<div className="bar30 focus39"><bdi>{focus.name}</bdi>
    {slots[1-selected.side]?<>
      <button disabled={busy} onClick={()=>prepare(selected,false)}><Copy size={14}/>{tr("Копировать","Copy")}</button>
      <button disabled={busy} onClick={()=>prepare(selected,true)}><MoveRight size={14}/>{tr("Переместить","Move")}</button>
    </>:<small>{tr("Для переноса выберите вторую папку","Pick another folder for transfers")}</small>}</div>}
  {review&&focus&&<div role="group" className="review39">
    <strong>{review.move?tr("Переместить файл?","Move file?"):tr("Скопировать файл?","Copy file?")}</strong>
    <div className="bar30"><bdi>{slots[review.side]?.title} / {focus.name}</bdi><ChevronRight size={16}/><bdi>{slots[1-review.side]?.title}</bdi></div>
    <div className="bar30"><small>{review.move?tr("Файл уйдёт из исходной папки.","The file will leave its original folder."):tr("Оригинал останется на месте.","The original stays in place.")}</small>
      <button onClick={()=>ask(undefined)}>{tr("Отмена","Cancel")}</button>
      <button className="approve39" onClick={()=>run(review.move?"move":"copy",review.side,review.index)}><Check size={14}/>{tr("Подтвердить","Confirm")}</button>
    </div>
  </div>}
  {listing&&<div className="review39"><div className="bar30"><Archive size={16}/><bdi>{visibleName39(listing.name)}</bdi>
    <small>{tr("Без распаковки","Listing only")}</small><button onClick={()=>show(undefined)} aria-label={tr("Закрыть архив","Close archive")}><X size={14}/></button></div>
    <Names39 tr={tr} names={listing.names}/></div>}
  <small>{tr("До 2 000 файлов в папке. ZIP, ZIP64, RAR и 7z зависят от поддержки Windows.","Up to 2,000 files per folder. ZIP, ZIP64, RAR and 7z depend on Windows support.")}</small>
 </div>
}
