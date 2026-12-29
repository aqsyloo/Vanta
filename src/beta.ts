export const profiles = ["Ultra","Balanced","Gaming","Eco"] as const;
export type Profile = typeof profiles[number];
export const materials = ["Crystal","Frost","Obsidian","Diamond"] as const;
export const defaults28 = {profile28:"Balanced" as Profile,clock28:0,zen29:false,guard28:0};
export function clean28(raw:Partial<typeof defaults28>|null) {
  const guard=raw?.guard28??0, clock=raw?.clock28??0;
  return {
    profile28:profiles.find(x=>x===raw?.profile28)??"Balanced" as Profile,
    guard28:Number.isInteger(guard) && guard>=0 && guard<=15 ? guard : 0,
    zen29:raw?.zen29===true,
    clock28:[0,1,2,3].includes(clock)?clock:0,
  }
}
export function parseLook(raw:string){
  const found=/^VANTA:L4:([1-9]|[1-9][0-9]|10[0-4]):([0-3])$/.exec(raw)
  if(!found || found[0]!==raw)return null
  return {scene:Number(found[1]),material26:materials[Number(found[2])]}
}
export function encodeLook(scene:number,finish:string){
  const raw="VANTA:L4:"+scene+":"+materials.findIndex(x=>x===finish);
  return parseLook(raw)?raw:"";
}
export function effectiveCap(profile:Profile,requested:number,pressure:boolean){
  if(profile==="Gaming"||profile==="Eco")return Math.min(requested,24)
  if(pressure)return Math.min(requested,30)
  return profile==="Ultra"?60:requested
}
export function displayTime(time:Date,style:number,locale:string) {
  return time.toLocaleTimeString(locale,{hour:"2-digit",minute:"2-digit",hour12:style===2})
}
export function percent(done:number,total:number){
  return Number.isFinite(done)&&Number.isFinite(total)&&total>0?Math.max(0,Math.min(100,Math.floor(done/total*100))):null
}
