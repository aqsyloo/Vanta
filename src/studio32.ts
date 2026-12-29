export type Mode32="crop"|"arrow"|"box"|"hide"|"blur"|"label"|"number";
export type XY={x:number;y:number};
export type Mark={kind:Mode32;from:XY;to:XY;ink:string;label:string;weight:number};
export function region32(m:Mark){
  const x=Math.floor(Math.min(m.from.x,m.to.x)),y=Math.floor(Math.min(m.from.y,m.to.y));
  return {x,y,w:Math.ceil(Math.max(m.from.x,m.to.x))-x,h:Math.ceil(Math.max(m.from.y,m.to.y))-y};
}
export function accepts32(mark:Mark){
  const {w,h}=region32(mark);
  if(mark.kind==="number")return true;
  if(mark.kind==="label")return !!mark.label.trim();
  if(mark.kind==="arrow")return Math.hypot(w,h)>=5;
  return w>=3&&h>=3;
}
export function commit32(steps:Mark[],cursor:number,m:Mark){
  return cursor<64&&accepts32(m)?[...steps.slice(0,cursor),m]:steps;
}
// Keep compact annotations, never an entire PNG for each undo level.
export function paint32(c:HTMLCanvasElement,source:HTMLImageElement,steps:Mark[],cursor:number){
  c.width=source.naturalWidth;c.height=source.naturalHeight;
  const g=c.getContext("2d",{willReadFrequently:true})!;
  g.drawImage(source,0,0);
  let num=0;
  for(const m of steps.slice(0,cursor)){
    const {x,y,w,h}=region32(m);
    if(m.kind==="crop"){
      const region=g.getImageData(x,y,w,h);
      c.width=w;c.height=h;g.putImageData(region,0,0);continue;
    }
    const a=m.from,b=m.to,s=m.weight;
    g.save();
    g.fillStyle=g.strokeStyle=m.ink;g.lineWidth=s;g.lineCap="round";g.lineJoin="round";
    switch(m.kind){
      case "hide": g.fillStyle="#101322";g.fillRect(x,y,w,h);break;
      case "box": g.strokeRect(x,y,w,h);break;
      case "blur":
        g.beginPath();g.rect(x,y,w,h);g.clip();g.filter="blur("+Math.max(7,s*3)+"px)";g.drawImage(c,0,0);break;
      case "label":
        g.font="600 "+Math.round(s*6)+"px Segoe UI, sans-serif";g.textBaseline="top";
        g.shadowColor="#0009";g.shadowBlur=s;g.fillText(m.label,a.x,a.y);break;
      case "number":{
        const radius=Math.max(12,s*4.5);
        g.beginPath();g.arc(a.x,a.y,radius,0,Math.PI*2);g.fill();
        g.fillStyle="#101322";g.font="bold "+Math.round(radius*1.14)+"px Segoe UI, sans-serif";
        g.textAlign="center";g.textBaseline="middle";g.fillText(String(++num),a.x,a.y);break;
      }
      case "arrow":{
        const angle=Math.atan2(b.y-a.y,b.x-a.x),len=Math.min(s*6,Math.hypot(b.x-a.x,b.y-a.y)*.45);
        g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);
        for(const d of [-.47,.47]){
          g.moveTo(b.x,b.y);g.lineTo(b.x-len*Math.cos(angle+d),b.y-len*Math.sin(angle+d));
        }
        g.stroke();break;
      }
    }
    g.restore();
  }
}
