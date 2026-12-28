import React,{useState} from "react";
import {ArrowUpRight,Check,Clipboard,Code2,Globe,Info,Link2,Pause,Play,Plus,ShieldCheck,Trash2,X} from "lucide-react";
import {api35,apps35,catalog35,origin35,run35,type Grants35,type Tool35} from "./actions35.ts";

type Tr=(ru:string,en:string)=>string;
type Data35={apps35:string[],grants35:Grants35};
type Props={tr:Tr,url:string,title:string,db:Data35,save:(patch:Partial<Data35>)=>void,message:(s:string)=>void};
export function Apps35({tr,url,db,save,launch,split}:Props & {launch:(s:string)=>void,split:boolean}){
  const [entry,type]=useState(origin35(url));
  const pin=origin35(entry.trim()), list=db.apps35;
  const can=!!pin&&!list.includes(pin)&&list.length<8;
  return <div className="work35">
    <div className="hero35">
      <strong>{tr("Запуск в боковой панели","Open in the sidebar")}</strong>
      <p>{tr("Сохраняется только главная страница HTTPS-сайта. Последний открытый сайт будет первым в списке.","Only the HTTPS homepage is saved. Your most recent app goes first.")}</p>
      <form onSubmit={e=>{e.preventDefault();if(can){save({apps35:[...list,pin]});type("")}}}>
        <input aria-label={tr("Адрес приложения","App address")} value={entry} onChange={e=>type(e.target.value)} placeholder="https://example.org" maxLength={8192}/>
        <button className="go35" disabled={!can}><Plus/>{tr("Закрепить","Pin")}</button>
      </form>
      {entry&&<small>{pin?(list.includes(pin)?tr("Уже закреплено","Already pinned"):pin):tr("Введите HTTPS-адрес без логина и пароля","Enter an HTTPS address without credentials")}</small>}
    </div>
    <div className="cap35">{tr("Закреплённые","Pinned")} · {list.length} / 8</div>
    {split&&<p>{tr("Выйдите из разделённого режима для запуска.","Leave split view to open an app.")}</p>}
    {!list.length&&<p>{tr("Откройте сайт или вставьте его адрес выше.","Open a site or paste its address above.")}</p>}
    <div className="apps35">{list.map(site=><div key={site}>
      <button disabled={split} onClick={()=>{save({apps35:apps35([site,...list])});launch(site)}}><Globe/><span>{new URL(site).host}</span><ArrowUpRight/></button>
      <button aria-label={tr("Открепить ","Unpin ")+site} onClick={()=>save({apps35:list.filter(v=>v!==site)})}><X/></button>
    </div>)}</div>
  </div>
}
export function Tools35({tr,url,title,db,save,message,initial}:Props & {initial?:Tool35}){
  const [choice,choose]=useState<Tool35|undefined>(initial);
  const items={
    clean:{icon:<Link2/>,name:tr("Чистая ссылка","Clean link"),info:tr("Убирает UTM и рекламные метки при копировании.","Removes UTM and ad tracking parameters when copying.")},
    citation:{icon:<Code2/>,name:tr("Ссылка Markdown","Markdown link"),info:tr("Вставляйте название страницы и ссылку в заметки.","Format a page title and link for your notes.")},
    inspect:{icon:<Info/>,name:tr("Разбор адреса","Inspect URL"),info:tr("Показывает протокол, домен, путь и имена параметров.","Shows protocol, domain, path and parameter names.")}
  };
  function change(key:Tool35,version:number){
    const grants35={...db.grants35};
    if(version)grants35[key]=version;else delete grants35[key];
    save({grants35});choose(undefined);
  }
  return <div className="work35">
    <div className="hero35"><strong><ShieldCheck/>{tr("Локальные расширения","Local extensions")}</strong>
      <p>{tr("Работают по нажатию на текущей странице. Перед установкой проверьте доступ.","Run on demand on the current page. Review access before installation.")}</p>
    </div>
    <div className="cap35">VANTA API {api35} · {tr("Активны","Enabled")} {catalog35.filter(k=>db.grants35[k]===api35).length} / {catalog35.length}</div>
    {catalog35.map(key=>{
      const item=items[key],version=db.grants35[key],on=version===api35,selected=choice===key;
      const result=selected&&on?run35(key,db.grants35,url,title):"";
      const permission=key==="citation"?tr("Адрес и заголовок вкладки","Tab address and title"):tr("Адрес вкладки","Tab address");
      return <div className="item35" key={key}>
        <div className="line35"><span className="icon35">{item.icon}</span>
          <div><strong>{item.name}</strong><p>{item.info}</p></div>
          <button aria-expanded={selected} className={on?"go35":""} onClick={()=>choose(selected?undefined:key)}>
            {selected?tr("Свернуть","Close"):on?tr("Открыть","Open"):version?tr("Выключено","Disabled"):tr("Доступ","Review")}
          </button>
        </div>
        {selected&&<div className="details35">
          <small>{permission}{key!=="inspect"&&tr(" · Запись в буфер по нажатию"," · Clipboard write on request")} · API {api35}</small>
          {on&&(result?<pre>{result}</pre>:<p>{tr("Сначала откройте веб-страницу.","Open a web page first.")}</p>)}
          <div className="controls35">
            {on&&key!=="inspect"&&<button className="go35" disabled={!result}
              onClick={async()=>{if(!result)return;try{await navigator.clipboard.writeText(result);message(tr("Скопировано","Copied"))}catch{message(tr("Не удалось скопировать","Copy failed"))}}}><Clipboard/>{tr("Копировать","Copy")}</button>}
            {!version?<button className="go35" onClick={()=>change(key,api35)}><Check/>{tr("Разрешить и установить","Allow and install")}</button>:
              <><button onClick={()=>change(key,-version)}>{on?<Pause/>:<Play/>}{on?tr("Отключить","Disable"):tr("Включить","Enable")}</button>
                <button onClick={()=>change(key,0)}><Trash2/>{tr("Удалить","Remove")}</button></>}
          </div>
        </div>}
      </div>
    })}
  </div>
}
