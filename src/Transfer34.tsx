import React,{useEffect,useState} from "react";
import {ArrowUpToLine,Layers,Pause,Play,Trash2,Check,ChevronDown} from "lucide-react";
import {Bulk38} from "./Origin38.tsx";
import {size} from "./workbench.ts";
import {type Direct34,ratio34,controls34} from "./queue34.ts";

type Tr=(ru:string,en:string)=>string;
type Data={items:Direct34[],error:string,held:boolean};
export function Transfer34({send,tr}:{send:(op:string,value:object)=>void,tr:Tr}){

 const [data,set]=useState<Data>({items:[],error:"",held:false});
 const [warning,warn]=useState("");

 const label:Record<string,string>={
    invalid:tr("Нужна прямая HTTPS-ссылка","Enter a direct HTTPS link"),
    locked:tr("Очередь уже занята другим окном","Another window owns this queue"),
    duplicate:tr("Ссылка уже в очереди","Already queued"),
    network:tr("Нет ответа или обрыв. Повторите попытку","Transfer interrupted. Retry"),
    disk:tr("Проверьте доступ и место на диске","Check disk access and free space"),
    changed:tr("Версия изменилась. Удалите задачу и добавьте заново","Version changed. Remove and add again"),
    limit:tr("Лимит — 16 задач, до 16 ГиБ каждая","Limit of 16 jobs, 16 GiB each"),
    active:tr("Загрузка","Active"),paused:tr("Пауза","Paused"),queued:tr("В очереди","Queued"),
    stopping:tr("Остановка…","Stopping…"),done:tr("Сохранено","Saved")
 };
 function request(action:string,job?:string,extra:object={}){
   warn("");send("direct34",{action,job,...extra});
 }
 useEffect(()=>{
   function update(event:Event){
     const result=(event as CustomEvent<Data&{action:string}>).detail;
     if(result.error&&result.action!=="add")warn(result.error);
     set(result);
   }
   window.addEventListener("direct34",update);request("list");
   const tick=setInterval(()=>send("direct34",{action:"list"}),750);
   return ()=>{clearInterval(tick);window.removeEventListener("direct34",update)};
 },[]);

 function limit(value:number,onChange:(n:number)=>void){
   return <select aria-label={tr("Лимит скорости","Speed limit")} value={value} onChange={e=>onChange(+e.target.value)}>
     {[0,256,1024,4096].map(n=><option key={n} value={n}>{n?size(n*1024)+"/s":tr("Без лимита","Unlimited")}</option>)}
   </select>;
 }

 const count=data.items.filter(j=>["active","queued","paused","stopping"].includes(j.state)).length;
 return <div className="direct34">
   <div className="row34 head34"><span><Layers size={18}/>{tr("Прямая загрузка","Direct download")}</span><small>{tr("В очереди","In queue")} · {count}</small></div>

   {data.items.length>0&&<Bulk38 tr={tr} rows={data.items} act={action=>request(action)}/>}
   {data.held&&<small>{tr("Ожидание по расписанию или игровому профилю","Waiting for schedule or gaming profile")}</small>}
   {warning&&<small role="alert">{label[warning]||warning}</small>}
   {data.items.map(j=>{
     const buttons=controls34(j.state),fraction=ratio34(j);
     return <div key={j.id} className={"item34 "+j.state}>
       <div className="row34"><b title={j.name}>{j.name}</b><span>{label[j.state]}</span></div>
       <div className="rail34">{Array.from({length:j.workers||j.lanes},(_,i)=>
         <i key={i}><u style={{width:100*Math.min(1,Math.max(0,fraction*(j.workers||j.lanes)-i))+"%"}}/></i>)}</div>
       <div className="row34 spec34"><small>{j.host} · {j.workers||j.lanes}×</small>
       <small>{size(j.done)}{j.total?" / "+size(j.total)+" · "+Math.floor(fraction*100)+"%":""}</small></div>
       <div className="row34">
         {buttons.limit&&limit(j.rate,rate=>request("rate",j.id,{rate}))}
         {buttons.first&&<button onClick={()=>request("first",j.id)}><ArrowUpToLine/>{tr("Выше","First")}</button>}
         {buttons.pause&&<button onClick={()=>request("pause",j.id)}><Pause/>{tr("Пауза","Pause")}</button>}
         {buttons.resume&&<button onClick={()=>request("resume",j.id)}><Play/>{tr("Продолжить","Resume")}</button>}
         {j.sha&&<details><summary><Check size={14}/> SHA-256 <ChevronDown size={14}/></summary><code>{j.sha}</code></details>}
         {buttons.remove&&<button className="remove34" aria-label={tr("Убрать","Remove")+" "+j.name}
          onClick={()=>{if(!j.done||j.sha||confirm(tr("Удалить задачу и её незавершённые части?","Remove this job and its partial data?")))request("remove",j.id)}}><Trash2/></button>}
       </div>
     </div>
   })}
   <details><summary>{tr("Как работает докачка","How resume works")}</summary>
     <small>{tr("Ссылка и готовые части по 4 МиБ остаются в профиле. После перезапуска нажмите «Продолжить». Если сервер не подтверждает версию и диапазоны, файл загрузится целиком с начала. Сохранение в «Загрузки» с префиксом VANTA. Без перенаправлений и авторизации.","Links and finished 4 MiB blocks stay in this profile. Resume manually after restarting. Without ranges and a strong ETag the file restarts as a single stream. Saved to Downloads with a VANTA prefix. No redirects or sign-in.")}</small>
   </details>
 </div>;
}
