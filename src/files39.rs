//! Two folders picked by the user. Page scripts cannot provide filesystem paths.
use super::{json,send,Proxy,Value};
use std::{fs,io::Read,path::{Path,PathBuf},os::windows::{fs::MetadataExt,ffi::{OsStrExt,OsStringExt},process::CommandExt},sync::{Arc,Mutex},time::{Duration,Instant},process::{Command,Stdio}};
use tao::{platform::windows::WindowExtWindows,window::Window};
use windows::{core::PCWSTR,Win32::{Foundation::HWND,Storage::FileSystem::{CopyFileW,MoveFileW},System::{Com::{CLSCTX_INPROC_SERVER,CoCreateInstance,CoTaskMemFree},SystemInformation::GetSystemDirectoryW},UI::Shell::{IFileOpenDialog,FileOpenDialog,FOS_DONTADDTORECENT,FOS_PICKFOLDERS,FOS_FORCEFILESYSTEM,FOS_PATHMUSTEXIST,SIGDN_FILESYSPATH}}};

type Result39<T>=Result<T,&'static str>;
fn pick(w:&Window)->Result39<PathBuf>{
    unsafe{
        let d:IFileOpenDialog=CoCreateInstance(&FileOpenDialog,None,CLSCTX_INPROC_SERVER).map_err(|_|"picker")?;
        d.SetOptions(FOS_PICKFOLDERS|FOS_FORCEFILESYSTEM|FOS_DONTADDTORECENT|FOS_PATHMUSTEXIST).map_err(|_|"picker")?;
        d.Show(Some(HWND(w.hwnd() as _))).map_err(|e|if e.code().0 as u32==0x800704c7{"cancel"}else{"picker"})?;
        let p=d.GetResult().and_then(|i|i.GetDisplayName(SIGDN_FILESYSPATH)).map_err(|_|"folder")?;
        let path=p.to_string();CoTaskMemFree(Some(p.0.cast()));
        Ok(PathBuf::from(path.map_err(|_|"folder")?))
    }
}
fn wide(p:&Path)->Vec<u16>{p.as_os_str().encode_wide().chain([0]).collect()}
fn plain(p:&Path,folder:bool)->Result39<fs::Metadata>{
    let md=fs::symlink_metadata(p).map_err(|_|"missing")?;
    if md.file_attributes()&0x400!=0 || if folder{!md.is_dir()}else{!md.is_file()}{return Err("changed")}
    Ok(md)
}
fn name_ok(s:&str)->bool{
    !s.is_empty()&&!s.ends_with(['.',' '])&&!s.contains(['/', '\\',':','\0'])&&
    !s.chars().any(|c|c.is_control()||matches!(c,'\u{202a}'..='\u{202e}'|'\u{2066}'..='\u{2069}'))
}
#[derive(Clone,Default)]
struct Folder{base:PathBuf, files:Vec<(String,u64,u64)>,limited:bool}
impl Folder{
    fn load(base:PathBuf)->Result39<Self>{
        plain(&base,true)?;
        let mut files=vec![]; let mut limited=false;
        for item in fs::read_dir(&base).map_err(|_|"folder")?.flatten(){
            if files.len()==2000{limited=true;break}
            let Ok(name)=item.file_name().into_string() else{continue};
            if !name_ok(&name){continue}
            if let Ok(md)=plain(&item.path(),false){
                files.push((name,md.len(),md.last_write_time()));
            }
        }
        files.sort_by_cached_key(|v|v.0.to_lowercase());
        Ok(Self{base,files,limited})
    }
    fn entry(&self,index:usize)->Result39<PathBuf>{
        let (name,size,time)=self.files.get(index).ok_or("missing")?;
        plain(&self.base,true)?;
        let path=self.base.join(name);
        let md=plain(&path,false)?;
        if *size!=md.len()||*time!=md.last_write_time(){return Err("changed")}
        Ok(path)
    }
    fn snapshot(&self)->Value{
        let label=self.base.file_name().map(|n|n.to_string_lossy().to_string()).unwrap_or_else(||self.base.display().to_string());
        json!({"title":label,"limited":self.limited,"items":self.files.iter().map(|v|json!({"name":v.0,"size":v.1})).collect::<Vec<_>>()})
    }
}
fn transfer(from:&Folder,index:usize,to:&Folder,moving:bool)->Result39<()>{
    let source=from.entry(index)?;
    plain(&to.base,true)?;
    let dest=to.base.join(source.file_name().ok_or("missing")?);
    if dest.try_exists().map_err(|_|"write")?{return Err("exists")}
    let (a,b)=(wide(&source),wide(&dest));
    // Both Win32 operations refuse replacement even if another writer races us.
    unsafe{
        let (x,y)=(PCWSTR(a.as_ptr()),PCWSTR(b.as_ptr()));
        let action=if moving{MoveFileW(x,y)}else{CopyFileW(x,y,true)};
        action.map_err(|e|match e.code().0 as u32{0x80070050|0x800700b7=>"exists",_=>"write"})
    }
}
fn archive(path:&Path)->Result39<Vec<String>>{
    let ext=path.extension().and_then(|e|e.to_str()).unwrap_or("").to_ascii_lowercase();
    if !["zip","zip64","7z","rar","jar","epub"].contains(&ext.as_str()){return Err("archive")}
    let mut system=[0u16;512];
    let n=unsafe{GetSystemDirectoryW(Some(&mut system))} as usize;
    if n==0||n>=system.len(){return Err("archive")}
    let dir=PathBuf::from(std::ffi::OsString::from_wide(&system[..n]));
    // Use only the system archive reader, listing mode, no shell or extraction.
    let mut child=Command::new(dir.join("tar.exe")).current_dir(&dir).creation_flags(0x08000000)
        .arg("-tf").arg(path).env_remove("TAR_OPTIONS").stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::null())
        .spawn().map_err(|_|"archive")?;
    let out=child.stdout.take().ok_or("archive")?;
    let reader=std::thread::spawn(move||{
        let mut bytes=Vec::new();
        out.take(4*1024*1024+1).read_to_end(&mut bytes).map(|_|bytes)
    });
    let start=Instant::now();
    loop{
        match child.try_wait(){
            Ok(Some(s)) if s.success()=>break,
            Ok(Some(_))=>return Err("archive"),
            Ok(None) if start.elapsed()<Duration::from_secs(8)=>std::thread::sleep(Duration::from_millis(25)),
            _=>{let _=child.kill();let _=child.wait();return Err("archive")}
        }
    }
    let bytes=reader.join().map_err(|_|"archive")?.map_err(|_|"archive")?;
    if bytes.len()>4*1024*1024{return Err("limit")}
    let names=String::from_utf8_lossy(&bytes);
    let list=names.lines().take(10001).map(|l|l.chars().take(512).collect()).collect::<Vec<String>>();
    if list.len()>10000{return Err("limit")}
    Ok(list)
}
#[derive(Default)]
struct State{slots:[Option<Folder>;2]}
impl State{
    fn refresh(&mut self){
        for slot in &mut self.slots{
            if let Some(dir)=slot{*slot=Folder::load(dir.base.clone()).ok()}
        }
    }
    fn run(&mut self,side:usize,action:&str,index:usize,picked:Option<PathBuf>)->Result39<Option<Vec<String>>>{
        match action{
            "pick"=>{self.slots[side]=Some(Folder::load(picked.ok_or("cancel")?)?);}
            "refresh"=>self.refresh(),
            "archive"=>return archive(&self.slots[side].as_ref().ok_or("folder")?.entry(index)?).map(Some),
            "copy"|"move"=>{
                transfer(self.slots[side].as_ref().ok_or("folder")?,index,self.slots[1-side].as_ref().ok_or("folder")?,action=="move")?;
                self.refresh();
            }
            _=>return Err("cancel")
        }
        Ok(None)
    }
}
#[derive(Default)]
pub struct Panels{state:Arc<Mutex<State>>}
impl Panels{
    pub fn clear(&mut self){*self=Self::default()}
    pub fn command(&mut self,w:&Window,p:Proxy,msg:&Value){
        let key=msg["key"].as_u64().unwrap_or_default();
        let action=msg["action"].as_str().unwrap_or("").to_owned();
        if action=="clear"{self.clear();return}
        let Some(side)=msg["side"].as_u64().filter(|n|*n<2) else{return};
        let index=msg["index"].as_u64().unwrap_or(u64::MAX) as usize;
        let picked=if action=="pick"{match pick(w){
            Ok(path)=>Some(path),Err(error)=>{send(&p,json!({"op":"files39Result","key":key,"status":error}));return}
        }}else{None};
        let state=self.state.clone();
        std::thread::spawn(move||{
            let Ok(mut s)=state.try_lock() else{send(&p,json!({"op":"files39Result","key":key,"status":"busy"}));return};
            let result=s.run(side as usize,&action,index,picked);
            let slots=s.slots.each_ref().map(|f|f.as_ref().map(Folder::snapshot));
            let (status,names)=match result{Ok(list)=>("ok",list),Err(e)=>(e,None)};
            send(&p,json!({"op":"files39Result","key":key,"status":status,"slots":slots,"names":names}));
        });
    }
}
#[cfg(test)]
mod tests{
    use super::*;
    fn test_dir()->PathBuf{
        static NEXT:std::sync::atomic::AtomicU64=std::sync::atomic::AtomicU64::new(0);
        let id=NEXT.fetch_add(1,std::sync::atomic::Ordering::Relaxed);
        let path=std::env::temp_dir().join(format!("vanta39-{}-{}-{id}",std::process::id(),std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));
        fs::create_dir(&path).unwrap();path
    }
    #[test]fn protected_copy_and_move(){
        let a=test_dir();let b=test_dir();
        fs::write(a.join("one.txt"),"one").unwrap();
        fs::write(a.join("two.txt"),"two").unwrap();
        let left=Folder::load(a.clone()).unwrap();let right=Folder::load(b.clone()).unwrap();
        transfer(&left,0,&right,false).unwrap();
        assert_eq!(transfer(&left,0,&right,true),Err("exists"));
        assert!(a.join("one.txt").exists());
        assert_eq!(fs::read(b.join("one.txt")).unwrap(),b"one");
        transfer(&left,1,&right,true).unwrap();
        assert!(!a.join("two.txt").exists());assert_eq!(fs::read(b.join("two.txt")).unwrap(),b"two");
        fs::write(a.join("one.txt"),"changed").unwrap();
        assert_eq!(transfer(&left,0,&right,false),Err("changed"));
        for n in ["..","..\\x","a:b","a/b","a\u{202e}.txt","foo."]{assert!(!name_ok(n))}
        fs::remove_dir_all(a).unwrap();fs::remove_dir_all(b).unwrap();
    }
    #[test]fn archive_names_only(){
        let p=test_dir();
        fs::write(p.join("note.txt"),b"VANTA").unwrap();
        let file=p.join("test.zip");
        assert!(Command::new("tar.exe").current_dir(&p).args(["-acf","test.zip","note.txt"]).status().unwrap().success());
        fs::remove_file(p.join("note.txt")).unwrap();
        assert_eq!(archive(&file).unwrap(),["note.txt"]);
        assert!(!p.join("note.txt").exists());
        assert!(archive(&p.join("x.exe")).is_err());
        fs::remove_dir_all(p).unwrap();
    }
}
