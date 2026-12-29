//! Short-lived native effects. No frame buffers or page screenshots are retained.
use serde_json::Value;
use std::{collections::HashMap, time::{Duration,Instant}};
use tao::{event_loop::ControlFlow,platform::windows::WindowExtWindows,window::Window};
use wry::WebView;

#[derive(Default,Copy,Clone,Debug,PartialEq)]
struct Box37 {x:i32,y:i32,w:i32,h:i32}
#[repr(C)]
#[derive(Default)]
struct Rect37 {left:i32,top:i32,right:i32,bottom:i32}
#[repr(C)]
#[derive(Default)]
struct Monitor {size:u32,screen:Rect37,work:Rect37,flags:u32}

#[link(name="user32")]
extern "system" {
    fn MonitorFromWindow(hwnd:isize,flags:u32)->isize;
    fn GetMonitorInfoW(monitor:isize,info:*mut Monitor)->i32;
    fn SetWindowPos(hwnd:isize,after:isize,x:i32,y:i32,w:i32,h:i32,flags:u32)->i32;

    fn GetAsyncKeyState(key:i32)->i16;
}

fn place(work:Box37,scale:f64,slot:i64,size:i64)->Box37 {
    let dp=|n:f64|(n*scale).round() as i32;
    let gap=dp(18.).min(work.w/12).min(work.h/12);
    let room=(work.w-2*gap).max(1);
    let high=(work.h-2*gap).max(1);
    let (a,b)=match size{0=>(520.,375.),2=>(1120.,760.),_=>(840.,585.)};
    let w=dp(a).min(room);
    let h=dp(b).min(high);
    let x=match slot{0=>gap,2=>work.w-w-gap,_=>(work.w-w)/2};
    Box37{x:work.x+x,y:work.y+(work.h-h)/2,w,h}
}

// Damped step response, independent of the monitor's refresh rate.
fn fraction(t:f64,bounce:f64)->f64{
    if t>=1.{return 1.}
    let u=t.max(0.)*7.9;
    let b=bounce.clamp(0.,1.);
    let w=0.32+0.87*b;
    (1.-(-u).exp()*((u*w).cos()+(u*w).sin()/w)).clamp(0.,1.078)
}
fn interpolate(a:Box37,b:Box37,t:f64)->Box37{
    let f=|x:i32,y:i32| (x as f64 + (y-x) as f64*t).round() as i32;
    Box37{x:f(a.x,b.x),y:f(a.y,b.y),w:f(a.w,b.w),h:f(a.h,b.h)}
}
fn set(w:&Window,r:Box37){
    // Leave the system z-order, owner and focus alone.
    unsafe { SetWindowPos(w.hwnd(),0,r.x,r.y,r.w,r.h,0x0014); }
}
struct Move {start:Instant,ms:f64,bounce:f64,from:Box37,to:Box37,work:Box37,handle:isize}
// Animate the existing document on the compositor. No added DOM nodes,
 // captured frames, pointer handlers, z-order changes or permanent styles.
fn reveal_script(duration:u64)->String{
    include_str!("reveal37.js").replace("/*MS37*/220",&duration.clamp(110,560).to_string())
}
#[derive(Default)]
pub struct Motion {
    windows:HashMap<u64,Move>,

