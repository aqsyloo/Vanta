import React,{useState} from "react";
import type {Tab} from "./ui";
import { branch24,roots24 } from "./mirage24";
import {GitBranch,ChevronLeft,BookmarkPlus,Undo2,ArrowUpRight,X,Globe} from "lucide-react";

type Props={
  rows:Tab[]; active:number;tr:(ru:string,en:string)=>string;
  select:(id:number)=>void; save:(branch:Tab[])=>void;
  canClose:(row:Tab)=>boolean; close:(branch:Tab[])=>void;
  undo?:()=>void; remember:boolean;
}
export function Trails24({rows,active,tr,select,save,canClose,close,undo,remember}:Props){
  const [pick,setPick]=useState(active),[count,more]=useState(40);
  const target=rows.find(x=>x.id===pick)??rows.find(x=>x.id===active)??rows[0];
  if(!target)return null;
  const parent=rows.find(x=>x.id===target.parent24);
  const subset=branch24(rows,target.id);
  const list=subset.map(x=>x.item);
  const roots=roots24(rows);
  const valid=list.every(t=>/^https?:\/\//i.test(t.url));
  const allow=valid&&list.every(canClose);
  const title=(t:Tab)=>t.title||t.url||tr("Новая вкладка","New tab");
  const visit=(id:number)=>{setPick(id);more(40)};
  return <div className="trails24" role="region" aria-label="VANTA Trails">
    <div className="trailHead24">
      <div><GitBranch/><b>{tr("Ветка вкладок","Tab trail")}</b>
      <span>{list.length} / {rows.length}</span></div>
      <select aria-label={tr("Начало ветки","Trail root")} value={target.id} onChange={e=>visit(+e.target.value)}>
        {!roots.includes(target)&&<option value={target.id}>{title(target)}</option>}
        {roots.map(t=><option key={t.id} value={t.id}>{title(t)}</option>)}
      </select>
      {parent&&<button onClick={()=>visit(parent.id)}><ChevronLeft/>{tr("К началу","Parent")} · {title(parent)}</button>}
      {target.id!==active&&<button onClick={()=>visit(active)}>{tr("Текущая вкладка","Current tab")}</button>}
    </div>
    <div className="trailList24">
    {subset.slice(0,count).map(({item:t,depth})=><div key={t.id} className={t.id===active?"current24":""} style={{paddingLeft:Math.min(depth,6)*16}}>
      {depth>0&&<i aria-hidden="true"/>}
      <button title={t.url} onClick={()=>select(t.id)}>
        <Globe/><span><b>{title(t)}</b><small>{t.url.split("/")[2]}</small></span><ArrowUpRight/>
      </button>
      {depth>0&&<button title={tr("Выбрать ветку","Select branch")} onClick={()=>visit(t.id)}><GitBranch/></button>}
    </div>)}
    {subset.length>count&&<button onClick={()=>more(count+40)}>{tr("Показать ещё","Show more")}</button>}
    </div>
    <div className="trailFoot24">
      {remember&&<button disabled={!valid} onClick={()=>save(list)}><BookmarkPlus/>{tr("Сохранить набор","Save set")}</button>}
      <button disabled={!allow} onClick={()=>close(list)}><X/>{tr("Закрыть ветку","Close trail")}</button>
      {undo&&<button onClick={undo}><Undo2/>{tr("Вернуть ветку","Restore trail")}</button>}
    </div>
    <p>{!valid?tr("Откройте ссылку в новой вкладке, чтобы начать ветку.","Open a link in a new tab to start a trail."):
    !allow?tr("Занятые или защищённые вкладки нельзя закрыть вместе с веткой.","Active tasks or protected tabs prevent closing this trail."):
     tr("Откройте ссылку в новой вкладке. Здесь будет видна связь между страницами.","Links opened in new tabs appear beneath their source page.")}</p>
  </div>;
}
