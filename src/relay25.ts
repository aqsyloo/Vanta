import { branch24 } from "./mirage24";
export type WireNode = { url: string; parent: number };
type Tab = {id:number; title:string; url:string; space:number; parent24?:number};
const bytes = new TextEncoder();
export function allowed25(raw:unknown):raw is string {
  if(typeof raw!=="string"||bytes.encode(raw).length>8192)return false;
  try {
    const u=new URL(raw);
    return u.protocol==="https:"&&!!u.hostname&&!u.username&&!u.password;
  } catch {return false;}
}
export function decode25(data:string):WireNode[] {
  if(bytes.encode(data).length>524288)return [];
  try {
    const list=JSON.parse(data);
    return Array.isArray(list)&&list.length>0&&list.length<=50&&
      list.every((r,i)=>allowed25(r?.url)&&Object.keys(r).length===2&&Number.isInteger(r.parent)&&r.parent>=-1&&r.parent<i) ? list : [];
  } catch {return []}
}
export function trail25(rows:Tab[], pick:number) {
  const branch=branch24(rows.filter(t=>t.space!==3),pick);
  if(!branch.length||branch.length>50||branch.some(t=>!allowed25(t.item.url)))return [];
  const indices=new Map<number,number>();
  return branch.map(({item},i)=>{
    const parent=indices.get(item.parent24??-1)??-1;
    indices.set(item.id,i);
    return {url:item.url,parent};
  });
}
