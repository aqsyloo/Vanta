import React,{useEffect,useLayoutEffect,useRef,useState} from "react";
import {ArrowUpRight,Square,Crop,EyeOff,Droplet,Type,Hash,Undo2,Redo2,Copy,Download,ScanText,X} from "lucide-react";
import {type Mark,type Mode32,type XY,region32,commit32,paint32} from "./studio32.ts";
import type {Tr} from "./eclipse";
export function Studio32({image,tr,send,message,close}:{
  image:string;tr:Tr;send:(op:string,data?:any)=>void;message:(s:string)=>void;close:()=>void
}){
  const canvas=useRef<HTMLCanvasElement>(null),request=useRef(""),pointer=useRef<number|undefined>(undefined);
  const [base,setBase]=useState<HTMLImageElement>(),[error,fail]=useState(false);
  const [steps,update]=useState<Mark[]>([]),[cursor,seek]=useState(0),[temp,ghost]=useState<Mark>();
  const [ink,color]=useState("#9ee5ff"),[mode,tool]=useState<Mode32>("arrow"),[label,text]=useState("VANTA");
  const [ocr,result]=useState(""),[busy,wait]=useState(false),[size,setSize]=useState("");
  const [thick,weight]=useState(1);
  function invalidate(){request.current="";wait(false);result("")}
  useEffect(()=>{
    let live=true;
    const source=new Image();
    source.onload=()=>{
      if(!live)return;
      if(source.naturalWidth*source.naturalHeight>32000000||Math.max(source.naturalWidth,source.naturalHeight)>32767)fail(true);
      else setBase(source);
    };
    source.onerror=()=>{if(live)fail(true)};
    source.src=image;
    const receive=(e:Event)=>{
      const m=(e as CustomEvent).detail;
      if(!request.current||m.request!==request.current)return;
      invalidate();result(m.text||"");
      if(!m.text)message(m.text==null?tr("Проверьте языки распознавания Windows","Check Windows OCR packs"):tr("Текст не найден","No text detected"));
    };
    window.addEventListener("lens18",receive);
    return ()=>{live=false;request.current="";window.removeEventListener("lens18",receive)};
  },[image]);
  useLayoutEffect(()=>{
    if(!base||!canvas.current)return;
    const c=canvas.current;
    try{paint32(c,base,steps,cursor);setSize(c.width+" × "+c.height)}
    catch{fail(true)}
  },[base,cursor,steps]);
  function scan(){
    const c=canvas.current;if(!base||!c||busy)return;
    if(Math.max(c.width,c.height)>4096){message(tr("Сначала обрежьте область","Crop a smaller area first"));return}
    const data=c.toDataURL("image/png").split(",")[1];
    if(!data||data.length>16000000){message(tr("Уменьшите область","Crop a smaller area"));return}
    request.current=crypto.randomUUID();wait(true);send("lens18",{request:request.current,image:data});
  }
  function point(e:React.PointerEvent<HTMLCanvasElement>):XY{
    const c=e.currentTarget,r=c.getBoundingClientRect();
    return {x:Math.min(c.width,Math.max(0,(e.clientX-r.left)*c.width/r.width)),
            y:Math.min(c.height,Math.max(0,(e.clientY-r.top)*c.height/r.height))};
  }
  function cancel(){pointer.current=undefined;ghost(undefined)}
  function move(delta:number){cancel();invalidate();seek(i=>Math.max(0,Math.min(steps.length,i+delta)))}
  function exportPNG(copy:boolean){
    canvas.current?.toBlob(async blob=>{
      if(!blob){message(tr("Не удалось создать PNG","PNG creation failed"));return}
      if(copy){
        try{await navigator.clipboard.write([new ClipboardItem({"image/png":blob})]);message(tr("Скопировано","Copied"))}
        catch{message(tr("Нет доступа к буферу","Clipboard unavailable"))}
      }else{
        const link=document.createElement("a");link.href=URL.createObjectURL(blob);link.download="VANTA-snapshot.png";link.click();
        setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      }
    },"image/png");
  }
  const tools:[Mode32,React.ReactNode,string][]=[
    ["crop",<Crop/>,tr("Обрезать","Crop")],["arrow",<ArrowUpRight/>,tr("Стрелка","Arrow")],
    ["box",<Square/>,tr("Рамка","Frame")],["hide",<EyeOff/>,tr("Скрыть","Redact")],
    ["blur",<Droplet/>,tr("Размыть","Blur")],["label",<Type/>,tr("Текст","Text")],["number",<Hash/>,tr("Номер","Number")]
  ];
  const box=temp&&region32(temp);
  return <div className="studio32 bench30" onKeyDown={e=>{
    if(e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement)return;
    if(e.ctrlKey&&["KeyZ","KeyY"].includes(e.code)){e.preventDefault();e.stopPropagation();move(e.code==="KeyY"||e.shiftKey?1:-1)}
  }}>
    <div className="bar30"><strong>Screenshot Studio</strong><small>{size}</small>
      <button disabled={!cursor} aria-label={tr("Отменить","Undo")} onClick={()=>move(-1)}><Undo2/></button>
      <button disabled={cursor===steps.length} aria-label={tr("Повторить","Redo")} onClick={()=>move(1)}><Redo2/></button>
      <button disabled={!base||error} onClick={()=>exportPNG(true)}><Copy/>{tr("Копировать","Copy")}</button>
      <button disabled={!base||error} onClick={()=>exportPNG(false)}><Download/>PNG</button>
      <button aria-label={tr("Закрыть снимок","Close snapshot")} onClick={close}><X/></button>
    </div>
    {error?<p role="alert">{tr("Изображение недоступно или больше 32 мегапикселей","Image unavailable or exceeds 32 megapixels")}</p>:<>
      <div className="bar30">{tools.map(([key,icon,name])=><button key={key} aria-pressed={key===mode} onClick={()=>tool(key)}>{icon}{name}</button>)}</div>
      <div className="bar30">
        {["#9ee5ff","#c4adff","#86eed2","#ff897e","#ffda81","#ffffff"].map(s=>
          <button key={s} className="color32" style={{background:s}} aria-label={s} aria-pressed={s===ink} onClick={()=>color(s)}/>)}
        <input aria-label={tr("Выбрать цвет","Pick color")} type="color" value={ink} onChange={e=>color(e.target.value)}/>
        {mode==="label"&&<input aria-label={tr("Подпись","Label")} maxLength={100} value={label} onChange={e=>text(e.target.value)}/>}
        <select aria-label={tr("Толщина","Weight")} value={thick} onChange={e=>weight(+e.target.value)}>
          {[.65,1,1.5,2].map(n=><option key={n} value={n}>{Math.round(n*100)}%</option>)}
        </select>
        <small>{cursor} / 64</small>
        <button disabled={!base||busy} onClick={scan}><ScanText/>{busy?"…":"VANTA Lens"}</button>
      </div>
      <p>{cursor===64?tr("Лимит правок. Отмените шаг или сохраните PNG.","Edit limit reached. Undo a step or save the PNG."):
        mode==="hide"||mode==="blur"?tr("Для личных данных используйте «Скрыть». Маска закроет пиксели в сохранённом PNG.","For private data choose Redact to cover the pixels in the saved PNG."):
        mode==="label"||mode==="number"?tr("Нажмите на снимок, чтобы поставить метку.","Click the image to place your label."):
        tr("Проведите по снимку. Ctrl+Z отменяет действие, Ctrl+Y повторяет.","Drag on the image. Ctrl+Z undoes and Ctrl+Y redoes.")}</p>
      {ocr&&<><textarea value={ocr} onChange={e=>result(e.target.value)}/><div className="bar30">
        <button onClick={()=>navigator.clipboard.writeText(ocr).catch(()=>message(tr("Нет доступа","Clipboard unavailable")))}>{tr("Копировать текст","Copy text")}</button>
        <button onClick={()=>window.dispatchEvent(new CustomEvent("translate18",{detail:ocr}))}>{tr("Перевести","Translate")}</button>
      </div></>}
      <div className="art32">
        <canvas ref={canvas} tabIndex={0} aria-label={tr("Редактор снимка","Screenshot canvas")}
          onPointerDown={e=>{
            if(!base||e.button!==0||pointer.current!=null||cursor>=64)return;
            pointer.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);
            const p=point(e);ghost({kind:mode,from:p,to:p,ink,label,weight:Math.max(2,e.currentTarget.width/270)*thick});
          }}
          onPointerMove={e=>{if(pointer.current===e.pointerId&&temp)ghost({...temp,to:point(e)})}}
          onPointerCancel={cancel} onLostPointerCapture={cancel}
          onPointerUp={e=>{
            if(e.pointerId!==pointer.current||!temp)return;
            const next=commit32(steps,cursor,{...temp,to:point(e)});
            if(next!==steps){invalidate();update(next);seek(next.length)}
            cancel();
          }}/>
        {temp&&box&&canvas.current&&<svg viewBox={"0 0 "+canvas.current.width+" "+canvas.current.height} preserveAspectRatio="none">
          {temp.kind==="arrow"?<line x1={temp.from.x} y1={temp.from.y} x2={temp.to.x} y2={temp.to.y} stroke={ink} strokeWidth={temp.weight}/>:
          <rect x={box.x} y={box.y} width={box.w} height={box.h} stroke={ink} fill={temp.kind==="hide"?"#101322":"#bddcff20"} strokeWidth={temp.weight}/>}
        </svg>}
      </div>
    </>}
  </div>
}
