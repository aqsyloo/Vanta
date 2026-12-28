import React,{useEffect,useRef,useState} from "react";
import {Box,FileSearch,FolderOpen,ShieldCheck,Copy,Check,Pause,Play} from "lucide-react";
import {platform38,compare38,bulk38} from "./origin38.ts";
import {size} from "./workbench.ts";
type Tr=(ru:string,en:string)=>string;
type Send=(op:string,data:object)=>void;
type Report={name:string,size:number,hash:string,signature:string,publisher:string};
type Result={status:string,key:number,file?:Report,done?:number,size?:number};
let count38=0;
export function Origin38({files,tr,send}:{files:string[],tr:Tr,send:Send}){
 const [result,set]=useState<Result>({status:"",key:0});
 const [expected,type]=useState(""),[copied,mark]=useState(false),[filter,choose]=useState("");
 const key=useRef(0);
 useEffect(()=>{
   function update(event:Event){
     const res=(event as CustomEvent<Result>).detail;
     if(!key.current||res.key!==key.current)return;
     if(res.status==="missing")set(old=>({...old,status:"missing"}));else set(res);
   }
   window.addEventListener("file38Result",update);
   return ()=>{window.removeEventListener("file38Result",update);if(key.current)send("file38",{action:"cancel",key:key.current})};
 },[]);
 function pick(){
   key.current=++count38;type("");mark(false);set({status:"progress",key:key.current});
   send("file38",{action:"pick",key:key.current});
 }
 const f=result.file;
 const active=result.status==="progress",target=f?platform38(f.name):"";
 const sign:Record<string,string>={verified:tr("Подпись подтверждена","Signature verified"),unsigned:tr("Подпись отсутствует","No signature"),unverified:tr("Подпись не подтверждена","Signature not verified"),na:tr("Подпись Windows не проверялась","Windows signature not checked")};
 const compare=compare38(f?.hash||"",expected);
 const match={match:tr("Совпадает","Match"),mismatch:tr("Не совпадает","Mismatch"),invalid:tr("Нужны 64 знака 0–9 и A–F","Enter 64 hex digits"),empty:""};
 const packages=Array.from(new Set(files.filter(name=>platform38(name))));
 const visible=packages.filter(name=>!filter||platform38(name)===filter);
 return <div className="origin38">
   <div className="title38">
     <i><Box size={23}/></i>
     <div><h3>{tr("Центр установщиков","Installer Center")}</h3>
       <small>{tr("Проверка на этом ПК без запуска файла","Check files locally without running them")}</small></div>
     <button className="primary38" onClick={pick} disabled={active}><FileSearch size={16}/>{tr("Выбрать файл","Choose file")}</button>
   </div>
   {active&&<div className="line38" role="status"><progress value={result.size?result.done:undefined} max={result.size||1}/>
     <button onClick={()=>{send("file38",{action:"cancel",key:key.current});key.current=0;set({key:0,status:"cancel"})}}>{tr("Отмена","Cancel")}</button></div>}
   {result.status==="error"&&<p role="alert">{tr("Не удалось прочитать файл. Выберите доступный файл с локального диска.","Cannot read the file. Choose an accessible file on a local drive.")}</p>}
   {result.status==="missing"&&<p role="alert">{tr("Не удалось найти файл","File not found")}</p>}
   {f&&<div className="result38">
     <div className="line38"><b dir="auto">{f.name}</b><span>{target&&target+" · "}{size(f.size)}</span>
       <button aria-label={tr("Показать в папке","Show in folder")} onClick={()=>send("file38",{action:"reveal",key:key.current})}><FolderOpen size={16}/></button></div>
     <div className={"sign38 "+f.signature}>{f.signature==="verified"&&<ShieldCheck size={17}/>}{sign[f.signature]}{f.publisher&&<bdi> · {f.publisher}</bdi>}</div>
     {f.signature!=="na"&&<small>{tr("Windows проверяет подпись локально. Онлайн-проверка отзыва отключена для этой операции.","Windows checks the signature offline. Revocation is not checked online.")}</small>}
     <div className="line38"><code dir="ltr">{f.hash}</code>
       <button aria-label={tr("Копировать SHA-256","Copy SHA-256")} onClick={()=>navigator.clipboard.writeText(f.hash).then(()=>mark(true),()=>mark(false))}>{copied?<Check size={15}/>:<Copy size={15}/>}</button></div>
     <div className="line38"><input value={expected} spellCheck={false} aria-label="SHA-256" placeholder={tr("Вставьте SHA-256 с сайта издателя","Paste the publisher’s SHA-256")} onChange={e=>type(e.target.value)}/>
       <strong role="status" className={compare}>{match[compare]}</strong></div>
   </div>}
   {packages.length>0&&<details className="history38"><summary>{tr("Установщики в истории","Packages in history")} · {packages.length}</summary>
     <div className="line38">{["","Windows","Android","iOS"].map(k=><button key={k} aria-pressed={k===filter} onClick={()=>choose(k)}>{k||tr("Все","All")}</button>)}</div>
     {visible.length===0&&<p>{tr("Нет записей","No entries")}</p>}
     {visible.map(n=><div className="line38" key={n}><bdi>{n.split(/[\\/]/).at(-1)}</bdi><small>{platform38(n)}</small></div>)}
     <small>{tr("Для проверки выберите сохранённый файл на диске.","Choose a saved file on disk to inspect it.")}</small>
   </details>}
 </div>
}
export function Bulk38({rows,tr,act}:{rows:{state:string}[],tr:Tr,act:(action:string)=>void}){
 const {pause,resume,stopping}=bulk38(rows);
 return <div className="bulk38">
   <button disabled={!pause} onClick={()=>act("pauseAll")}><Pause size={14}/>{tr("Пауза для всех","Pause all")} · {pause}</button>
   <button disabled={!resume||stopping} onClick={()=>act("resumeAll")}><Play size={14}/>{tr("Продолжить все","Resume all")} · {resume}</button>
 </div>;
}
