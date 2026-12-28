export const catalog35 = ["clean", "citation", "inspect"] as const;
export type Tool35 = typeof catalog35[number];
export type Grants35 = Partial<Record<Tool35, number>>;
// Bump the grant version when a capability changes. A negative version is paused.
export const api35 = 1;
export function grants35(value:unknown):Grants35 {
  const valid:Grants35={};
  if(value && typeof value==="object") for(const key of catalog35){
    const v=(value as Grants35)[key];
    if(v===api35||v===-api35)valid[key]=v;
  }
  return valid;
}
export function web35(raw:string){
  if(typeof raw!=="string"||raw.length>8192||!/^(https?):\/\/[^/?#@\\\s]+(?:[/?#]|$)/i.test(raw)||/[\s\\\u0000-\u001f]/.test(raw))return;
  try {
    const u=new URL(raw);
    if(u.hostname&&!u.username&&!u.password)return u;
  }catch{}
}
export function origin35(url:string) {
  const u=web35(url);
  return u?.protocol==="https:"&&u.hostname.includes(".")&&!u.port?u.origin+"/":"";
}
export function apps35(list:unknown):string[] {
  return Array.isArray(list)?Array.from(new Set(list.map(origin35).filter(Boolean))).slice(0,8):[];
}
const tracking=/^(?:utm_[a-z0-9_]+|gclid|dclid|fbclid|msclkid|yclid|mc_cid|mc_eid)$/i;
function tracking35(part:string) {
  try{return tracking.test(decodeURIComponent(part.split("=",1)[0]))}catch{return false}
}
export function clean35(raw:string) {
  const hash=raw.indexOf("#"), body=hash<0?raw:raw.slice(0,hash), q=body.indexOf("?");
  if(q<0)return raw;
  const fields=body.slice(q+1).split("&"), rest=fields.filter(p=>!tracking35(p));
  if(fields.length===rest.length)return raw;
  return body.slice(0,q)+(rest.length?"?"+rest.join("&"):"")+(hash<0?"":raw.slice(hash));
}
export function run35(tool:Tool35,grants:Grants35,raw:string,title:string){
  if(grants[tool]!==api35)return "";
  const u=web35(raw);
  if(!u)return "";
  if(tool==="clean")return clean35(raw);
  if(tool==="citation"){
    const label=(title.trim()||u.host).slice(0,200).replace(/\s+/g," ").replace(/[\\[\]<>`*_]/g,"\\$&");
    return "["+label+"](<"+raw.replaceAll(">","%3E").replaceAll("<","%3C")+">)";
  }
  if(tool==="inspect")return [u.protocol.slice(0,-1).toUpperCase()+"  ·  "+u.host,u.pathname,
    [...new Set(u.searchParams.keys())].slice(0,20).join("  ·  ")].filter(Boolean).join("\n");
  return "";
}
