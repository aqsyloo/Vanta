//! Explicit direct downloads. WebView2 handles normal link clicks as before.
use super::{json,Value};
use sha2::{Sha256,Digest};
use std::{fs::{self, File,OpenOptions},io::{self,BufRead,BufReader,Read,Write},path::{Path,PathBuf},os::windows::{process::CommandExt,fs::OpenOptionsExt},process::{Child,Command,Stdio},time::{Duration,Instant,SystemTime},sync::{Arc,Mutex,mpsc,atomic::{AtomicBool,AtomicU64,Ordering::*}},thread};

const BLOCK:u64=4*1024*1024;
const MAX:u64=16*1024*1024*1024;
type Res<T>=Result<T,&'static str>;
fn disk(_:io::Error)->&'static str{"disk"}
fn web(_:io::Error)->&'static str{"network"}
fn tag_ok(s:&str)->bool{
 let b=s.as_bytes();
 (2..=256).contains(&b.len()) && b[0]==34 && b[b.len()-1]==34 &&
 b[1..b.len()-1].iter().all(|n|matches!(n,33|35..=126))
}
fn valid_link(raw:&str)->bool{
 !raw.contains('\\') && super::workbench::public_link(raw).is_some()
}
fn name_for(url:&str)->String{
 let leaf=url.rsplit('/').next().unwrap_or("");
 let clean:String=leaf.chars().filter(|c|c.is_ascii_alphanumeric()||"-_.".contains(*c)).take(100).collect();
 let leaf=clean.trim_matches('.');
 if leaf.is_empty(){"download.bin".into()}else{leaf.into()}
}
struct Response {
 child:Child,
 body:BufReader<std::process::ChildStdout>,
 code:u16,tag:String,range:String,len:Option<u64>
}
impl Drop for Response{
 fn drop(&mut self){let _=self.child.kill();let _=self.child.wait();}
}
impl Response {
 fn fetch(url:&str,part:Option<(u64,u64)>,tag:&str)->Res<Self>{
   let binary=PathBuf::from(std::env::var_os("SystemRoot").ok_or("network")?).join("System32/curl.exe");
   let mut cmd=Command::new(binary);
   let flavor="=https";
   #[cfg(test)]
   let flavor=if url.starts_with("http://127.0.0.1:"){cmd.args(["--noproxy","*"]);"=http"}else{flavor};
   cmd.creation_flags(0x08000000).args(["--disable","--silent","--globoff","--proto",flavor,"--include","--suppress-connect-headers","--connect-timeout","12","--max-time","86400","--speed-limit","1","--speed-time","40","--header","Accept-Encoding: identity"]);
   if let Some((a,b))=part{cmd.arg("--range").arg(format!("{a}-{b}"));}
   if !tag.is_empty(){if !tag_ok(tag){return Err("changed")}cmd.arg("--header").arg(format!("If-Match: {tag}"));}
   let mut child=cmd.arg("--url").arg(url).stdin(Stdio::null()).stderr(Stdio::null()).stdout(Stdio::piped()).spawn().map_err(web)?;
   let body=BufReader::new(child.stdout.take().ok_or("network")?);
   let mut r=Response{child,body,code:0,tag:String::new(),range:String::new(),len:None};
   let mut used=0;
   loop {
     let mut line=Vec::new();
     used+=r.body.by_ref().take(16384).read_until(b'\n',&mut line).map_err(web)?;
     if used>65536||line.last()!=Some(&10){return Err("network")}
     let line=String::from_utf8_lossy(&line);
     let line=line.trim_end();
     if line.is_empty(){break}
     if r.code==0 {
       r.code=line.split_whitespace().nth(1).and_then(|n|n.parse().ok()).ok_or("network")?;
       if r.code==412{return Err("changed")}
       if r.code!=200&&r.code!=206{return Err("network")}
     }else if let Some((k,v))=line.split_once(':'){
       let v=v.trim();
       match k.to_ascii_lowercase().as_str(){
         "etag" if r.tag.is_empty()=>r.tag=v.into(),
         "content-range" if r.range.is_empty()=>r.range=v.into(),
         "content-length" if r.len.is_none()=>r.len=Some(v.parse().map_err(|_|"network")?),
         "content-length"|"etag"|"content-range"=>return Err("network"),
         "content-encoding" if !v.eq_ignore_ascii_case("identity")=>return Err("network"),
         _=>()
       }
     }
   }
   Ok(r)
 }
 fn read_to(&mut self,path:&Path,expected:Option<u64>,meter:&Meter)->Res<u64>{
   let mut file=File::create(path).map_err(disk)?;
   let mut buf=[0;32768];let mut bytes=0;
   loop {
      meter.check()?;
      let n=self.body.read(&mut buf).map_err(web)?;
      if n==0{break}
      bytes+=n as u64;
      if bytes>expected.unwrap_or(MAX){return Err("changed")}
      meter.reserve(n as u64)?;
      file.write_all(&buf[..n]).map_err(disk)?;
      meter.done.fetch_add(n as u64,Relaxed);
   }
   if !self.child.wait().map_err(web)?.success()||expected.is_some_and(|s|s!=bytes){return Err("network")}
   file.sync_all().map_err(disk)?;
   Ok(bytes)
 }
}
#[derive(Default)]
struct Meter {
 done:AtomicU64,total:AtomicU64,rate:AtomicU64,workers:AtomicU64,stop:AtomicBool,
 tick:Mutex<Option<Instant>>,
}
impl Meter {
 fn check(&self)->Res<()> {if self.stop.load(Acquire){Err("paused")}else{Ok(())}}
 fn reserve(&self,bytes:u64)->Res<()> {
   let rate=self.rate.load(Relaxed);
   if rate==0{return self.check()}
   let deadline={
     let mut lock=self.tick.lock().unwrap();
     let now=Instant::now();
     let next=lock.unwrap_or(now).max(now)+Duration::from_secs_f64(bytes as f64/(rate as f64*1024.));
     *lock=Some(next);next
   };
   while let Some(left)=deadline.checked_duration_since(Instant::now()){
     self.check()?;
     thread::sleep(left.min(Duration::from_millis(60)));
   }
   self.check()
 }
}
fn transfer(dir:&Path,url:&str,lanes:u64,m:&Meter)->Res<()> {
 m.check()?;
 let mut first=Response::fetch(url,Some((0,0)),"")?;
 let stamp=dir.join("version");
 let total=first.range.strip_prefix("bytes 0-0/").and_then(|v|v.parse::<u64>().ok()).unwrap_or(0);
 if total>MAX||first.len.unwrap_or(0)>MAX{return Err("limit")}
 if first.code!=206||total==0||!tag_ok(&first.tag){
    // Never append to an unversioned download, even if a stale map exists.
    if stamp.exists(){return Err("changed")}
    if first.code==206 {drop(first);first=Response::fetch(url,None,"")?;}
    if first.code!=200{return Err("network")}
    if first.len.unwrap_or(0)>MAX{return Err("limit")}
    m.workers.store(1,Relaxed);m.total.store(first.len.unwrap_or(0),Relaxed);
    let len=first.len;
    let bytes=first.read_to(&dir.join("whole.tmp"),len,m)?;
    m.total.store(bytes,Relaxed);
    fs::rename(dir.join("whole.tmp"),dir.join("whole")).map_err(disk)?;
    return Ok(())
 }
 if dir.join("whole").exists(){return Err("changed")}
 let tag=first.tag.clone();
 drop(first);
 let version=json!([url,tag,total,BLOCK]).to_string();
 if stamp.exists() {
    if fs::read_to_string(&stamp).map_err(disk)?!=version{return Err("changed")}
 }else{
    fs::write(dir.join("version.tmp"),&version).map_err(disk)?;
    fs::rename(dir.join("version.tmp"),&stamp).map_err(disk)?;
 }
 let count=total.div_ceil(BLOCK);let workers=lanes.min(count).clamp(1,4);
 m.total.store(total,Relaxed);m.workers.store(workers,Relaxed);
 let cursor=AtomicU64::new(0);
 let run=||->Res<()>{
   loop{
     m.check()?;
     let i=cursor.fetch_add(1,Relaxed);
     if i>=count{return Ok(())}
     let a=i*BLOCK;let b=(a+BLOCK).min(total)-1;
     let output=dir.join(i.to_string());
     if output.metadata().is_ok_and(|f| f.is_file()&&f.len()==b-a+1){
       m.done.fetch_add(b-a+1,Relaxed);continue;
     }
     let mut response=Response::fetch(url,Some((a,b)),&tag)?;
     if response.code!=206 || response.tag!=tag||response.range!=format!("bytes {a}-{b}/{total}") ||
       response.len.is_some_and(|len|len!=b-a+1){return Err("changed")}
     let tmp=dir.join(format!("{i}.tmp"));
     response.read_to(&tmp,Some(b-a+1),m)?;
     fs::rename(tmp,&output).map_err(disk)?;
   }
 };
 thread::scope(|s|{
    let mut tasks=Vec::new();
    for _ in 0..workers{tasks.push(s.spawn(||{let result=run();if result.is_err(){m.stop.store(true,Release)} result}))}
    let mut outcome=Ok(());
    for handle in tasks{if let Err(e)=handle.join().unwrap_or(Err("network")){if e!="paused"||outcome.is_ok(){outcome=Err(e)}}}
    outcome
 })
}

