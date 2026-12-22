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
pub fn attach(v: &WebView, p: Proxy, id: u64, shield: Flag, deny: Flag, rules: evolution::Rules) {
    unsafe {
        let core = v.webview();
        let env = v.environment();
        let _ = evolution::audio(&core, p.clone(), id);
        let permission = rules.clone();
        downloads(&core, p.clone(), id);
        let ps = p.clone();
        let _ = core.AddWebResourceRequestedFilter(w!("*"), COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL);
        let _ = core.add_WebResourceRequested(
            &WebResourceRequestedEventHandler::create(Box::new(move |sender, args| {
                if shield.get() {
                    if let Some(a) = args {
                        let mut uri = PWSTR::null();
                        a.Request()?.Uri(&mut uri)?;
                        let url = take_pwstr(uri);
                        if blocked(&url) || rules.matches(&url) {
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
                            send(&ps, json!({"op":"blocked","id":id}));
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
                    if deny.get() || permission.has("denySites", &take_pwstr(uri)) {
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
fn downloads(c: &ICoreWebView2, p: Proxy, id: u64) {
    unsafe {
        if let Ok(c) = c.cast::<ICoreWebView2_4>() {
            let _=c.add_DownloadStarting(&DownloadStartingEventHandler::create(Box::new(move|_,args|{
if let Some(a)=args{
let item=a.DownloadOperation()?;
let mut total=0;item.TotalBytesToReceive(&mut total)?;
let mut path=PWSTR::null();a.ResultFilePath(&mut path)?;
let name=std::path::Path::new(&take_pwstr(path)).file_name().unwrap_or_default().to_string_lossy().to_string();
let started=std::time::Instant::now();
let q=p.clone();let last=Cell::new(0u128);
item.add_BytesReceivedChanged(&BytesReceivedChangedEventHandler::create(Box::new(move|sender,_|{
let ms=started.elapsed().as_millis();if ms>last.get()+250{last.set(ms);
if let Some(obj)=sender{let mut done=0;obj.BytesReceived(&mut done)?;
send(&q,json!({"op":"progress","id":id,"name":name,"done":done,"total":total,"speed":(done as f64/started.elapsed().as_secs_f64()) as i64}));}}
Ok(())})),&mut 0)?;
let q=p.clone();item.add_StateChanged(&StateChangedEventHandler::create(Box::new(move|_,_|{send(&q,json!({"op":"ended","id":id}));Ok(())})),&mut 0)?;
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
