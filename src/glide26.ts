export const finishes26 = ["Crystal","Frost","Obsidian","Diamond"] as const;
export const dockTools = ["stars","downloads","media","translate","spaces","gaming","connect"] as const;
export const glide26 = {
  material26: "Crystal", lite26: false, dock26: false,
  pins26: ["https://www.youtube.com/","https://discord.com/app","https://web.telegram.org/"] as string[],
  tools26: ["stars","downloads","media","translate","spaces"] as string[],
  schedule26: false, dim26:true, mru26:true,
  game26:"auto",
};
export function pinURL(raw:unknown) {
  if(typeof raw!=="string"||!raw.trim()||raw.length>2048)return "";
  try{
    const url=new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw.trim())?raw:"https://"+raw.trim());
    return url.protocol==="https:"&&url.hostname&&!url.username&&!url.password?url.href:"";
  }catch{return ""}
}
export function normalize26(db:Partial<typeof glide26>) {
  const arr=(x:unknown,y:string[])=>Array.isArray(x)?x:y;
  return {
    material26:finishes26.find(f=>f===db.material26)||"Crystal",
    pins26:[...new Set(arr(db.pins26,glide26.pins26).map(pinURL).filter(Boolean))].slice(0,6),
    tools26:[...new Set<string>(arr(db.tools26,glide26.tools26).filter(x=>dockTools.some(t=>t===x)))],
    dock26:db.dock26===true, lite26:db.lite26===true, dim26:db.dim26!==false,
    mru26:db.mru26!==false,schedule26:db.schedule26===true,
    game26:["auto","balanced","competitive","stream"].includes(db.game26||"")?db.game26!:"auto"
  };
}
export function dailyGlide(hour:number, day:number) {
  const group=hour<6||hour>=22?1:hour<11?3:hour<17?0:2;
  return 51+group*3+day%3;
}
export function switchOrder(rows:{id:number;space:number;detached?:boolean}[],recent:number[],active:number,space:number) {
  const live=new Set(rows.filter(t=>t.space===space&&!t.detached).map(t=>t.id));
  return [...new Set([active,...recent,...live])].filter(id=>live.has(id));
}
export type InboxItem={url:string;at:number};
export function validInbox(items:InboxItem[],now:number) {
  return items.filter(x=>x.at<=now&&now-x.at<7*86400000&&!!pinURL(x.url)).slice(0,30);
}
export function restMinutes(fast:boolean,background:boolean,hot:boolean,age:number,automatic:boolean) {
  if(age)return hot?age*1.5:age;
  if(!automatic)return 0;
  return fast ? 0.25 : background ? 1 : hot ? 3 : 1.5;
}
export function gameOptions(mode:string) {
  switch(mode){
    case "competitive":return {limit:2,cap:96,quiet:true,pause:true,silent:true,hud:true,resume24:true};
    case "balanced":return {limit:5,cap:512,quiet:false,pause:false,silent:false,hud:true,resume24:true};
    case "stream":return {limit:6,cap:768,quiet:true,pause:false,silent:true,hud:false,resume24:true};
    default:return undefined;
  }
}
