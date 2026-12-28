//! Only the native file chooser can supply a path. No execution or upload.
use std::{ffi::OsString,fs::OpenOptions,io::{self,Read},os::windows::{ffi::{OsStrExt,OsStringExt},fs::OpenOptionsExt,io::AsRawHandle},path::{Path,PathBuf},sync::{Arc,atomic::{AtomicU64,Ordering}}};
use windows::{core::{PCWSTR,PWSTR},Win32::{Foundation::{HWND,HANDLE},Security::{WinTrust::*,Cryptography::{CertGetNameStringW,CERT_NAME_SIMPLE_DISPLAY_TYPE}},UI::{Controls::Dialogs::*,Shell::{ILCreateFromPathW,ILFree,SHOpenFolderAndSelectItems}}}};
use sha2::{Digest,Sha256};
use super::{Proxy,send,Value,json};
use tao::{platform::windows::WindowExtWindows,window::Window};

fn pick(owner:isize)->Option<PathBuf>{
    let mut name=vec![0u16;32768];
    let filters:Vec<u16>="All files (*.*)\0*.*\0Apps\0*.exe;*.msi;*.msix;*.msixbundle;*.appx;*.appxbundle;*.apk;*.ipa\0\0".encode_utf16().collect();
    let mut picker=OPENFILENAMEW{
        lStructSize:size_of::<OPENFILENAMEW>() as u32,hwndOwner:HWND(owner as _),
        lpstrFilter:PCWSTR(filters.as_ptr()),nFilterIndex:1,
        lpstrFile:PWSTR(name.as_mut_ptr()),nMaxFile:name.len() as u32,
        Flags:OFN_FILEMUSTEXIST|OFN_NOCHANGEDIR|OFN_PATHMUSTEXIST|OFN_DONTADDTORECENT|OFN_HIDEREADONLY|OFN_EXPLORER,
        ..Default::default()
    };
    if !unsafe{GetOpenFileNameW(&mut picker)}.as_bool(){return None}
    let end=name.iter().position(|&n|n==0)?;
    Some(PathBuf::from(OsString::from_wide(&name[..end])))
}
fn wide(p:&Path)->Vec<u16>{p.as_os_str().encode_wide().chain([0]).collect()}
fn signature(path:&Path,f:&std::fs::File)->(&'static str,String){
    let name=wide(path);
    let mut info=WINTRUST_FILE_INFO{cbStruct:size_of::<WINTRUST_FILE_INFO>() as u32,
        pcwszFilePath:PCWSTR(name.as_ptr()),hFile:HANDLE(f.as_raw_handle()),..Default::default()};
    let mut data=WINTRUST_DATA{cbStruct:size_of::<WINTRUST_DATA>() as u32,dwUIChoice:WTD_UI_NONE,
        dwUnionChoice:WTD_CHOICE_FILE,Anonymous:WINTRUST_DATA_0{pFile:&mut info},
        dwStateAction:WTD_STATEACTION_VERIFY,dwProvFlags:WTD_CACHE_ONLY_URL_RETRIEVAL,..Default::default()};
    let mut guid=WINTRUST_ACTION_GENERIC_VERIFY_V2;
    let mut publisher=String::new();
    // The provider owns the leaf certificate until WTD_STATEACTION_CLOSE.
    unsafe{
        let result=WinVerifyTrust(HWND(-1isize as _),&mut guid,std::ptr::addr_of_mut!(data).cast());
        if result==0 && !data.hWVTStateData.is_invalid(){
            let prov=WTHelperProvDataFromStateData(data.hWVTStateData);
            if !prov.is_null(){
                if let Some(s)=WTHelperGetProvSignerFromChain(prov,0,false,0).as_ref(){
                    if s.csCertChain>0 && !s.pasCertChain.is_null(){
                        let c=(*s.pasCertChain).pCert;
                        if !c.is_null(){
                            let mut buf=[0u16;512];
                            let n=CertGetNameStringW(c,CERT_NAME_SIMPLE_DISPLAY_TYPE,0,None,Some(&mut buf)) as usize;
                            if (2..=buf.len()).contains(&n){publisher=String::from_utf16_lossy(&buf[..n-1]);}
                        }
                    }
                }
            }
        }
        data.dwStateAction=WTD_STATEACTION_CLOSE;
        WinVerifyTrust(HWND(-1isize as _),&mut guid,std::ptr::addr_of_mut!(data).cast());
        (match result as u32 {0=>"verified",0x800b0100=>"unsigned",_=>"unverified"},publisher)
    }
}
fn inspect(path:&Path,progress:impl Fn(u64,u64)->bool)->io::Result<Value>{
    use std::path::{Component,Prefix};
    if !matches!(path.components().next(),Some(Component::Prefix(p)) if matches!(p.kind(),Prefix::Disk(_)))||!path.is_absolute(){
        return Err(io::ErrorKind::InvalidInput.into())
    }
    let mut f=OpenOptions::new().read(true).share_mode(1).open(path)?;
    let meta=f.metadata()?;
    if !meta.is_file(){return Err(io::ErrorKind::InvalidInput.into())}
    let total=meta.len();
    let name=path.file_name().unwrap_or_default().to_string_lossy();
    let ext=path.extension().unwrap_or_default().to_string_lossy().to_ascii_lowercase();
    let mut buf=vec![0u8;256*1024];
    let mut sha=Sha256::new();
    let mut done=0;
    let mut last=std::time::Instant::now();
    loop {
        let n=f.read(&mut buf)?;
        if n==0{break}
        sha.update(&buf[..n]);done+=n as u64;
        if last.elapsed().as_millis()>=150{
            if !progress(done,total){return Err(io::ErrorKind::Interrupted.into())}
            last=std::time::Instant::now();
        }
    }
    if done!=total || !progress(done,total){return Err(io::ErrorKind::Interrupted.into())}
    let (status,publisher)=if matches!(ext.as_str(),"exe"|"msi"|"msix"|"msixbundle"|"appx"|"appxbundle"|"dll"|"sys"){
        signature(path,&f)
    }else{("na",String::new())};
    let hash=sha.finalize().iter().map(|n|format!("{n:02x}")).collect::<String>();
    Ok(json!({"name":name,"size":total,"hash":hash,"signature":status,"publisher":publisher}))
}
#[derive(Default)]
pub struct Inspector{active:Arc<AtomicU64>,picked:Option<PathBuf>}
impl Inspector{
    pub fn clear(&mut self){self.active.store(0,Ordering::Release);self.picked=None;}
    pub fn command(&mut self,w:&Window,p:Proxy,msg:&Value){
        let key=msg["key"].as_u64().unwrap_or_default();
        if key==0{return}
        if msg["action"]=="cancel"{
            if self.active.load(Ordering::Acquire)==key{self.clear()}
            return
        }
        if msg["action"]=="reveal"{
            if self.active.load(Ordering::Acquire)==key{
                if let Some(path)=&self.picked{
                    let n=wide(path);
                    unsafe{
                        let pidl=ILCreateFromPathW(PCWSTR(n.as_ptr()));
                        if !pidl.is_null(){
                            let result=SHOpenFolderAndSelectItems(pidl,None,0);
                            ILFree(Some(pidl));
                            if result.is_ok(){return}
                        }
                    }
                }
                send(&p,json!({"op":"file38Result","key":key,"status":"missing"}));
            }
            return
        }
        if msg["action"]!="pick"{return}
        self.clear();
        let Some(path)=pick(w.hwnd()) else{send(&p,json!({"op":"file38Result","key":key,"status":"cancel"}));return};
        self.picked=Some(path.clone());
        self.active.store(key,Ordering::Release);
        let token=self.active.clone();
        std::thread::spawn(move||{
            let report=inspect(&path,|done,total|{
                if token.load(Ordering::Acquire)!=key{return false}
                send(&p,json!({"op":"file38Result","key":key,"status":"progress","done":done,"size":total}));
                true
            });
            if token.load(Ordering::Acquire)==key{
                send(&p,json!({"op":"file38Result","key":key,"status":if report.is_ok(){"ready"}else{"error"},"file":report.ok()}));
            }
        });
    }
}
#[cfg(test)]
mod tests{
    use super::*;
    #[test]fn local_only(){
        for n in [r"\\example.org\share\file",r"\\.\pipe\file",r"foo.exe"]{assert!(inspect(Path::new(n),|_,_|true).is_err());}
    }
    #[test]fn hash_over_64_mib_and_cancel(){
        use std::io::Write;
        let path=std::env::temp_dir().join(format!("vanta38-{}.dat",std::process::id()));
        let mut f=std::fs::File::create_new(&path).unwrap();
        let chunk=vec![9u8;1024*1024];
        let mut h=Sha256::new();
        for _ in 0..65{f.write_all(&chunk).unwrap();h.update(&chunk)}
        drop(f);
        let report=inspect(&path,|_,_|true).unwrap();
        let cancelled=inspect(&path,|_,_|false).unwrap_err();
        std::fs::remove_file(path).unwrap();
        assert_eq!(report["hash"],h.finalize().iter().map(|n|format!("{n:02x}")).collect::<String>());
        assert_eq!(cancelled.kind(),io::ErrorKind::Interrupted);
    }
    #[test]fn unsigned_test_runner(){
        let r=inspect(&std::env::current_exe().unwrap(),|_,_|true).unwrap();
        assert_eq!(r["signature"],"unsigned");assert_eq!(r["publisher"],"");
    }
}
