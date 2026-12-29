import React,{useEffect,useRef,useState} from "react";
import {ArrowDownToLine,ArrowRight,Smartphone,Monitor,Layers,Triangle,CheckCircle2,ShieldCheck,RefreshCw} from "lucide-react";
import {localTransfer,preview42,response42,status42,type Receipt42} from "./prisma42.ts";
type Tr=(ru:string,en:string)=>string;
type Send=(op:string,data:object)=>void;
let sequence=0;
function Label42({tr,peer}:{tr:Tr,peer?:string}){
  return <div className="cap42"><span className="mark42"><Triangle size={21}/></span>
    <div><strong>Prisma</strong><small>{peer||tr("Передача загрузок","Download routing")}</small></div>
    <span className="tag42">{peer?<Smartphone/>:<Monitor/>}{peer?"Link 5":"Windows"}</span></div>
}
function Address42({value}:{value:string}){
  const item=preview42(value);
  return item?<div className="path42"><bdi dir="ltr"><ShieldCheck size={16}/> {item.host}</bdi><code dir="ltr">{item.href}</code></div>:null;
}
export function Prisma42({tr,send,url,initial,local,onLink}:{tr:Tr,send:Send,url:string,initial:string,local:boolean,onLink:()=>void}){
  const [input,edit]=useState(initial),[external,pick]=useState(!local),[later,defer]=useState(true);
  const [result,set]=useState(""),[count,total]=useState(0);
  const request=useRef<{id:number;action:string}|undefined>(undefined);
  const [lanes,streams]=useState(4),[rate,cap]=useState(0);
  const target=preview42(input),wait=result==="wait";
  const blocked=wait||!target||["prism","vanta","added","unknown"].includes(result);
  useEffect(()=>{
    function receive(e:Event){
      const m=(e as CustomEvent).detail,job=request.current;
      if(!job||job.id!==m.request)return;
      const direct=job.action==="later"||job.action==="now";
      if(direct!==(e.type==="direct34"))return;
      if(direct&&m.action!=="add")return;
      request.current=undefined;
      set(job.action==="now"&&m.error===""?"added":response42(direct?"local":job.action,m.status,m.error));total(m.count||0)
    }
    window.addEventListener("direct34",receive);window.addEventListener("vanta-prism",receive);
    return ()=>{window.removeEventListener("direct34",receive);window.removeEventListener("vanta-prism",receive)};
  },[]);
  useEffect(()=>{
    if(!wait)return;
    const t=setTimeout(()=>{request.current=undefined;set("unknown")},external?165000:15000);
    return ()=>clearTimeout(t);
  },[wait,external]);
  function start(action:string){
    if(request.current||(blocked&&action!=="check")||((action==="later"||action==="now")&&!local))return;
    if(action==="prism"&&!confirm(tr("Передать адрес в Prism?","Send the address to Prism?")+"\n"+target!.href))return;
    const id=++sequence;
    request.current={id,action};set("wait");
    if(action==="later"||action==="now")send("direct34",localTransfer(target!.href,action,id,lanes,rate));
    else send("prismAdd",action==="check"?{check:true,request:id}:{url:target!.href,later,request:id});
  }
  const messages:Record<string,string>={
    connected:tr("Подключено · заданий в Prism","Connected · jobs in Prism")+" · "+count,
    added:tr("Добавлено в очередь VANTA","Added to VANTA queue"),
    busy:tr("Prism обрабатывает запрос","Prism is busy"),
    wait:tr("Ждём ответ очереди…","Waiting for queue…"),
    missing:tr("Prism не найден в Документах / VANTA-Tools / apps / Prism","Prism missing in Documents / VANTA-Tools / apps / Prism"),
    version:tr("Нужна проверенная сборка Prism 1.4.4","Expected the verified Prism 1.4.4 build"),
    link:tr("Проверьте ссылку","Check the address"),
    access:tr("Откройте Prism и проверьте доступ в Настройки → MCP & CLI.","Open Prism and check access in Settings → MCP & CLI.")
  };
  return <div className="prisma42" role="region" aria-label="Prisma">
    <Label42 tr={tr}/>
    <div className="routes42">
      {local&&<button disabled={wait} aria-pressed={!external} onClick={()=>{pick(false);set("")}}><Layers/>VANTA</button>}
      <button disabled={wait} aria-pressed={external} onClick={()=>{pick(true);set("")}}><Triangle/>Prism 1.4.4</button>
    </div>
    <div className="row42">
      <input type="url" aria-label="Prisma HTTPS" dir="ltr" spellCheck={false} autoComplete="off" disabled={wait}
        value={input} onChange={e=>{edit(e.target.value);set("")}} placeholder="https://example.org/file.zip"/>
      {preview42(url)&&<button disabled={wait} onClick={()=>{edit(url);set("")}}>{tr("Из вкладки","Use tab")}</button>}
    </div>
    <Address42 value={input}/>
    {input&&!target?<p role="alert">{tr("Нужен адрес HTTPS без логина, параметров и фрагмента.","Enter HTTPS without credentials, query or fragment.")}</p>:
      external?<label><input type="checkbox" checked={later} disabled={wait} onChange={()=>{defer(!later);set("")}}/>{tr("Добавить в Prism без запуска","Add to Prism without starting")}</label>:
      <div className="settingsB">
        <span>{tr("Потоки","Streams")}</span>
        {[1,2,4].map(n=><button type="button" disabled={wait} key={n} aria-pressed={lanes===n} onClick={()=>streams(n)}>{n}×</button>)}
        <select aria-label={tr("Лимит скорости","Speed limit")} value={rate} disabled={wait} onChange={e=>cap(+e.target.value)}>
          {[0,256,1024,4096].map(n=><option key={n} value={n}>{n===0?tr("Без лимита","Unlimited"):n===256?"256 KiB/s":n/1024+" MiB/s"}</option>)}
        </select>
      </div>}
    <div className="row42">
      <button className="go42" disabled={blocked}
        onClick={()=>start(external?"prism":"now")}><ArrowDownToLine/>{external?tr("В Prism","Send to Prism"):tr("Скачать","Download")}</button>
      {!external&&<button disabled={blocked} onClick={()=>start("later")}>{tr("Позже","Later")}</button>}
      {external?<button disabled={wait} onClick={()=>start("check")}><RefreshCw/>{tr("Проверить подключение","Check connection")}</button>:
        <button disabled={wait} onClick={onLink}><Smartphone/>{tr("Принять с телефона","Receive from phone")}</button>}
    </div>
    {result&&<div role="status" className="state42">{["connected","vanta","prism"].includes(result)&&<CheckCircle2/>}{messages[result]||status42(result,tr)}</div>}
  </div>;
}
export function Delivery42({tr,last,sent}:{tr:Tr;last?:Receipt42;sent?:Receipt42}){
  if(!sent&&!last)return null;
  return <div className="deliver42" aria-live="polite">{[last,sent].map((r,i)=>r&&status42(r.status,tr)?
    <div key={i}><span>{i?"↑":"↓"}　{r.kind==="prisma"?"Prisma":"Link"} · #{r.seq}</span><b>{status42(r.status,tr)}</b></div>:null)}</div>
}
export function Review42({tr,peer,address,act,allowed}:{tr:Tr;peer:string;address?:string;act:(name:string,target?:string)=>void;allowed:boolean}){
  const valid=!!address&&!!preview42(address);
  return <div className="prisma42" role="region" aria-label="Prisma">
    <Label42 tr={tr} peer={peer}/>
    {address&&<Address42 value={address}/>}
    <p>{!allowed?tr("Откройте обычное пространство с сохранением данных.","Use a regular workspace with storage enabled."):
      !address?tr("На телефоне выбрана ссылка для загрузки. Сначала проверьте адрес.","Review the address sent from your phone before queuing it."):
      tr("Проверьте весь адрес. Загрузка останется на паузе до запуска на ПК.","Check the full address. The download stays paused until started on this PC.")}</p>
    <div className="row42">
      {allowed&&(!address?<button className="go42" onClick={()=>act("review42")}>{tr("Проверить адрес","Review address")}<ArrowRight/></button>:valid&&<>
        <button className="go42" onClick={()=>act("queue42","vanta")}><Layers/>{tr("В очередь VANTA","Queue in VANTA")}</button>
        <button onClick={()=>{if(confirm(tr("Передать в Prism без запуска?","Send to Prism without starting?")+"\n"+address))act("queue42","prism")}}><Triangle/>Prism</button></>)}
      <button onClick={()=>act("reject")}>{tr("Отклонить","Decline")}</button>
    </div>
  </div>
}
