import {directURL} from "./workbench.ts";
export type Receipt42={seq:number;kind:string;status:string};
type Tr=(ru:string,en:string)=>string;
export function status42(status:string,tr:Tr):string{
  switch(status){
    case "pending":return tr("Ожидает решения","Awaiting review");
    case "review":return tr("На проверке","Under review");
    case "sending":return tr("Передаём в очередь…","Adding to queue…");
    case "received":return tr("Получено","Received");
    case "declined":return tr("Отклонено","Declined");
    case "cancelled":return tr("Отменено","Cancelled");
    case "vanta":return tr("В очереди VANTA · на паузе","In VANTA queue · paused");
    case "prism":return tr("Задание принято Prism","Prism accepted the job");
    case "duplicate":return tr("Уже есть в очереди","Already queued");
    case "failed":return tr("Не добавлено. Проверьте очередь и доступ.","Not added. Check queue and access.");
    case "unknown":return tr("Ответ не получен. Проверьте очередь перед повтором.","No confirmation. Check the queue before retrying.");
    default:return "";
  }
}
export function preview42(value:string){
  const raw=value.trim();
  if(!/^https:\/\/[^/@?#\s\\]+\/[^\s?#\\]+$/i.test(raw)||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(raw))return;
  const href=directURL(raw);
  if(!href||href.length>4096)return;
  const u=new URL(href);
  return {href,host:u.hostname,file:u.pathname.split("/").pop()||u.hostname};
}
export function response42(action:string,status:string,error?:string){
  if(action==="check")return status==="connected"?"connected":status||"unknown";
  if(action==="local")return error===""?"vanta":error==="duplicate"?"duplicate":"failed";
  return status==="ok"?"prism":status||"unknown";
}
export function localTransfer(href:string,mode:"later"|"now",request:number,lanes:number,rate:number){
  return {action:"add",request,url:href,later:mode==="later",lanes,rate};
}
