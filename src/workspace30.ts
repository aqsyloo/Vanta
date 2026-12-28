import {recordMoment,type Moment} from "./lumen.ts";
import type {Point} from "./workbench.ts";
export type Page30={id:number;title:string;url:string;folder?:string;space:number;pin?:boolean;detached?:boolean};
// Reserve the same width for the two sets of window controls.
export function stripLayout(width:number){
  const rail=width<660?120:width<980?155:188;
  const size=2*Math.min(8,Math.max(1,Math.floor((width-rail*2-56)/188)));
  return {rail,size};
}

// Both halves must have the same total width, including on the last page.
export function lightStrip(width:number,count:number,enabled:boolean){
  const normal=stripLayout(width);
  const expanded=2*Math.min(8,Math.max(1,Math.floor((width-normal.rail*2-56)/126)));
  const compact=enabled && count>=6 && count>normal.size && expanded>normal.size;
  return {...normal,compact,size:compact?expanded:normal.size};
}
export function lightTracks(half:number,active:number,compact:boolean){
  const side=(start:number)=>{
    if(!compact || active<start || active>=start+half) return "repeat("+half+",minmax(0,1fr))";
    const unit=half/(half+2);
    return Array.from({length:half},(_,i)=>"minmax(0,"+(active===start+i?3*unit:unit)+"fr)").join(" ");
  };
  return side(0)+" 48px "+side(half);
}
export function clusters(pages:Page30[],space:number,query:string,byHost:boolean,other:string){
  const found=new Map<string,Page30[]>(),q=query.trim().toLowerCase();
  if(![0,1,2].includes(space))return [];
  for(const p of pages){
    if(p.space!==space||p.detached)continue;
    let domain="";
    try{domain=new URL(p.url).hostname.replace(/^www\./,"")}catch{}
    const name=(!byHost&&p.folder)||domain||other;
    if(![p.title,name,domain].join(" ").toLowerCase().includes(q))continue;
    if(!found.has(name))found.set(name,[]);
    found.get(name)!.push(p);
  }
  return Array.from(found,([name,list])=>({name,list}));
}
export function position30(n:number,count:number){
  const a=-Math.PI*.5+2*Math.PI*n/Math.max(1,count);
  return {x:50+35*Math.cos(a),y:50+35*Math.sin(a)};
}
export function step30(at:number,n:number,delta:number){
  return n?((at+delta)%n+n)%n:0;
}
const MAX=64;
function validFolder(value:unknown){
  return typeof value==="string"&&value.length<=32&&!/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(value);
}
function sharedLink(raw:string){
  if(typeof raw!=="string"||raw.length>4096||!/^https:\/\/[^/]/i.test(raw)||/[\s\x00-\x1f\\?#\u202a-\u202e\u2066-\u2069]/.test(raw))return false;
  try{
    const u=new URL(raw);
    const authority=raw.slice(8).split("/")[0];
    return u.protocol==="https:"&&!!u.hostname&&!u.username&&!u.password&&!authority.includes("@")&&!authority.includes("%");
  }catch{return false}
}
export function packProject(moment:Moment){
  const pages=moment.pages.filter(p=>sharedLink(p.url)&&!p.detached&&p.space===moment.space&&validFolder(p.folder||"")).slice(0,MAX);
  if(!pages.length||![0,1,2].includes(moment.space))return null;
  const ids=new Map(pages.map((p,i)=>[p.id,i+1]));
  const payload={
    format:"vanta.workspace",version:1,
    pages:pages.map(({id,url,pin,folder})=>({id:ids.get(id),url,pin:pin===true,folder:folder?.slice(0,32)||""})),
    panes:moment.panes.map(id=>ids.get(id)).filter(Boolean),x:moment.x,y:moment.y,wall:moment.wall
  };
  const data=JSON.stringify(payload,null,2);
  if(new TextEncoder().encode(data).length>524288)return null;
  return {data,pages:payload.pages,skipped:moment.pages.length-pages.length};
}
export function unpackProject(text:string,space:number,now=Date.now()):Moment|null{
  if(text.length>512*1024||new TextEncoder().encode(text).length>524288||![0,1,2].includes(space))return null;
  try{
    const p=JSON.parse(text);
    if(!Number.isFinite(p?.x)||!Number.isFinite(p?.y)||!Number.isSafeInteger(p?.wall))return null;
    if(p?.format!=="vanta.workspace"||p.version!==1||!Array.isArray(p.pages)||p.pages.length>MAX||
       !Array.isArray(p.panes)||p.panes.length>4||!p.pages.length)return null;
    const ids=new Set<number>();
    for(const row of p.pages){
      if(!Number.isSafeInteger(row?.id)||row.id<1||ids.has(row.id)||!sharedLink(row.url)||
        !validFolder(row.folder)||typeof row.pin!=="boolean")return null;
      ids.add(row.id);
    }
    if(new Set(p.panes).size!==p.panes.length||!p.panes.every((id:number)=>ids.has(id)))return null;
    return recordMoment(p.pages.map((v:{url:string,id:number,folder:string,pin:boolean})=>({
      space,id:v.id,title:new URL(v.url).hostname,url:v.url,folder:v.folder,pin:v.pin===true
    })),space,p.panes,p.x,p.y,p.wall,"VANTA",now);
  }catch{return null}
}
export function pushMoment(list:Moment[],next:Moment){
  const last=list.find(m=>m.space===next.space);
  const identity=(m:Moment)=>JSON.stringify([m.pages.map(p=>[p.id,p.url,p.folder,p.pin]),m.panes,m.x,m.y,m.wall]);
  return last&&identity(last)===identity(next)?list:[next,...list].slice(0,12);
}
export function clipboardText(text:string){
  const s=text.trim();
  if(!s||text.length>8192||s.includes("\0"))return "";
  if(/-----BEGIN [\w ]*PRIVATE KEY|(?:password|пароль|secret|access_token|authorization|apikey|api_key)\s*[:=]|(?:gh[pousr]_|github_pat_|sk-)[a-zA-Z0-9_-]{16,}/i.test(s))return "";
  if(/^https?:\/\//i.test(s))try{
    const u=new URL(s);
    if(u.username||u.password||[...u.searchParams.keys()].some(k=>/^(token|access_token|password|signature|secret|key)$/i.test(k)))return "";
  }catch{return ""}
  return text;
}
export type Footprint={at:number,mb:number};
export function recordPid(history:Map<number,Footprint[]>,pid:number,mb:number,at:number){
  if(!Number.isSafeInteger(pid)||pid<=0||!Number.isFinite(mb)||mb<0)return;
  const points=history.get(pid)??[];
  if(points.length&&at-points.at(-1)!.at>60000)points.length=0;
  if(points.length&&at-points.at(-1)!.at<1000)return;
  points.push({at,mb});
  while(points.length>360||points[0].at<at-1800000)points.shift();
  history.delete(pid);history.set(pid,points);
  if(history.size>96)history.delete(history.keys().next().value!);
}
export function report30(history:Point[],groups:{pid:number,ids:number[],mb?:number,cpu?:number}[],footprints:Map<number,Footprint[]>){
  const number=(x:unknown)=>typeof x==="number"&&Number.isFinite(x)&&x>=0?x:"";
  const card=(xs:unknown[])=>xs.map(number).join(",");
  const lines=["timestamp_ms,pc_cpu_percent,pc_ram_percent,pc_gpu_percent,vanta_mib,pid,renderer_mib,renderer_cpu_percent,tab_count"];
  for(const s of history)lines.push(card([s.at,s.cpu,s.ram,s.gpu,s.mb,null,null,null,null]));
  for(const p of groups){
    const points=footprints.get(p.pid)||[];
    for(const m of points)lines.push(card([m.at,null,null,null,null,p.pid,m.mb,null,null]));
    lines.push(card([history.at(-1)?.at,null,null,null,null,p.pid,p.mb,p.cpu,p.ids.length]));
  }
  return lines.join("\r\n")+"\r\n";
}
export function saveDownload(data:string,filename:string,type:string){
  const href=URL.createObjectURL(new Blob([data],{type}));
  const anchor=document.createElement("a");
  anchor.href=href;anchor.download=filename;
  try{anchor.click()}finally{setTimeout(()=>URL.revokeObjectURL(href),30000)}
}
export const projectHeader="VANTA:W1:";
export function linkProject(moment:Moment|null){
  if(!moment)return null;
  const pack=packProject(moment);
  if(!pack)return null;
  const text=projectHeader+JSON.stringify(JSON.parse(pack.data));
  return {...pack,text,canSend:new TextEncoder().encode(text).length<=262144};
}
export function readProject(text:string,space:number){
  const wire=text.startsWith(projectHeader);
  if(wire&&new TextEncoder().encode(text).length>262144)return null;
  return unpackProject(wire?text.slice(projectHeader.length):text,space);
}
// Reserve matches for the entire snapshot before applying the selection.
// This keeps a missing second copy distinct from the first, already open tab.
export function matchSnapshot(item:Moment,live:Page30[]){
  const pools=new Map<string,number[]>(),found=new Map<number,number>();
  for(const p of live){
    if(p.space!==item.space||p.detached||p.space===3)continue;
    let group=pools.get(p.url);
    if(!group)pools.set(p.url,group=[]);
    group.push(p.id);
  }
  for(const p of item.pages){
    const id=pools.get(p.url)?.shift();
    if(id!==undefined)found.set(p.id,id);
  }
  return found;
}
export function selectedProject(item:Moment,ids:Set<number>){
  const pages=item.pages.filter(p=>ids.has(p.id));
  if(!pages.length)return null;
  return {...item,pages,panes:item.panes.filter(n=>ids.has(n))};
}
