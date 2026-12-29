export function directURL(raw:string){
  try{
    if(raw.length>4096||/[\s\\?#]/.test(raw))return "";
    const u=new URL(raw);
    if(u.protocol!=="https:"||u.port||u.username||u.password||u.pathname==="/"||
       !u.hostname.includes(".")||/(?:^|\.)(?:\d+|local|lan|localhost|home|internal)\.?$/.test(u.hostname)) return "";
    return u.href;
  }catch{return ""}
}
export function category(name:string) {
  const ext=name.split(".").at(-1)?.toLowerCase()||"";
  if(/^(png|jpg|jpeg|webp|gif|bmp)$/.test(ext))return "image";
  if(/^(zip|zip64|jar|epub)$/.test(ext))return "zip";
  if(/^(txt|md|js|rs|ts|tsx|css|html|json|xml|csv|log|ini|yml)$/.test(ext))return "text";
  if(/^(exe|msi|msix|msixbundle)$/.test(ext))return "setup";
  if(media32(name))return "media";
  return "other";
}
const formats32=new Map(Object.entries({
  mp3:"audio/mpeg",wav:"audio/wav",m4a:"audio/mp4",ogg:"audio/ogg",flac:"audio/flac",opus:"audio/ogg",
  mp4:"video/mp4",webm:"video/webm",mov:"video/quicktime",ogv:"video/ogg"
}));
export function media32(name:string){
  return formats32.get(name.split(".").at(-1)?.toLowerCase()||"");
}
export type Sort32="path"|"size"|"date"|"kind";
export const pathOf=(f:File)=>f.webkitRelativePath||f.name;
const collator32=new Intl.Collator(undefined,{numeric:true,sensitivity:"base"});
export function browse32(input:File[],query:string,kind:string,sort:Sort32){
  const q=query.trim().toLowerCase();
  return input.filter(f=>(!kind||category(f.name)===kind)&&pathOf(f).toLowerCase().includes(q))
    .sort((a,b)=>(sort==="size"?b.size-a.size:sort==="date"?b.lastModified-a.lastModified:
      sort==="kind"?collator32.compare(category(a.name),category(b.name)):0)||collator32.compare(pathOf(a),pathOf(b)));
}
export function stash32(items:File[],file:File){
  return [file,...items.filter(f=>f!==file)].slice(0,12);
}
export async function saveCopy32(file:File,target:FileSystemFileHandle){
  const output=await target.createWritable();
  try{await output.write(file);await output.close()}
  catch(error){try{await output.abort()}catch{}throw error}
}
export function size(bytes:number) {
  if(!Number.isFinite(bytes)||bytes<0)return "—";
  const i=Math.min(4,Math.floor(Math.log(Math.max(1,bytes))/Math.log(1024)));
  return (bytes/1024**i).toFixed(i===0?0:1)+" "+["B","KiB","MiB","GiB","TiB"][i];
}
export {central39 as zipList} from "./archive39.ts";
export type Job30={pid?:number,mb?:number,cpu?:number,limit41?:number};
export function grouped(rows:{id:number}[],jobs:Record<number,Job30>){
  const groups=new Map<number,{pid:number,mb?:number,cpu?:number,ids:number[]}>();
  for(const row of rows){
    const j=jobs[row.id];
    if(!j?.pid)continue;
    const g=groups.get(j.pid)||{pid:j.pid,mb:j.mb,cpu:j.cpu,ids:[] as number[]};
    g.ids.push(row.id);groups.set(g.pid,g);
  }
  return [...groups.values()].sort((a,b)=>(b.mb??-1)-(a.mb??-1));
}
export type Point={at:number,mb?:number,ram:number,cpu:number,gpu?:number|null};
export function metrics(history:Point[],key:"cpu"|"mb"|"gpu"|"ram"){
  const valid=history.filter(p=>Number.isFinite(p[key])&&p[key]!>=0);
  const values=valid.map(p=>p[key]!);
  const max=Math.max(1,...values),floor=key==="mb"?Math.min(...values,max):0;
  const span=key==="mb"?Math.max(1,max-floor):100;
  const first=valid[0]?.at||0, time=Math.max(1,(valid.at(-1)?.at??0)-first);
  return {last:values.at(-1),delta:values.length>1?values.at(-1)!-values[0]:undefined,
    average:values.length?Math.round(values.reduce((a,b)=>a+b)/values.length):undefined,
    path:valid.map((p,i)=>(i?"L":"M")+((p.at-first)*200/time).toFixed(2)+" "+(42-(p[key]!-floor)*39/span).toFixed(2)).join(" ")};
}
