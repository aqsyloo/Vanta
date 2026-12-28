import {spring} from "./hyperGlass.ts";
export const motionDefaults37={ms:220,slot:1,size:1,elastic:true,dissolve:true};
export type MotionSettings37=typeof motionDefaults37;
export function motion37(raw?:Partial<MotionSettings37>|null){
  const cfg={...motionDefaults37};
  if(raw){
    for(const key of ["ms","slot","size"] as const){
      const value=raw[key];
      if(typeof value==="number"&&Number.isFinite(value))
        cfg[key]=Math.max(key==="ms"?110:0,Math.min(key==="ms"?560:2,Math.round(value)));
    }
    for(const key of ["elastic","dissolve"] as const)if(typeof raw[key]==="boolean")cfg[key]=raw[key]!;
  }
  return cfg;
}
export function frames37(bounce:number,closing=false){
  return Array.from({length:25},(_,i)=>{
    const t=i/24,p=closing?1-t*t:spring({x:0,v:0},1,t,1,bounce).x;
    const opacity=closing?Math.min(1,p*1.35):Math.min(1,t*3.5);
    return {opacity,transform:"translateY("+(1-p)*9+"px) scale("+(.73+.27*p)+","+(.9+.1*p)+")"};
  });
}
