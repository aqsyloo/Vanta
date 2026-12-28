export type Direct34={
  id:string,name:string,host:string,lanes:number,workers:number,rate:number,
  done:number,total:number,sha:string,state:string
};
export function ratio34(job:Pick<Direct34,"done"|"total"|"state">) {
  return job.state==="done"?1:job.total>0?Math.min(1,Math.max(0,job.done/job.total)):0;
}
export function controls34(state:string){
  const busy=state==="active"||state==="stopping";
  return {pause:state==="active"||state==="queued",first:state==="queued",remove:!busy,
    resume:["paused","disk","network"].includes(state),limit:state!=="done"&&state!=="changed"};
}
export function policy34(game:boolean,hours:boolean,inside:boolean,clear:boolean){
  return game||(hours&&!inside)||clear;
}
