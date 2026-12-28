export type Ratio36={x:number,y:number};
export function percent36(n:unknown){
  return typeof n==="number"&&Number.isFinite(n)?Math.min(72,Math.max(28,Math.round(n))):50;
}
export function read36(raw:unknown):Ratio36{
  const v=raw as Partial<Ratio36>|null;
  return {x:percent36(v?.x),y:percent36(v?.y)};
}
export type Page36={id:number,url:string,title:string,pending?:boolean,detached?:boolean};
export function select36(ids:number[],rows:Page36[],count:number){
  const valid=rows.filter(t=>t.url&&!t.detached).map(t=>t.id);
  return [...new Set([...ids.filter(id=>valid.includes(id)),...valid])].slice(0,Math.max(2,Math.min(4,count)));
}
export function swap36(ids:number[],index:number){
  const copy=ids.slice();
  if(index>0&&index<ids.length)[copy[0],copy[index]]=[copy[index],copy[0]];
  return copy;
}
export function back36(before:number[],floating:number,current:number[],rows:Page36[]){
  if(before.length<2||!before.includes(floating))return [];
  const rest=before.filter(id=>id!==floating);
  if(current.length!==rest.length||current.some((id,i)=>rest[i]!==id))return [];
  return before.every(id=>rows.some(t=>t.id===id&&t.url&&(id===floating||!t.detached)))?before:[];
}
