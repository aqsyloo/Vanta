// Read only the single-volume central directory. Never decompress archive members.
export async function central39(file:Blob):Promise<string[]> {
  const block=async(offset:number,n:number)=>{
    if(!Number.isSafeInteger(offset)||offset<0||offset>file.size-n)throw Error("ZIP");
    const buffer=await file.slice(offset,offset+n).arrayBuffer();
    if(buffer.byteLength!==n)throw Error("ZIP");
    return new DataView(buffer);
  };
  const max=Math.min(file.size,65557), end=await block(file.size-max,max);
  let p=end.byteLength-22;
  for(;p>=0;p--)if(end.getUint32(p,true)===0x06054b50 && p+22+end.getUint16(p+20,true)===end.byteLength)break;
  if(p<0||end.getUint32(p+4,true)!==0)throw Error("ZIP");
  let limit=file.size-max+p,count=end.getUint16(p+10,true),length=end.getUint32(p+12,true),offset=end.getUint32(p+16,true);
  if(count===65535||length===0xffffffff||offset===0xffffffff){
    const loc=await block(limit-20,20);
    if(loc.getUint32(0,true)!==0x07064b50||loc.getUint32(4,true)!==0||loc.getUint32(16,true)!==1)throw Error("ZIP64");
    const pos=Number(loc.getBigUint64(8,true)),z=await block(pos,56);
    if(z.getUint32(0,true)!==0x06064b50||z.getBigUint64(4,true)<44n||pos+12+Number(z.getBigUint64(4,true))!==limit-20||
      z.getBigUint64(16,true)!==0n||z.getBigUint64(24,true)!==z.getBigUint64(32,true))throw Error("ZIP64");
    count=Number(z.getBigUint64(32,true));length=Number(z.getBigUint64(40,true));offset=Number(z.getBigUint64(48,true));limit=pos;
  }
  if(offset+length>limit||length>8*1024*1024||count>10000||count*46>length)throw Error("limit");
  const dir=await block(offset,length),names:string[]=[],utf8=new TextDecoder();
  for(let i=0,pos=0;i<count;i++){
    if(pos+46>length||dir.getUint32(pos,true)!==0x02014b50)throw Error("ZIP");
    const n=dir.getUint16(pos+28,true),skip=46+n+dir.getUint16(pos+30,true)+dir.getUint16(pos+32,true);
    if(!n||pos+skip>length)throw Error("ZIP");
    names.push(utf8.decode(new Uint8Array(dir.buffer,pos+46,Math.min(n,2048))).slice(0,512));
    pos+=skip;
  }
  return names;
}
export function archive39(name:string){return /\.(?:zip|zip64|rar|7z|jar|epub)$/i.test(name)}
export function visibleName39(raw:string){
  return raw.replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,"�");
}
export function entries39(names:string[],query:string){
  const needle=query.trim().toLowerCase();
  return names.map(visibleName39).filter(n=>n.toLowerCase().includes(needle));
}
export function plan39(src:string,dest:string[],side:number,target:number){
  if(side===target||!src||target<0||target>1||side<0||side>1)return "invalid";
  return dest.some(n=>n.toLowerCase()===src.toLowerCase())?"exists":"review";
}
