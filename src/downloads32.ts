import folders from "./folders32.json" with {type:"json"};
const suffixes=new Map(folders.flatMap((list,index)=>list.map(ext=>[ext,index] as const)));
export function group32(filename:string){
  const name=filename.split(/[\\/]/).at(-1)||"";
  const dot=name.lastIndexOf(".");
  return dot>0?suffixes.get(name.slice(dot+1).toLowerCase())??5:5;
}
export function label32(group:number,tr:(ru:string,en:string)=>string){
  return [tr("Изображения","Images"),tr("Медиа","Media"),tr("Архивы","Archives"),
    tr("Документы","Documents"),tr("Приложения","Apps"),tr("Прочее","Other")][group];
}
export function traffic32(items:{total:number;done:number;speed:number;paused:boolean}[]){
  let active=0,rate=0,total=0,done=0,unknown=0;
  for(const file of items){
    if(!file.paused){active++;rate+=Math.max(0,file.speed||0)}
    if(file.total>0)total+=file.total;else unknown++;
    done+=Math.max(0,file.done||0);
  }
  return {active,paused:items.length-active,rate,done,total:unknown?null:total,unknown};
}
