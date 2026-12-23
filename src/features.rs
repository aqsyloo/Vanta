use super::*;
use base64::{engine::general_purpose::STANDARD, Engine};
use std::cell::Cell;
use std::rc::Rc;
use webview2_com::{Microsoft::Web::WebView2::Win32::*, *};
use windows_core::{w, Interface, PWSTR};

pub type Flag = Rc<Cell<bool>>;
fn blocked(url: &str) -> bool {
    Url::parse(url).ok().is_some_and(|u| {
        u.host_str().is_some_and(|name| {
            let host = name.trim_end_matches('.');
            [
                "doubleclick.net",
                "googleadservices.com",
                "googlesyndication.com",
                "google-analytics.com",
                "adnxs.com",
                "adsystem.com",
                "amazon-adsystem.com",
                "mc.yandex.ru",
                "an.yandex.ru",
                "ads.yahoo.com",
                "connect.facebook.net",
                "hotjar.com",
                "clarity.ms",
                "adservice.google.com",
                "scorecardresearch.com",
                "taboola.com",
                "outbrain.com",
                "ads.twitter.com",
                "analytics.tiktok.com",
                "adfox.ru",
            ]
            .iter()
            .any(|d| host == *d || host.strip_suffix(d).is_some_and(|s| s.ends_with('.')))
        })
    })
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
        eclipse::events(&core, id, p.clone(), rules.clone());
        let _ = eclipse::tracking(v, rules.option("strict"));
        let _ = evolution::audio(&core, p.clone(), id);
        let permission = rules.clone();
        if id != u64::MAX {
            downloads(&core, p.clone(), id, rules.clone());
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
                        if mining || shield.get() && (blocked(&url) || rules.matches(&url)) {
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
                            send(&ps, json!({"op":"blocked","id":id,"mining":mining}));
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
    assert!(blocked("https://a.doubleclick.net/x"));
    assert!(!blocked("https://notdoubleclick.net"));
    assert!(!blocked("https://example.com/doubleclick.net"))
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
fn downloads(c: &ICoreWebView2, p: Proxy, id: u64, rules: evolution::Rules) {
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
if rules.option("sortDownloads"){
 if let(Some(folder),Some(name))=(original.parent().filter(|x|x.is_absolute()),original.file_name()){
 let category=match original.extension().unwrap_or_default().to_string_lossy().to_ascii_lowercase().as_str(){
 "png"|"jpeg"|"jpg"|"webp"|"gif"=>"Images","mp3"|"mp4"|"webm"|"m4a"|"wav"=>"Media","zip"|"7z"|"rar"=>"Archives","pdf"|"docx"|"txt"|"xlsx"=>"Documents",_=>"Other"};
 let parent=folder.join(category);let dest=parent.join(name);
 if !dest.exists()&&fs::create_dir_all(&parent).is_ok(){let _=a.SetResultFilePath(&windows_core::HSTRING::from(dest.as_os_str()));}
 }}
let name=original.file_name().unwrap_or_default().to_string_lossy().to_string();
let started=std::time::Instant::now();
let q=p.clone();let last=Cell::new((0u128,0i64));
send(&p,json!({"op":"progress","key":key,"id":id,"name":name,"done":0,"total":total,"speed":0}));
item.add_BytesReceivedChanged(&BytesReceivedChangedEventHandler::create(Box::new(move|sender,_|{
let ms=started.elapsed().as_millis();let (time,old)=last.get();if ms>time+350{
if let Some(obj)=sender{let mut done=0;obj.BytesReceived(&mut done)?;last.set((ms,done));
send(&q,json!({"op":"progress","key":key,"id":id,"name":name,"done":done,"total":total,"speed":(done-old)*1000/(ms-time) as i64}));}}
Ok(())})),&mut 0)?;
let q=p.clone();item.add_StateChanged(&StateChangedEventHandler::create(Box::new(move|sender,_|{
if let Some(x)=sender{let mut state=COREWEBVIEW2_DOWNLOAD_STATE_IN_PROGRESS;x.State(&mut state)?;
let mut reason=COREWEBVIEW2_DOWNLOAD_INTERRUPT_REASON::default();
let mut resume=windows_core::BOOL(0);
if state==COREWEBVIEW2_DOWNLOAD_STATE_INTERRUPTED{x.InterruptReason(&mut reason)?;x.CanResume(&mut resume)?;}
if state==COREWEBVIEW2_DOWNLOAD_STATE_IN_PROGRESS||reason==COREWEBVIEW2_DOWNLOAD_INTERRUPT_REASON_USER_PAUSED||resume.as_bool(){send(&q,json!({"op":"paused","key":key,"paused":state!=COREWEBVIEW2_DOWNLOAD_STATE_IN_PROGRESS}));}
else{ITEMS.with(|items|items.borrow_mut().remove(&key));send(&q,json!({"op":"ended","key":key,"id":id,"cancelled":reason==COREWEBVIEW2_DOWNLOAD_INTERRUPT_REASON_USER_CANCELED}));}}
Ok(())})),&mut 0)?;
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
