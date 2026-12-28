import {clipboardText} from "./workspace30.ts";
export const clipHeader40="VANTA:C1:";
export function allowed40(value:string){
  return !!clipboardText(value) && value.length<=4096 &&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]|\p{Cs}|(?:pass(?:word)?|пароль|secret|access_token|authorization|apikey|api_key|token|key|signature)\s*[:=]|bearer\s+\S+|https?:\/\/[^\s/]*@|vanta:\/\/pair|^\s*(?:\d[ -]?){4,8}\s*$/iu.test(value);
}
export function encode40(value:string){return allowed40(value)?clipHeader40+value:""}
export function decode40(payload:string){
  if(!payload.startsWith(clipHeader40))return "";
  const value=payload.slice(clipHeader40.length);
  return allowed40(value)?value:"";
}
export function merge40<T extends {text:string}>(items:T[],value:string){
  if(!allowed40(value))return items;
  return [{text:value},...items.filter(x=>x.text!==value)].slice(0,20);
}
