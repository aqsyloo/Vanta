//! Windows renderer budgets. Only the native WebView2 process callback can enroll a PID.
//! Each job belongs to one renderer. Foreground, shared-with-foreground, private,
//! detached and guarded tabs must never receive a cap.
use std::{cell::RefCell,collections::{HashSet,HashMap},rc::Rc,time::Instant};
use super::{Proxy,WebView,send,features,json};
#[repr(C)]
struct Control{flags:u32,rate:u32}
#[link(name="kernel32")]
extern "system" {
    fn CreateJobObjectW(attributes:usize,name:usize)->isize;
    fn AssignProcessToJobObject(job:isize,process:isize)->i32;
    fn SetInformationJobObject(job:isize,kind:i32,info:*const Control,size:u32)->i32;
    fn OpenProcess(access:u32,inherit:i32,pid:u32)->isize;
    fn QueryFullProcessImageNameW(process:isize,flags:u32,name:*mut u16,len:*mut u32)->i32;
    fn WaitForSingleObject(object:isize,millis:u32)->u32;
    fn CloseHandle(handle:isize)->i32;
    #[cfg(test)]
    fn QueryInformationJobObject(job:isize,kind:i32,info:*mut Control,size:u32,written:*mut u32)->i32;
}
struct Handle(isize);
impl Drop for Handle{fn drop(&mut self){unsafe{if self.0!=0 {CloseHandle(self.0);}}}}
struct Slot{job:Handle,process:Handle,applied:u32,last:Instant}
const CPU_INFO:i32=15;
impl Slot{
    fn new(pid:u32)->Option<Self>{
        // SET_QUOTA and TERMINATE are required by AssignProcessToJobObject.
        // QUERY_LIMITED_INFORMATION identifies the binary. SYNCHRONIZE detects exit.
        let process=Handle(unsafe{OpenProcess(0x100|1|0x1000|0x100000,0,pid)});
        if process.0==0{return None}
        let mut path=[0u16;2048];
        let mut n=path.len() as u32;
        if unsafe{QueryFullProcessImageNameW(process.0,0,path.as_mut_ptr(),&mut n)}==0{return None}
        let exe=String::from_utf16_lossy(&path[..n as usize]);
        if !exe.to_ascii_lowercase().ends_with("\\msedgewebview2.exe"){return None}
        let job=Handle(unsafe{CreateJobObjectW(0,0)});
        if job.0==0 || unsafe{AssignProcessToJobObject(job.0,process.0)}==0{return None}
        Some(Self{job,process,applied:0,last:Instant::now()})
    }
    fn rate(&mut self,n:u32)->bool{
        if self.applied==n{return true}
        if configure(self.job.0,n) || (n==0&&configure(self.job.0,100)){
            self.applied=n;return true
        }
        false
    }
    fn live(&self)->bool{unsafe{WaitForSingleObject(self.process.0,0)==258}}
}
impl Drop for Slot{fn drop(&mut self){self.rate(0);}}
fn configure(job:isize,n:u32)->bool{
    let info=Control{flags:if n==0{0}else{1|4},rate:n*100};
    unsafe{SetInformationJobObject(job,CPU_INFO,&info,std::mem::size_of::<Control>() as u32)!=0}
}
#[derive(Default)]
struct State{eligible:HashSet<u64>,target:u32,slots:HashMap<u32,Slot>,generation:u64}
#[derive(Default,Clone)]
pub struct Budget(Rc<RefCell<State>>);
#[derive(Clone)]
pub struct Sample(Budget,u64);
impl Budget{
    pub fn target(&self)->u32{self.0.borrow().target}
    pub fn update(&self,target:u32,eligible:HashSet<u64>){
        let mut state=self.0.borrow_mut();
        let target=match target{10|20|35|50=>target,_=>0};
        if target!=state.target || eligible!=state.eligible {
            state.generation=state.generation.wrapping_add(1);
            state.eligible=eligible;
            state.target=target;
            for slot in state.slots.values_mut(){slot.rate(0);}
        }
    }
    pub fn clear(&self){self.update(0,HashSet::new())}
    pub fn sample(&self)->Sample{
        let mut s=self.0.borrow_mut();
        s.slots.retain(|_,slot|{
            if !slot.live(){return false}
            if slot.last.elapsed().as_secs()>=8{slot.rate(0);}
            true
        });
        Sample(self.clone(),s.generation)
    }
}
fn desired(ids:&[u64],allowed:&HashSet<u64>,target:u32)->u32{
    if !ids.is_empty() && ids.iter().all(|id|allowed.contains(id)){target}else{0}
}
impl Sample{
    pub fn renderer(&self,pid:u32,ids:&[u64])->i32{
        let mut s=self.0.0.borrow_mut();
        if self.1!=s.generation || pid==0{return 0}
        let target=desired(ids,&s.eligible,s.target);
        if s.slots.get(&pid).is_some_and(|x|!x.live()){s.slots.remove(&pid);}
        if target!=0&&!s.slots.contains_key(&pid){
            let Some(slot)=Slot::new(pid) else{return -1};
            s.slots.insert(pid,slot);
        }
        if let Some(slot)=s.slots.get_mut(&pid){
            slot.last=Instant::now();
            if !slot.rate(target){return -1}
        }
        target as i32
    }
}
pub fn network(tabs:&HashMap<u64,WebView>,p:&Proxy,request:u64){
    const SCRIPT:&str=r#"(()=>{try{let n=0;for(const k of ['navigation','resource'])for(const x of performance.getEntriesByType(k).slice(-2000))if(Number.isSafeInteger(x.transferSize)&&x.transferSize>0)n+=x.transferSize;return Math.min(n,1099511627776)}catch{return null}})()"#;
    for (&id,view) in tabs{
        if features::is_private(view){continue}
        let q=p.clone();
        let _=view.evaluate_script_with_callback(SCRIPT,move |answer|{
            let bytes=answer.parse::<u64>().ok().filter(|x|*x<=1<<40);
            send(&q,json!({"op":"timing41","id":id,"request":request,"bytes":bytes}));
        });
    }
}
#[cfg(test)]
mod tests{
    use super::*;
    #[test]fn shared_renderer_keeps_foreground_priority(){
        let ids=HashSet::from([1,4,7]);
        assert_eq!(desired(&[1,4],&ids,10),10);
        assert_eq!(desired(&[1,3],&ids,20),0);
        assert_eq!(desired(&[],&ids,35),0);
        let b=Budget::default();
        b.update(10,ids);
        let old=b.sample();
        b.clear();
        assert_eq!(old.renderer(123,&[1]),0);
        b.update(75,HashSet::new());
        assert_eq!(b.target(),0);
    }
    #[test]fn cpu_job_enables_switches_and_removes_hard_limit(){
        let job=Handle(unsafe{CreateJobObjectW(0,0)});
        assert_ne!(job.0,0);
        for n in [10,20,35,50,0] {
            assert!(configure(job.0,n));
            let mut info=Control{flags:0,rate:0};
            assert_ne!(unsafe{QueryInformationJobObject(job.0,CPU_INFO,&mut info,8,std::ptr::null_mut())},0);
            assert_eq!(info.flags,if n==0{0}else{5});
            if n>0 {assert_eq!(info.rate,n*100)}
        }
        assert!(Slot::new(std::process::id()).is_none());
    }
}