// Publish only a fully assembled file. Mark the temporary download as Internet zone
// first, keep the same NTFS file when linking it under its final name, never replace.
fn assemble(dir:&Path,dest:&Path,id:&str,url:&str,m:&Meter)->Res<String>{
 let file=dest.join(format!("VANTA-{id}-{}",name_for(url)));
 let temp=dest.join(format!("VANTA-{id}.part"));
 let mut out=OpenOptions::new().write(true).create_new(true).open(&temp).map_err(disk)?;
 let result=(||{
   let mut zone=temp.clone().into_os_string();zone.push(":Zone.Identifier");
   fs::write(zone,b"[ZoneTransfer]\r\nZoneId=3\r\n").map_err(disk)?;
   let mut digest=Sha256::new();
   let total=m.total.load(Relaxed);
   let single=dir.join("whole").exists();
   let mut remaining=total;
   for i in 0..if single{1}else{total.div_ceil(BLOCK)}{
      let part=if single{dir.join("whole")}else{dir.join(i.to_string())};
      let mut input=File::open(part).map_err(disk)?;
      let mut buf=[0;65536];
      loop {
        m.check()?;
        let n=input.read(&mut buf).map_err(disk)?;
        if n==0{break}
        remaining=remaining.checked_sub(n as u64).ok_or("changed")?;
        digest.update(&buf[..n]);out.write_all(&buf[..n]).map_err(disk)?;
      }
   }
   if remaining!=0{return Err("changed")}
   out.sync_all().map_err(disk)?;drop(out);
   fs::hard_link(&temp,&file).map_err(disk)?;
   Ok(digest.finalize().iter().map(|x|format!("{x:02x}")).collect())
 })();
 let _=fs::remove_file(temp);
 result
}
fn destination()->Res<PathBuf>{
 use windows::Win32::UI::Shell::{SHGetKnownFolderPath,FOLDERID_Downloads,KF_FLAG_DEFAULT};
 unsafe{
   let ptr=SHGetKnownFolderPath(&FOLDERID_Downloads,KF_FLAG_DEFAULT,None).map_err(|_|"disk")?;
   let path=ptr.to_string();
   windows::Win32::System::Com::CoTaskMemFree(Some(ptr.0.cast()));
   Ok(PathBuf::from(path.map_err(|_|"disk")?))
 }
}
#[test]
fn bulk_actions_respect_terminal_states(){
    let mut list=["active","queued","paused","error","changed","done"].map(|state|
        Job{id:"1".into(),url:"https://example.org/a".into(),dir:PathBuf::new(),lanes:1,rate:0,state,sha:String::new(),meter:Default::default()});
    bulk38(&mut list,true);
    assert_eq!(list.each_ref().map(|j|j.state),["stopping","paused","paused","error","changed","done"]);
    assert!(list[0].meter.stop.load(std::sync::atomic::Ordering::Acquire));
    list[0].state="paused";
    bulk38(&mut list,false);
    assert_eq!(list.each_ref().map(|j|j.state),["queued","queued","queued","error","changed","done"]);
}
fn bulk38(list:&mut [Job],pause:bool){
    for item in list{
        match (pause,item.state){
            (true,"active")=>{item.state="stopping";item.meter.stop.store(true,Release);}
            (true,"queued")=>item.state="paused",
            (false,"paused")=>item.state="queued",
            _=>()
        }
    }
}
fn valid_rate(n:u64)->u64{match n{256|1024|4096=>n,_=>0}}
struct Job {
 id:String,url:String,lanes:u64,rate:u64,state:&'static str,sha:String,dir:PathBuf,meter:Arc<Meter>
}
impl Job{
 fn load(root:&Path,id:String)->Option<Self>{
    if id.len()!=16||!id.bytes().all(|c|c.is_ascii_hexdigit()){return None}
    let dir=root.join(&id);
    if dir.symlink_metadata().ok()?.file_type().is_symlink(){return None}
    let obj:Value=serde_json::from_slice(&fs::read(dir.join("job")).ok()?).ok()?;
    let url=obj["url"].as_str()?.to_owned();
    if !valid_link(&url){return None}
    let meter=Arc::new(Meter::default());
    if let Ok(v)=fs::read(dir.join("version")){
      if let Ok(stamp)=serde_json::from_slice::<Value>(&v){
        let size=stamp[2].as_u64().unwrap_or(0).min(MAX);
        meter.total.store(size,Relaxed);
        let done=(0..size.div_ceil(BLOCK)).filter_map(|i|fs::metadata(dir.join(i.to_string())).ok()).map(|f|f.len().min(BLOCK)).sum::<u64>();
        meter.done.store(done.min(size),Relaxed);
      }
    }
    Some(Job{id,url,dir,lanes:obj["lanes"].as_u64()?.clamp(1,4),rate:valid_rate(obj["rate"].as_u64()?),state:"paused",sha:String::new(),meter})
 }
 fn persist(&self)->Res<()>{
   let tmp=self.dir.join("job.tmp");
   fs::write(&tmp,json!({"url":self.url,"lanes":self.lanes,"rate":self.rate}).to_string()).map_err(disk)?;
   fs::rename(tmp,self.dir.join("job")).map_err(disk)
 }
 fn view(&self)->Value{
   json!({"id":self.id,"name":name_for(&self.url),"host":super::Url::parse(&self.url).unwrap().host_str(),"lanes":self.lanes,"rate":self.rate,"state":self.state,"sha":self.sha,
     "done":self.meter.done.load(Relaxed),"total":self.meter.total.load(Relaxed),"workers":self.meter.workers.load(Relaxed)})
 }
}
pub struct Manager(mpsc::Sender<Value>);
impl Manager {
 pub fn start(root:PathBuf,p:super::Proxy)->Self{
   Self::start_with(root,move|value|super::send(&p,value))
 }
 pub(super) fn start_with(root:PathBuf,notify:impl Fn(Value)+Send+'static)->Self{
   let (tx,rx)=mpsc::channel::<Value>();let end=tx.clone();
   thread::spawn(move||{
     let mut list=Vec::<Job>::new();let mut busy=None;let mut held=false;
     let lock=fs::create_dir_all(&root).and_then(|_|OpenOptions::new().create(true).write(true).truncate(false).share_mode(0).open(root.join("guard")));
     if lock.is_ok(){
       if let Ok(entries)=fs::read_dir(&root){for entry in entries.flatten().take(100){
         if let Some(job)=Job::load(&root,entry.file_name().to_string_lossy().to_string()){list.push(job)}
       }}
       list.sort_by(|a,b|a.id.cmp(&b.id));
     }
     while let Ok(msg)=rx.recv(){
       let action=msg["action"].as_str().unwrap_or("");
       let id=msg["job"].as_str().unwrap_or("");
       let mut error="";
       if lock.is_err(){error="locked"}
       else if action=="policy" {
         held=msg["hold"]==true;
         if held{if let Some(row)=list.iter().find(|j|Some(&j.id)==busy.as_ref()){
            row.meter.stop.store(true,Release);
         }}
       } else if action=="pauseAll" || action=="resumeAll"{
         bulk38(&mut list,action=="pauseAll");
       } else if action=="add"{
         let url=msg["url"].as_str().unwrap_or("");
         if !valid_link(url){error="invalid"}
         else if list.len()>=16{error="limit"}
         else if list.iter().any(|j|j.url==url&&j.state!="done"){error="duplicate"}
         else{
           let id=format!("{:016x}",SystemTime::now().duration_since(SystemTime::UNIX_EPOCH).unwrap_or_default().as_nanos() as u64);
           let dir=root.join(&id);
           let job=Job{id,url:url.into(),dir,lanes:msg["lanes"].as_u64().unwrap_or(2).clamp(1,4),rate:valid_rate(msg["rate"].as_u64().unwrap_or(0)),state:if msg["later"]==true{"paused"}else{"queued"},sha:String::new(),meter:Default::default()};
           if fs::create_dir(&job.dir).is_err()||job.persist().is_err(){error="disk"}else{list.push(job)}
         }
       } else if let Some(i)=list.iter().position(|j|j.id==id){
         let running=Some(&list[i].id)==busy.as_ref();
         let item=&mut list[i];
         match action {
           "finished" if running=>{
               busy=None;
               item.state=match msg["result"].as_str().unwrap_or("network"){
                 "paused" if item.state!="stopping"=>"queued","paused"=>"paused",
                 "disk"=>"disk","changed"=>"changed","limit"=>"limit","done"=>"done",_=>"network"
               };
               if item.state=="done"{
                 item.sha=msg["sha"].as_str().unwrap_or("").into();
                 let _=fs::remove_dir_all(&item.dir);
               }
           },
           "rate" if item.state!="done"=>{
             item.rate=valid_rate(msg["rate"].as_u64().unwrap_or(0));
             item.meter.rate.store(item.rate,Relaxed);
             if item.persist().is_err(){error="disk"}
           },
           "pause" if running=>{item.state="stopping";item.meter.stop.store(true,Release);},
           "pause" if item.state=="queued"=>item.state="paused",
           "resume" if !running&&!matches!(item.state,"done"|"changed")=>item.state="queued",
           "first" if !running&&item.state=="queued"=>{let item=list.remove(i);list.insert(0,item);},
           "remove" if !running=>{
             if item.state!="done"&&item.dir.exists()&&fs::remove_dir_all(&item.dir).is_err(){error="disk"}
             else{list.remove(i);}
           },
           _=>()
         }
       }
       if !held&&busy.is_none(){
          if let Some(job)=list.iter_mut().find(|j|j.state=="queued"){
             let id=job.id.clone();busy=Some(id.clone());job.state="active";
             let meter=Arc::new(Meter::default());meter.rate.store(job.rate,Relaxed);job.meter=meter.clone();
             let url=job.url.clone();let dir=job.dir.clone();let lanes=job.lanes;
             let send=end.clone();
             thread::spawn(move||{
                let result=transfer(&dir,&url,lanes,&meter).and_then(|_|assemble(&dir,&destination()?,&id,&url,&meter));
                let _=send.send(json!({"action":"finished","job":id,"result":result.as_ref().err().copied().unwrap_or("done"),"sha":result.ok()}));
             });
          }
       }
       notify(json!({"op":"directState","request":msg["request"],"action":action,"items":list.iter().map(Job::view).collect::<Vec<_>>(),"held":held,"error":error}));
     }
   });
   Self(tx)
 }
 pub fn command(&self,mut msg:Value){
   // Completion is internal only.
   if msg["action"]=="finished"{return}
   msg["op"]=Value::Null;
   let _=self.0.send(msg);
 }
}

