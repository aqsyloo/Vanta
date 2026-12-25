const targets = {
  youtube: ["YouTube", "https://www.youtube.com/results?search_query="],
  github: ["GitHub","https://github.com/search?q="],
  steam: ["Steam","https://store.steampowered.com/search/?term="],
};
export function shortcut24(raw:string) {
  const match=raw.trim().match(/^@(youtube|steam|github)\s+(.+)$/i);
  if(!match)return null;
  const [name,prefix]=targets[match[1].toLowerCase() as keyof typeof targets];
  return {name,url:prefix+encodeURIComponent(match[2]),text:match[2]};
}

// A trail is scoped to one space. Never infer a parent from an unrelated tab
// just because the two tabs were opened close together.
type Node24={id:number;space:number;parent24?:number;url:string;title:string};
export function branch24<T extends Node24>(items:T[],pick:number){
  const byId=new Map(items.map(row=>[row.id,row]));
  const start=byId.get(pick);
  if(!start)return [];
  const kids=new Map<number,T[]>();
  for(const item of items)if(item.parent24 && item.space===start.space){
    const group=kids.get(item.parent24)||[];
    group.push(item);kids.set(item.parent24,group);
  }
  const seen=new Set<number>(),out:{item:T;depth:number}[]=[];
  const stack=[{item:start,depth:0}];
  while(stack.length){
    const node=stack.pop()!;
    if(seen.has(node.item.id))continue;
    seen.add(node.item.id);out.push(node);
    const children=kids.get(node.item.id)||[];
    for(let i=children.length-1;i>=0;i--)stack.push({item:children[i],depth:node.depth+1});
  }
  return out;
}
export function roots24<T extends Node24>(items:T[]){
  const ids=new Map(items.map(t=>[t.id,t.space]));
  return items.filter(t=>!t.parent24||ids.get(t.parent24)!==t.space);
}
export function copyTrail24<T extends Node24>(items:T[],next:()=>number){
  const ids=new Map(items.map(t=>[t.id,next()]));
  return items.map(t=>({...t,id:ids.get(t.id)!,parent24:t.parent24?ids.get(t.parent24):undefined,pending:true}));
}
export function pack24(items:Node24[]){
  const ids=new Set(items.map(t=>t.id));
  return items.map(({id,url,title,parent24,space})=>({id,space,url,title,parent24:parent24&&ids.has(parent24)?parent24:undefined}));
}