    next:Option<Instant>,
    duration:u64,
    bounce:f64,
    elastic:bool,
    dissolve:bool,
    slot:i64,
    size:i64,
}
impl Motion {
    pub fn configure(&mut self,m:&Value){
        self.duration=m["ms"].as_u64().unwrap_or(0).min(600);
        self.bounce=m["bounce"].as_f64().unwrap_or(46.).clamp(0.,100.)/100.;
        self.slot=m["slot"].as_i64().unwrap_or(1).clamp(0,2);
        self.size=m["size"].as_i64().unwrap_or(1).clamp(0,2);
        self.elastic=m["elastic"]==true&&self.duration>0;
        self.dissolve=m["dissolve"]==true&&self.duration>0;
    }
    pub fn clear(&mut self){self.windows.clear();self.next=None;}
    pub fn forget(&mut self,id:u64){self.windows.remove(&id);}
    pub fn reveal(&self,view:&WebView){
        if self.dissolve{let _=view.evaluate_script(&reveal_script(self.duration));}
    }
    pub fn position(&mut self,id:u64,w:&Window,owner:&Window,opening:bool){
        let mut m=Monitor{size:std::mem::size_of::<Monitor>() as u32,..Default::default()};
        if unsafe{GetMonitorInfoW(MonitorFromWindow(owner.hwnd(),2),&mut m)}==0{return;}
        let work=Box37{x:m.work.left,y:m.work.top,w:m.work.right-m.work.left,h:m.work.bottom-m.work.top};
        if work.w<1 || work.h<1{return;}
        let end=place(work,owner.scale_factor(),self.slot,self.size);
        let mut from=end;
        if opening {
            from.w=end.w*88/100;from.h=end.h*88/100;
            from.x+=(end.w-from.w)/2;
            from.y-=(end.h-from.h)/8;
        }else if let Ok(p)=w.outer_position(){
            let size=w.outer_size();
            from=Box37{x:p.x,y:p.y,w:size.width as i32,h:size.height as i32};
        }
        self.windows.remove(&id);
        if !self.elastic || from==end {set(w,end);return;}
        set(w,from);
        self.windows.insert(id,Move{start:Instant::now(),ms:(self.duration as f64*1.6).clamp(210.,680.),
            bounce:self.bounce,from,to:end,work,handle:w.hwnd()});
    }
    pub fn tick(&mut self,detached:&HashMap<u64,Window>,flow:&mut ControlFlow){
        if self.windows.is_empty(){self.next=None;return;}
        let now=Instant::now();
        if self.next.is_none_or(|t|t<=now){
            self.windows.retain(|id,m|{
                let Some(w)=detached.get(id) else{return false};
                if w.hwnd()!=m.handle||w.is_maximized()||w.is_minimized(){return false;}
                let t=now.saturating_duration_since(m.start).as_secs_f64()*1000./m.ms;
                if t>0.08 && unsafe {GetAsyncKeyState(1)<0}{return false;}
                if !self.elastic||t>=1.{set(w,m.to);return false;}
                let f=fraction(t,m.bounce);
                let mut frame=interpolate(m.from,m.to,f);
                if f>1.0 {
                    frame.w=frame.w.clamp(1,m.work.w);
                    frame.h=frame.h.clamp(1,m.work.h);
                    frame.x=frame.x.clamp(m.work.x,m.work.x+m.work.w-frame.w);
                    frame.y=frame.y.clamp(m.work.y,m.work.y+m.work.h-frame.h);
                }
                set(w,frame);true
            });

            self.next=Some(now+Duration::from_millis(12));
        }
        if let Some(deadline)=self.next{
            if !matches!(*flow,ControlFlow::WaitUntil(t) if t<deadline) {*flow=ControlFlow::WaitUntil(deadline)}
        }
    }
}
#[cfg(test)]
mod tests{
    use super::*;
    #[test] fn placement_fits_work_area(){
        for (x,w,h,dpi) in [(-1920,1920,1040,1.),(0,1366,728,1.25),(500,3840,2110,2.),(-1500,800,540,1.5)]{
            for slot in 0..3{for size in 0..3{
                let b=place(Box37{x,y:-45,w,h},dpi,slot,size);
                assert!(b.x>=x&&b.y>=-45&&b.x+b.w<=x+w&&b.y+b.h<=h-45);
            }}
        }
    }
    #[test] fn spring_settles_without_frame_count(){
        assert_eq!(fraction(0.,0.4),0.);
        assert_eq!(fraction(1.,0.9),1.);
        assert!(fraction(0.35,1.)>1.);
        assert!((0..110).all(|n|(0.0..=1.078).contains(&fraction(n as f64/100.,0.9))));
        let a=Box37{x:-500,y:0,w:800,h:600};
        let b=Box37{x:150,y:50,w:500,h:375};
        assert_eq!(interpolate(a,b,1.),b);
    }
    #[test] fn reveal_duration_is_bounded(){
        for (raw,expected) in [(0,110),(220,220),(360,360),(999,560)] {
            let code=reveal_script(raw);
            assert!(code.contains(&format!("duration:{expected},")));
            assert!(!code.contains("/*MS37*/"));
        }
    }
}
