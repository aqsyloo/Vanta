use super::*;
use base64::{engine::general_purpose::STANDARD, Engine};
use std::cell::Cell;
use std::rc::Rc;
use webview2_com::{Microsoft::Web::WebView2::Win32::*, *};
use windows_core::{w, Interface, PWSTR};

pub type Flag = Rc<Cell<bool>>;
fn category(url: &str) -> &'static str {
    let Ok(url) = Url::parse(url) else {
        return "other";
    };
    let name = url.host_str().unwrap_or("").trim_end_matches('.');
    let matches = |domains: &[&str]| {
        domains
            .iter()
            .any(|d| name == *d || name.strip_suffix(d).is_some_and(|s| s.ends_with('.')))
    };
    if matches(&[
        "google-analytics.com",
        "mc.yandex.ru",
        "connect.facebook.net",
        "hotjar.com",
        "clarity.ms",
        "scorecardresearch.com",
        "analytics.tiktok.com",
        "quantserve.com",
        "moatads.com",
        "bat.bing.com",
        "analytics.pinterest.com",
    ]) {
        "tracking"
    } else if matches(&[
        "doubleclick.net",
        "googleadservices.com",
        "googlesyndication.com",
        "adnxs.com",
        "adsystem.com",
        "amazon-adsystem.com",
        "an.yandex.ru",
        "ads.yahoo.com",
        "adservice.google.com",
        "taboola.com",
        "outbrain.com",
        "ads.twitter.com",
        "adfox.ru",
        "adsrvr.org",
        "criteo.com",
        "criteo.net",
        "pubmatic.com",
        "rubiconproject.com",
        "openx.net",
        "casalemedia.com",
        "smartadserver.com",
        "ads.linkedin.com",
    ]) {
        "ads"
    } else {
        "other"
    }
}
#[test]
fn separates_known_requests() {
    assert_eq!(category("https://a.doubleclick.net/img"), "ads");
    assert_eq!(category("https://hotjar.com./"), "tracking");
    assert_eq!(category("https://nothotjar.com/"), "other");
}
pub fn attach(
    v: &WebView,
    p: Proxy,
    id: u64,
    shield: Flag,
    deny: Flag,
    rules: evolution::Rules,
    private: bool,
) {
    unsafe {
        let core = v.webview();
        let env = v.environment();
        // Keep certificate, authentication, cancellation and HTTP errors in WebView2.
        let network = p.clone();
        let _ = core.add_NavigationCompleted(
            &NavigationCompletedEventHandler::create(Box::new(move |_, args| {
                if let Some(event) = args {
                    let mut status = COREWEBVIEW2_WEB_ERROR_STATUS::default();
                    event.WebErrorStatus(&mut status)?;
                    let kind = match status {
                        COREWEBVIEW2_WEB_ERROR_STATUS_HOST_NAME_NOT_RESOLVED => "dns",
                        COREWEBVIEW2_WEB_ERROR_STATUS_TIMEOUT => "timeout",
                        COREWEBVIEW2_WEB_ERROR_STATUS_CONNECTION_ABORTED
                        | COREWEBVIEW2_WEB_ERROR_STATUS_CONNECTION_RESET
                        | COREWEBVIEW2_WEB_ERROR_STATUS_CANNOT_CONNECT
                        | COREWEBVIEW2_WEB_ERROR_STATUS_DISCONNECTED
                        | COREWEBVIEW2_WEB_ERROR_STATUS_SERVER_UNREACHABLE => "offline",
                        _ => "",
                    };
                    send(
                        &network,
                        json!({"op":"connectionRC","id":id,"kind":kind,"status":status.0}),
                    );
                }
                Ok(())
            })),
            &mut 0,
        );

        eclipse::events(&core, id, p.clone(), rules.clone());
        let _ = eclipse::tracking(v, rules.option("strict"));
        let _ = evolution::audio(&core, p.clone(), id);
        let permission = rules.clone();
        if id != u64::MAX {
            downloads(&core, p.clone(), id, rules.clone(), private);
        }
        let ps = p.clone();
        let _ = core.AddWebResourceRequestedFilter(w!("*"), COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL);
        let _ = core.add_WebResourceRequested(
            &WebResourceRequestedEventHandler::create(Box::new(move |sender, args| {
                if shield.get() || rules.option("miners") {
                    if let Some(a) = args {
                        let mut uri = PWSTR::null();
                        a.Request()?.Uri(&mut uri)?;
                        let url = take_pwstr(uri);
                        let mining = rules.option("miners") && eclipse::miner(&url);
                        let kind = if mining {
                            "mining"
                        } else if shield.get() {
                            category(&url)
                        } else {
                            "other"
                        };
                        if mining || shield.get() && (kind != "other" || rules.matches(&url)) {
                            let mut src = PWSTR::null();
                            if let Some(c) = sender {
                                c.Source(&mut src)?;
                                if rules.has("allow", &take_pwstr(src)) {
                                    return Ok(());
                                }
                            }
                            let response = env.CreateWebResourceResponse(
                                None,
                                403,
                                w!("Blocked"),
                                w!("Content-Length: 0"),
                            )?;
                            a.SetResponse(&response)?;
                            send(
                                &ps,
                                json!({"op":"blocked","id":id,"mining":mining,"category":kind}),
                            );
                        }
                    }
                }
                Ok(())
            })),
            &mut 0,
        );
        let _ = core.add_PermissionRequested(
            &PermissionRequestedEventHandler::create(Box::new(move |_, args| {
                if let Some(a) = args {
                    let mut uri = PWSTR::null();
                    a.Uri(&mut uri)?;
                    let mut kind = Default::default();
                    a.PermissionKind(&mut kind)?;
                    let origin = take_pwstr(uri);
                    // Never auto-grant. Ask the runtime to forget new prompt decisions.
                    if private || permission.option("sessionPermissions")
                        || (permission.option("shortCamera") && matches!(kind, COREWEBVIEW2_PERMISSION_KIND_CAMERA | COREWEBVIEW2_PERMISSION_KIND_MICROPHONE)) {
                        if a.cast::<ICoreWebView2PermissionRequestedEventArgs3>()
                            .and_then(|v| v.SetSavesInProfile(false)).is_err() {
                            a.SetState(COREWEBVIEW2_PERMISSION_STATE_DENY)?;
                            return Ok(());
                        }
                    }
                    if private
                        || (permission.option("gaming")
                            && kind == COREWEBVIEW2_PERMISSION_KIND_NOTIFICATIONS)
                        || deny.get()
                        || permission.has("denySites", &origin)
                    {
                        a.SetState(COREWEBVIEW2_PERMISSION_STATE_DENY)?;
                    }
                }
                Ok(())
            })),
            &mut 0,
        );
        if let Ok(c) = core.cast::<ICoreWebView2_15>() {
            let _=c.add_FaviconChanged(&FaviconChangedEventHandler::create(Box::new(move|sender,_|{
 if let Some(s)=sender{let q=p.clone();s.cast::<ICoreWebView2_15>()?.GetFavicon(COREWEBVIEW2_FAVICON_IMAGE_FORMAT_PNG,&GetFaviconCompletedHandler::create(Box::new(move|hr,stream|{
 hr?;if let Some(st)=stream{let mut buf=vec![0u8;65536];let mut len=0; st.Read(buf.as_mut_ptr().cast(),65536,Some(&mut len)).ok()?;
 if len>0&&len<65536 {send(&q,json!({"op":"favicon","id":id,"data":STANDARD.encode(&buf[..len as usize])}))}}
 Ok(())})))?;} Ok(())})),&mut 0);
        }
    }
}
pub fn command(v: &WebView, op: &str, msg: &Value, p: Proxy) -> windows_core::Result<()> {
    unsafe {
        let c = v.webview();
        if matches!(op, "wake" | "sleep") {
            if let Ok(mem) = c.cast::<ICoreWebView2_19>() {
                let _ = mem.SetMemoryUsageTargetLevel(if op == "wake" {
                    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
                } else {
                    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
                });
            }
        }
        match op {
            "mute" => c
                .cast::<ICoreWebView2_8>()?
                .SetIsMuted(msg["value"] == true),
            "wake" => c.cast::<ICoreWebView2_3>()?.Resume(),
            "sleep" => c
                .cast::<ICoreWebView2_3>()?
                .TrySuspend(&TrySuspendCompletedHandler::create(Box::new(|_, _| Ok(())))),
            "downloads" => c.cast::<ICoreWebView2_9>()?.OpenDefaultDownloadDialog(),
            "clear" => c
                .cast::<ICoreWebView2_13>()?
                .Profile()?
                .cast::<ICoreWebView2Profile2>()?
                .ClearBrowsingDataAll(&ClearBrowsingDataCompletedHandler::create(Box::new(
                    move |hr| {
                        send(&p, json!({"op":if hr.is_ok(){"cleared"}else{"error"}}));
                        Ok(())
                    },
                ))),
            _ => Ok(()),
        }
    }
}
#[test]
fn suffix() {
    assert_eq!(category("https://a.doubleclick.net/x"), "ads");
    assert_eq!(category("https://notdoubleclick.net"), "other");
    assert_eq!(category("https://example.com/doubleclick.net"), "other")
}
thread_local! {static ITEMS:std::cell::RefCell<HashMap<u64,ICoreWebView2DownloadOperation>>=Default::default();}
pub fn cancel(key: u64) -> bool {
    ITEMS.with(|items| {
        let v = items.borrow().get(&key).cloned();
        v.is_some_and(|x| unsafe { x.Cancel().is_ok() })
    })
}
pub fn download_action(key: u64, resume: bool) -> bool {
    ITEMS.with(|items| {
        let v = items.borrow().get(&key).cloned();
        v.is_some_and(|x| unsafe {
            if resume {
                x.Resume().is_ok()
            } else {
                x.Pause().is_ok()
            }
        })
    })
}
struct Record {
    file: PathBuf,
    url: Option<String>,
    id: u64,
}
thread_local! {static FINISHED:std::cell::RefCell<std::collections::BTreeMap<u64,Record>>=Default::default();}
pub fn clear_finished() {
    FINISHED.with(|f| f.borrow_mut().clear())
}
pub fn reveal(key: u64) -> bool {
    FINISHED.with(|f| {
        let rows = f.borrow();
        let Some(row) = rows.get(&key) else {
            return false;
        };
        if !row.file.is_absolute() || !row.file.is_file() {
            return false;
        }
        let Some(root) = std::env::var_os("SystemRoot") else {
            return false;
        };
        std::process::Command::new(PathBuf::from(root).join("explorer.exe"))
            .arg("/select,")
            .arg(&row.file)
            .spawn()
            .is_ok()
    })
}
pub fn retry(key: u64) -> Option<Value> {
    FINISHED.with(|f| {
        let rows = f.borrow();
        let row = rows.get(&key)?;
        Some(json!({"op":"retryLink","key":key,"url":row.url.as_deref()?,"id":row.id}))
    })
}
pub fn folder_name(s: &str) -> bool {
    let v = s.to_ascii_lowercase();
    !s.is_empty()
        && s.trim() == s
        && s.chars().count() <= 48
        && s.chars().all(|c| c.is_alphanumeric() || " _-".contains(c))
        && !matches!(v.as_str(), "con" | "nul" | "aux" | "prn")
        && !((v.starts_with("com") || v.starts_with("lpt"))
            && v.chars()
                .nth(3)
                .is_some_and(|c| c.is_ascii_digit() || "¹²³".contains(c))
            && v.chars().count() == 4)
}
#[test]
fn category_names_are_single_components() {
    for name in [
        "..",
        "C:\\",
        "demo/child",
        "aux",
        "COM2",
        "NUL ",
        "..\\hidden",
        "lpt¹",
    ] {
        assert!(!folder_name(name))
    }
    assert!(folder_name("Игры 2"));
}
fn space_folder(map:&Value, id:u64)->Option<&'static str>{
    match map.get(id.to_string())?.as_str()? {
        "0"=>Some("1"),"1"=>Some("2"),"2"=>Some("3"),_=>None,
    }
}
#[test]
fn download_space_is_a_fixed_folder(){
    let m=json!({"1":"0","2":"2","3":"3","4":"../outside"});
    assert_eq!(space_folder(&m,1),Some("1"));
    assert_eq!(space_folder(&m,2),Some("3"));
    for id in [3,4,5] {assert_eq!(space_folder(&m,id),None)}
}
const DEFAULT_FOLDERS: [&str; 6] = ["Images","Media","Archives","Documents","Apps","Other"];
fn download_group(path: &std::path::Path) -> usize {
    static TYPES: std::sync::OnceLock<Vec<Vec<String>>> = std::sync::OnceLock::new();
    let groups = TYPES.get_or_init(|| serde_json::from_str(include_str!("folders32.json")).expect("download groups"));
    let ext = path.extension().and_then(|v| v.to_str()).unwrap_or_default();
    groups.iter().position(|items| items.iter().any(|e| ext.eq_ignore_ascii_case(e))).unwrap_or(5)
}
fn destination32(path:&std::path::Path, project:Option<&str>, category:Option<&str>)->Option<PathBuf>{
    let mut parent=path.parent().filter(|p|p.is_absolute())?.to_path_buf();
    if let Some(slot)=project {
        if !matches!(slot,"1"|"2"|"3"){return None}
        parent=parent.join("VANTA").join(slot);
    }
    if let Some(dir)=category {
        if !folder_name(dir){return None}
        parent=parent.join(dir);
    }
    Some(parent.join(path.file_name()?))
}
#[test]
fn smart_folders_and_projects_compose(){
    let root=std::env::temp_dir();
    let file=root.join("Alpha.APK");
    assert_eq!(download_group(&file),4);
    for (n,index) in [("a.TIFF",0),("b.M4A",1),("demo.tar.gz",2),("user.CSV",3),("app.ipa",4),(".exe",5),("x.abc",5)]{
        assert_eq!(download_group(&root.join(n)),index);
    }
    let path=|slot,group|destination32(&file,slot,group);
    assert_eq!(path(Some("2"),Some("Бета")),Some(root.join("VANTA/2/Бета/Alpha.APK")));
    assert_eq!(path(None,Some("Apps")),Some(root.join("Apps/Alpha.APK")));
    assert_eq!(path(Some("3"),None),Some(root.join("VANTA/3/Alpha.APK")));
    assert_eq!(path(None,None),Some(file.clone()));
    assert_eq!(path(Some("../"),None),None);
    assert_eq!(path(None,Some("../bad")),None);
    assert_eq!(path(None,Some("NUL")),None);
}
fn downloads(c: &ICoreWebView2, p: Proxy, id: u64, rules: evolution::Rules, private: bool) {
    unsafe {
        if let Ok(c) = c.cast::<ICoreWebView2_4>() {
            let _=c.add_DownloadStarting(&DownloadStartingEventHandler::create(Box::new(move|_,args|{
if let Some(a)=args{
let item=a.DownloadOperation()?;
static NEXT:std::sync::atomic::AtomicU64=std::sync::atomic::AtomicU64::new(1);
let key=NEXT.fetch_add(1,std::sync::atomic::Ordering::Relaxed);
let mut total=0;item.TotalBytesToReceive(&mut total)?;
let mut path=PWSTR::null();a.ResultFilePath(&mut path)?;
let original=PathBuf::from(take_pwstr(path));
let project=if !private {space_folder(&rules.sites.borrow()["projectIds"],id)}else{None};
if rules.option("sortDownloads") || project.is_some() {
 let slot=download_group(&original);
 let category=rules.option("sortDownloads").then(||rules.directory(slot).unwrap_or_else(||DEFAULT_FOLDERS[slot].to_string()));
 if let Some(dest)=destination32(&original,project,category.as_deref()) {
   if !dest.exists() && dest.parent().is_some_and(|parent|fs::create_dir_all(parent).is_ok()) {
     let _=a.SetResultFilePath(&windows_core::HSTRING::from(dest.as_os_str()));
   }
 }
}
let name=original.file_name().unwrap_or_default().to_string_lossy().to_string();
let started=std::time::Instant::now();
let q=p.clone();let last=Cell::new((0u128,0i64));
let rules_on_start=rules.option("holdDownloads");
send(&p,json!({"heldRC":rules_on_start,"op":"progress","key":key,"id":id,"name":name,"done":0,"total":total,"speed":0}));
item.add_BytesReceivedChanged(&BytesReceivedChangedEventHandler::create(Box::new(move|sender,_|{
let ms=started.elapsed().as_millis();let (time,old)=last.get();if ms>time+350{
if let Some(obj)=sender{let mut done=0;obj.BytesReceived(&mut done)?;last.set((ms,done));
send(&q,json!({"op":"progress","key":key,"id":id,"name":name,"done":done,"total":total,"speed":(done-old)*1000/(ms-time) as i64}));}}
Ok(())})),&mut 0)?;
let q=p.clone();let rules=rules.clone();item.add_StateChanged(&StateChangedEventHandler::create(Box::new(move|sender,_|{
if let Some(x)=sender{let mut state=COREWEBVIEW2_DOWNLOAD_STATE_IN_PROGRESS;x.State(&mut state)?;
let mut reason=COREWEBVIEW2_DOWNLOAD_INTERRUPT_REASON::default();
let mut resume=windows_core::BOOL(0);
if state==COREWEBVIEW2_DOWNLOAD_STATE_INTERRUPTED{x.InterruptReason(&mut reason)?;x.CanResume(&mut resume)?;}
if state==COREWEBVIEW2_DOWNLOAD_STATE_IN_PROGRESS||reason==COREWEBVIEW2_DOWNLOAD_INTERRUPT_REASON_USER_PAUSED||resume.as_bool(){send(&q,json!({"op":"paused","key":key,"paused":state!=COREWEBVIEW2_DOWNLOAD_STATE_IN_PROGRESS}));}
else{
let completed=state==COREWEBVIEW2_DOWNLOAD_STATE_COMPLETED;
if !private &&reason!=COREWEBVIEW2_DOWNLOAD_INTERRUPT_REASON_USER_CANCELED && rules.option("receipts"){
 let mut u=PWSTR::null();let mut file=PWSTR::null();
 if x.ResultFilePath(&mut file).is_ok(){
 let path=PathBuf::from(take_pwstr(file));
 let url=if x.Uri(&mut u).is_ok(){Some(take_pwstr(u)).filter(|s|valid(s))}else{None};
 let name=path.file_name().unwrap_or_default().to_string_lossy().to_string();
 let retry=url.is_some();
 FINISHED.with(|f|{let mut items=f.borrow_mut();items.insert(key,Record{file:path,url,id});if items.len()>50{items.pop_first();}});
 send(&q,json!({"op":"receipt","key":key,"id":id,"retry":retry,"complete":completed,"name":name}));
 }}
ITEMS.with(|items|items.borrow_mut().remove(&key));send(&q,json!({"op":"ended","key":key,"id":id,"cancelled":reason==COREWEBVIEW2_DOWNLOAD_INTERRUPT_REASON_USER_CANCELED}));}}
Ok(())})),&mut 0)?;
if rules_on_start && item.Pause().is_err(){send(&p,json!({"op":"holdFailed","key":key}));}
ITEMS.with(|items|items.borrow_mut().insert(key,item));
}Ok(())})),&mut 0);
        }
    }
}
pub fn capture(v: &WebView, p: Proxy, id: u64) -> windows_core::Result<()> {
    unsafe {
        use windows::Win32::{System::Com::STREAM_SEEK_SET, UI::Shell::SHCreateMemStream};
        let Some(stream) = SHCreateMemStream(None) else {
            return Ok(());
        };
        let s = stream.clone();
        v.webview().CapturePreview(COREWEBVIEW2_CAPTURE_PREVIEW_IMAGE_FORMAT_JPEG,&stream,&CapturePreviewCompletedHandler::create(Box::new(move|hr|{
hr?;s.Seek(0,STREAM_SEEK_SET,None)?;
let mut buf=vec![0u8;750000];let mut len=0;s.Read(buf.as_mut_ptr().cast(),750000,Some(&mut len)).ok()?;
if len>0&&len<750000{send(&p,json!({"op":"thumbnail","id":id,"data":STANDARD.encode(&buf[..len as usize])}))}Ok(())
})))
    }
}
pub fn folder(v: &WebView, path: &str) -> windows_core::Result<()> {
    if !std::path::Path::new(path).is_dir() {
        return Err(windows_core::Error::empty());
    }
    unsafe {
        v.webview()
            .cast::<ICoreWebView2_13>()?
            .Profile()?
            .SetDefaultDownloadFolderPath(&windows_core::HSTRING::from(path))
    }
}
pub fn is_private(v: &WebView) -> bool {
    let mut enabled = windows_core::BOOL(0);
    unsafe {
        v.webview()
            .cast::<ICoreWebView2_13>()
            .and_then(|c| c.Profile())
            .and_then(|p| p.IsInPrivateModeEnabled(&mut enabled))
            .is_ok()
            && enabled.as_bool()
    }
}
