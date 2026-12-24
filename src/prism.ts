// Daily periods follow local civil time, including over midnight and DST.
export function scheduledEnd(from:string,to:string,when:Date) {
  const valid=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
  if (!valid.test(from)||!valid.test(to)||from===to) return 0;
  const stamp=(time:string,offset:number)=>{
    const date=new Date(when);
    date.setDate(date.getDate()+offset);
    date.setHours(Number(time.slice(0,2)),Number(time.slice(3)),0,0);
    return date.getTime();
  };
  const wraps=from>to;
  const offset=wraps && when.getTime()<stamp(from,0) ? -1:0;
  const end=stamp(to,offset+Number(wraps));
  return +when>=stamp(from,offset) && +when<end ? end : 0;
}
