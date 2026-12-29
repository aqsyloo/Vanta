import React,{useState} from "react";
import {ArrowUpRight, ArrowDownLeft, ShieldCheck, Copy, Clipboard, HardDrive, LockKeyhole} from "lucide-react";
import {allowed40,encode40,decode40} from "./clip40.ts";
type Tr=(ru:string,en:string)=>string;
export function Send40({items,tr,name,send}:{items:string[];tr:Tr;name:string;send:(raw:string)=>void}){
  const [picked,choose]=useState("");
  const valid=items.filter(allowed40);
  if(!valid.length)return null;
  const text=valid.includes(picked)?picked:valid[0];
  return <details className="card40">
    <summary><Clipboard size={16}/> {tr("Из буфера VANTA","From VANTA clipboard")} · {valid.length}</summary>
    <p>{tr("Получатель","Recipient")}　<bdi>{name}</bdi></p>
    <select aria-label={tr("Выбрать запись","Select item")} value={text} onChange={e=>choose(e.target.value)}>
      {valid.map((v,i)=><option value={v} key={v}>{i+1} · {v.slice(0,60)}</option>)}
    </select>
    <pre dir="auto">{text}</pre>
    <p>{tr("Проверьте текст. Не отправляйте пароли и коды.","Check the text. Never send passwords or codes.")}</p>
    <button className="primary15" onClick={()=>send(encode40(text))}><ArrowUpRight size={16}/>{tr("Отправить одну запись","Send one item")}</button>
  </details>
}
export function Receive40({raw,tr,keep,close}:{raw:string;tr:Tr;keep?:(value:string)=>void;close:()=>void}){
  const text=decode40(raw);
  return <div className="card40" role="region" aria-label="VANTA Clipboard">
    <strong><ArrowDownLeft size={18}/>VANTA Clipboard</strong>
    {text&&keep?<><pre dir="auto">{text}</pre><p>{tr("Сохранить в памяти пространства? Системный буфер не изменится.","Keep in workspace memory? The system clipboard stays unchanged.")}</p>
      <button className="primary15" onClick={()=>{keep(text);close()}}><Copy size={16}/>{tr("В буфер VANTA","Add to VANTA clipboard")}</button></>:
      <p>{tr("Запись недоступна в этом режиме или не прошла проверку.","Clipboard unavailable or item rejected.")}</p>}
    <button onClick={close}>{tr("Отклонить","Dismiss")}</button>
  </div>
}
export function Recovery40({slot,available,accept,quit}:{slot:number;available:boolean;accept:()=>void;quit:()=>void}){
  const [busy,set]=useState(false);
  return <main className="rescue40"><section role="alertdialog" aria-labelledby="restore40">
    <small><ShieldCheck size={18}/> VANTA　 /　RECOVERY CENTER</small>
    <h1 id="restore40">Настройки не читаются</h1>
    <p>Профиль {slot?"0"+slot:"«Основной»"} · library.json</p>
    <div><HardDrive size={21}/><span>{available?"Есть защищённая копия этого профиля. При восстановлении она заменит повреждённые настройки и вернёт закладки на момент сохранения.":"Не удалось открыть защищённую копию. Сохраните папку профиля перед ручным восстановлением. Для отдельного запуска используйте VANTA.exe --safe-mode."}</span></div>
    <p><LockKeyhole size={15}/> Пароли и данные сайтов останутся на месте.</p>
    <footer><button disabled={busy} onClick={quit}>Закрыть без изменений</button>
    {available&&<button disabled={busy} onClick={()=>{set(true);accept()}}>Восстановить профиль</button>}</footer>
  </section></main>
}
