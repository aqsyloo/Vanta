export function cap41(value:unknown,game:boolean){
  if(game)return 10;
  return typeof value==="number"&&[10,20,35,50].includes(value)?value:0;
}
export function traffic41(ids:number[],samples:Record<number,number>){
  let bytes=0,seen=0;
  for(const id of new Set(ids)){
    const n=samples[id];
    if(!Number.isSafeInteger(n)||n<0||n>2**40)continue;
    bytes+=n;seen++;
  }
  return seen?bytes:undefined;
}