#[cfg(test)]
mod tests{
 use super::*;
 use std::net::TcpListener;
 const SIZE:u64=BLOCK+153;
 fn serve(mode:&'static str,requests:u32)->(String,thread::JoinHandle<Vec<String>>){
  let server=TcpListener::bind("127.0.0.1:0").unwrap();
  let url=format!("http://{}/file.bin",server.local_addr().unwrap());
  let task=thread::spawn(move||{
    let mut list=vec![];let mut writers=vec![];
    for _ in 0..requests{
      let (mut client,_)=server.accept().unwrap();
      let lines:Vec<String>=BufReader::new(&client).lines().map(Result::unwrap).take_while(|l|!l.is_empty()).collect();
      let range=lines.iter().find_map(|s|s.strip_prefix("Range: bytes=")).unwrap().to_string();
      list.push(range.clone());
      writers.push(thread::spawn(move||{
        if mode=="full"{client.write_all(b"HTTP/1.1 200 OK\r\nContent-Length: 3\r\n\r\nabc").unwrap();return}
        let (a,b)=range.split_once('-').unwrap();
        let a=a.parse::<u64>().unwrap();let b=b.parse::<u64>().unwrap();
        if b>0 {assert!(lines.iter().any(|s|s=="If-Match: \"abc\""));}
        let tag=if mode=="changed"||mode=="race"&&b>0{"def"}else{"abc"};
        let size=b-a+1;
        write!(client,"HTTP/1.1 206 Partial Content\r\nContent-Range: bytes {a}-{b}/{SIZE}\r\nETag: \"{tag}\"\r\nContent-Length: {size}\r\n\r\n").unwrap();
        let length=if mode=="cut"&&b>0{10}else{size};
        let _=client.write_all(&vec![if a==0{7}else{9};length as usize]);
      }));
    }
    for w in writers{w.join().unwrap()}
    list
  });(url,task)
 }
 fn area(name:&str)->PathBuf{
   let dir=std::env::temp_dir().join(format!("vanta34-{name}-{}",SystemTime::now().duration_since(SystemTime::UNIX_EPOCH).unwrap().as_nanos()));
   fs::create_dir(&dir).unwrap();dir
 }
 #[test]fn ranges_assemble_in_order_and_never_overwrite(){
    let dir=area("ranges");let (url,server)=serve("normal",3);
    let meter=Meter::default();transfer(&dir,&url,4,&meter).unwrap();
    assert_eq!(server.join().unwrap().len(),3);
    assert_eq!(meter.workers.load(Relaxed),2);
    let sha=assemble(&dir,&dir,"a",&url,&meter).unwrap();
    let mut bytes=vec![7;BLOCK as usize];bytes.extend([9;153]);
    assert_eq!(fs::read(dir.join("VANTA-a-file.bin")).unwrap(),bytes);
    assert_eq!(sha,Sha256::digest(&bytes).iter().map(|x|format!("{x:02x}")).collect::<String>());
    assert_eq!(assemble(&dir,&dir,"a",&url,&meter),Err("disk"));
    fs::remove_dir_all(dir).unwrap()
 }
 #[test]fn no_range_falls_back_to_one_stream(){
    let dir=area("full");let (url,server)=serve("full",1);
    let meter=Meter::default();transfer(&dir,&url,4,&meter).unwrap();
    assert_eq!(server.join().unwrap().len(),1);assert_eq!(meter.workers.load(Relaxed),1);
    assert_eq!(fs::read(dir.join("whole")).unwrap(),b"abc");fs::remove_dir_all(dir).unwrap()
 }
 #[test]fn resume_reuses_only_closed_blocks(){
    let dir=area("resume");let (url,server)=serve("normal",2);
    fs::write(dir.join("version"),json!([url,"\"abc\"",SIZE,BLOCK]).to_string()).unwrap();
    fs::write(dir.join("0"),vec![7;BLOCK as usize]).unwrap();
    fs::write(dir.join("1.tmp"),[0;80]).unwrap();
    transfer(&dir,&url,2,&Meter::default()).unwrap();
    assert_eq!(server.join().unwrap(),vec!["0-0".to_string(),format!("{BLOCK}-{}",SIZE-1)]);
    assert_eq!(fs::read(dir.join("1")).unwrap(),[9;153]);fs::remove_dir_all(dir).unwrap()
 }
 #[test]fn stop_on_replaced_resource_or_short_read(){
   for (mode,requests,expected) in [("changed",1,"changed"),("race",2,"changed"),("cut",2,"network")]{
     let dir=area(mode);let (url,server)=serve(mode,requests);
     fs::write(dir.join("version"),json!([url,"\"abc\"",SIZE,BLOCK]).to_string()).unwrap();
     assert_eq!(transfer(&dir,&url,1,&Meter::default()),Err(expected));
     server.join().unwrap();assert!(!dir.join("0").exists());fs::remove_dir_all(dir).unwrap();
   }
 }
 #[test]fn cap_is_shared_and_interruptible(){
   let meter=Meter::default();meter.rate.store(256,Relaxed);
   let start=Instant::now();
   thread::scope(|s|{for _ in 0..4{s.spawn(||meter.reserve(16384).unwrap());}});
   assert!(start.elapsed()>=Duration::from_millis(240));
   meter.stop.store(true,Relaxed);assert_eq!(meter.reserve(32768),Err("paused"));
   assert!(!tag_ok("W/\"weak\""));assert!(!tag_ok("\"a\r\nb\""));
 }
}
