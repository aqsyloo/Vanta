// HyperGlass 3.0. All units in CSS pixels and milliseconds.
// Smooth's interruptible spring model inspired this closed-form oscillator.
// WebView2 can play the sampled transforms without a JS animation loop.
import {damp, rest, type Travel, type Lens} from "./lumenMotion.ts";

export const hyperDefaults = {
  hyperGlass: true, hgBend: 58, hgEdge: 50, hgLight: 62, hgSpring: 46,
  hgWave: true, hgBorderless: false, hgReflection: true, hgDepth: 54,
  hgMotion: true, hgBloom: true,
};
export type Hyper = typeof hyperDefaults;
const clamp = (x:number,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x));

export function readHyper(raw?: Partial<Hyper>|null): Hyper {
  const values = {...hyperDefaults};
  for (const k of ["hgBend","hgEdge","hgLight","hgSpring","hgDepth"] as const) {
    const n=raw?.[k];
    if(typeof n==="number"&&Number.isFinite(n)) values[k]=Math.round(clamp(n,0,100));
  }
  for(const k of ["hyperGlass","hgWave","hgBorderless","hgReflection","hgMotion","hgBloom"] as const)
    if(typeof raw?.[k]==="boolean") values[k]=raw[k]!;
  return values;
}

// The share code contains only display options, never URLs, filenames or a profile.
export function encodeGlass(input:Hyper) {
  return "VANTA:HG1:"+JSON.stringify(readHyper(input));
}
export function decodeGlass(text:string):Hyper|null{
  if(!text.startsWith("VANTA:HG1:")||text.length>768)return null;
  try{
    const raw=JSON.parse(text.slice(10));
    if(!raw||Array.isArray(raw)||typeof raw!=="object")return null;
    const clean=readHyper(raw);
    if(Object.keys(raw).length!==Object.keys(clean).length||
      !Object.entries(clean).every(([k,v])=>Object.hasOwn(raw,k)&&raw[k]===v))return null;
    return clean;
  }catch{return null}
}

export function optics(db:Hyper, enabled:boolean, quiet:boolean, tempo:number) {
  const active = db.hyperGlass && enabled && !quiet;
  return {active, motion:active && db.hgMotion && tempo>0,
    bend:active ? db.hgBend*.38 : 0, glow:active ? db.hgLight/100 : 0};
}

// Signed distance to a rounded capsule. A transparent, flat core keeps text
// legible. The edge normal bends the backdrop inwards, strongest at the rim.
export function makeBevel(width:number,height:number,edge:number) {
  const data = new Uint8ClampedArray(width*height*4);
  const r=height*.5, bevel=r*(.16+.63*clamp(edge/100));
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const dx=clamp(x+.5,r,width-r)-x-.5, dy=r-y-.5, l=Math.hypot(dx,dy);
    const t=clamp((l-r+bevel)/bevel);
    const k=122*t*t*(3-2*t)/Math.max(l,.001), i=(y*width+x)*4;
    data[i]=128+dx*k; data[i+1]=128+dy*k; data[i+2]=128; data[i+3]=255;
  }
  return data;
}

export function spring(from:Travel, target:number, elapsed:number, duration:number, bounce:number):Travel {
  if(duration<=0||elapsed>=duration) return rest(target);
  if(elapsed<=0) return from;
  if(bounce<=0) return damp(from,target,elapsed,duration);
  const z=1-.46*clamp(bounce/100), decay=7.6/duration, w=decay*Math.sqrt(1-z*z)/z;
  const a=from.x-target, b=(from.v+decay*a)/w;
  const c=Math.cos(elapsed*w), s=Math.sin(elapsed*w), e=Math.exp(-decay*elapsed);
  const offset=e*(a*c+b*s);
  return {x:target+offset,v:e*w*(b*c-a*s)-decay*offset};
}

// The leading and trailing edges settle at different times. Their derivatives
// become the exact initial velocity of the next interrupted transition.
export function flowLens(from:Lens,x:number,width:number,elapsed:number,ms:number,bounce:number):Lens {
  const right={x:from.left.x+from.width.x,v:from.left.v+from.width.v};
  const forward=x>from.left.x;
  const left=spring(from.left,x,elapsed,ms*(forward?1:.89),bounce*.72);
  const far=spring(right,x+width,elapsed,ms*(forward?.89:1),bounce*.72);
  return {left,width:{x:Math.max(1,far.x-left.x),v:far.v-left.v}};
}

export function revealFrames(x:number,y:number,width:number,height:number,bounce:number,fromButton:boolean) {
  const reach=Math.min(1,400/Math.max(1,width,height));
  return Array.from({length:31},(_,i)=>{
    const t=i/30, f=spring(rest(0),1,t,1,bounce).x, q=1-f;
    const inset=fromButton?Math.max(0,q):0;
    const clip=[y,x<width?width-x:0,height-y,x].map(v=>Math.max(0,v-18)*inset+"px").join(" ");
    return {opacity:clamp(.15+t*3),scale:String(1-.12*q*reach),
      transformOrigin:x+"px "+y+"px",clipPath:i===30?"none":"inset("+clip+" round "+18*inset+"px)"};
  });
}
