use super::*;
use base64::{engine::general_purpose::STANDARD, Engine};
use std::time::{SystemTime, UNIX_EPOCH};
use webview2_com::{Microsoft::Web::WebView2::Win32::*, *};
use windows_core::{Interface, HSTRING, PWSTR};

impl evolution::Rules {
    pub fn option(&self, key: &str) -> bool {
        self.sites.borrow()[key] == true
    }
    pub fn focus(&self, url: &str) -> bool {
        let s = self.sites.borrow();
        let now = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_millis() as u64;
        if s["until"].as_u64().unwrap_or_default() <= now {
            return false;
        }
        Url::parse(url).ok().is_some_and(|u| {
            u.host_str().is_some_and(|host| {
                s["hosts"]
                    .as_array()
                    .is_some_and(|a| a.iter().filter_map(Value::as_str).any(|h| domain(host, h)))
            })
        })
    }
    pub fn keep(&self, v: &WebView) -> bool {
        self.has("awake", &v.url().unwrap_or_default())
    }
}
fn domain(name: &str, d: &str) -> bool {
    let h = name.trim_end_matches('.');
    !d.is_empty() && (h == d || h.strip_suffix(d).is_some_and(|s| s.ends_with('.')))
}
pub fn miner(url: &str) -> bool {
    Url::parse(url).is_ok_and(|u| {
        u.host_str().is_some_and(|h| {
            [
                "coinhive.com",
                "coin-hive.com",
                "webminepool.com",
                "cryptoloot.pro",
                "coinimp.com",
                "webmine.pro",
                "minero.cc",
                "crypto-loot.com",
                "authedmine.com",
                "coinhave.com",
                "jsecoin.com",
                "browsermine.com",
                "mineralt.io",
            ]
            .iter()
            .any(|d| domain(h, d))
        })
    })
}
pub fn tracking(v: &WebView, strict: bool) -> windows_core::Result<()> {
    unsafe {
        v.webview()
            .cast::<ICoreWebView2_13>()?
            .Profile()?
            .cast::<ICoreWebView2Profile3>()?
            .SetPreferredTrackingPreventionLevel(if strict {
                COREWEBVIEW2_TRACKING_PREVENTION_LEVEL_STRICT
            } else {
                COREWEBVIEW2_TRACKING_PREVENTION_LEVEL_BALANCED
            })
    }
}
pub fn permission(v: &WebView, m: &Value, p: Proxy) -> windows_core::Result<()> {
    let u = Url::parse(&v.url().unwrap_or_default()).map_err(|_| windows_core::Error::empty())?;
    let origin = u.origin().ascii_serialization();
    if m["origin"] != origin || u.scheme() != "https" {
        return Err(windows_core::Error::empty());
    }
    let kind = match m["kind"].as_str() {
        Some("clipboard") => COREWEBVIEW2_PERMISSION_KIND_CLIPBOARD_READ,
        Some("fonts") => COREWEBVIEW2_PERMISSION_KIND_LOCAL_FONTS,
        Some("camera") => COREWEBVIEW2_PERMISSION_KIND_CAMERA,
        Some("mic") => COREWEBVIEW2_PERMISSION_KIND_MICROPHONE,
        Some("geo") => COREWEBVIEW2_PERMISSION_KIND_GEOLOCATION,
        Some("notifications") => COREWEBVIEW2_PERMISSION_KIND_NOTIFICATIONS,
        _ => return Err(windows_core::Error::empty()),
    };
    let state = match m["state"].as_str() {
        Some("allow") => COREWEBVIEW2_PERMISSION_STATE_ALLOW,
        Some("deny") => COREWEBVIEW2_PERMISSION_STATE_DENY,
        _ => COREWEBVIEW2_PERMISSION_STATE_DEFAULT,
    };
    unsafe {
        v.webview()
            .cast::<ICoreWebView2_13>()?
            .Profile()?
            .cast::<ICoreWebView2Profile4>()?
            .SetPermissionState(
                kind,
                &HSTRING::from(origin),
                state,
                &SetPermissionStateCompletedHandler::create(Box::new(move |hr| {
                    send(
                        &p,
                        json!({"op":if hr.is_ok(){"permissionDone"}else{"error"}}),
                    );
                    Ok(())
                })),
            )
    }
}
pub fn events(c: &ICoreWebView2, id: u64, p: Proxy, rules: evolution::Rules) {
    unsafe {
        let q = p.clone();
        let _=c.add_ProcessFailed(&ProcessFailedEventHandler::create(Box::new(move|_,args|{
 if let Some(a)=args{let mut k=COREWEBVIEW2_PROCESS_FAILED_KIND::default();a.ProcessFailedKind(&mut k)?;
 send(&q,json!({"op":"failed","id":id,"hung":k==COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_UNRESPONSIVE}));}Ok(())
 })),&mut 0);
        if id >= 9000000 {
            return;
        }
        if let Ok(core) = c.cast::<ICoreWebView2_11>() {
            let _=core.add_ContextMenuRequested(&ContextMenuRequestedEventHandler::create(Box::new(move|_,args|{
 if !rules.option("menus"){return Ok(())}if let Some(a)=args{let t=a.ContextMenuTarget()?;let mut edit=windows_core::BOOL(0);t.IsEditable(&mut edit)?;if edit.as_bool(){return Ok(())}
 // WebView2 owns the original response and the native Save image as dialog.
 let mut kind=COREWEBVIEW2_CONTEXT_MENU_TARGET_KIND::default();
 t.Kind(&mut kind)?;
 if kind==COREWEBVIEW2_CONTEXT_MENU_TARGET_KIND_IMAGE {return Ok(())}
 let mut uri=PWSTR::null();let mut sel=PWSTR::null();let mut point=Default::default();
 let _=a.Location(&mut point);let _=t.LinkUri(&mut uri);let _=t.SelectionText(&mut sel);
 let link=if uri.is_null(){String::new()}else{take_pwstr(uri)};
 let text=if sel.is_null(){String::new()}else{take_pwstr(sel)};
 if !text.is_empty(){return Ok(())}
 a.SetHandled(true)?;send(&p,json!({"op":"webMenu","id":id,"x":point.x,"y":point.y,"link":if valid(&link){link}else{String::new()}}));
 }Ok(())
 })),&mut 0);
        }
    }
}
pub fn inspect(tabs: &HashMap<u64, WebView>, p: Proxy, sample:budget41::Sample) {
    let mut groups = HashMap::<u32, (ICoreWebView2Environment13, HashMap<u32, u64>)>::new();
    unsafe {
        for (&id, v) in tabs {
            let mut pid = 0;
            let mut frame = 0;
            let c = v.webview();
            if c.BrowserProcessId(&mut pid).is_err()
                || c.cast::<ICoreWebView2_20>()
                    .and_then(|x| x.FrameId(&mut frame))
                    .is_err()
            {
                continue;
            }
            if let Ok(e) = v.environment().cast::<ICoreWebView2Environment13>() {
                groups
                    .entry(pid)
                    .or_insert_with(|| (e, HashMap::new()))
                    .1
                    .insert(frame, id);
            }
            let mut sleeping = windows_core::BOOL(0);
            let _ = c
                .cast::<ICoreWebView2_3>()
                .and_then(|x| x.IsSuspended(&mut sleeping));
            send(
                &p,
                json!({"op":"status","id":id,"sleeping":sleeping.as_bool()}),
            );
        }
        for (_, (env, frames)) in groups {
            let sample=sample.clone();
            let q = p.clone();
            let _=env.GetProcessExtendedInfos(&GetProcessExtendedInfosCompletedHandler::create(Box::new(move|hr,items|{
 hr?;if let Some(list)=items{let mut n=0;list.Count(&mut n)?;
 for i in 0..n{let item=list.GetValueAtIndex(i)?;let mut pid=0;item.ProcessInfo()?.ProcessId(&mut pid)?;
 let Ok(it)=item.AssociatedFrameInfos().and_then(|l|l.GetIterator())else{continue};
 let mut has=windows_core::BOOL(0);it.HasCurrent(&mut has)?;let mut ids=Vec::new();
 while has.as_bool(){let mut f=0;if it.GetCurrent()?.cast::<ICoreWebView2FrameInfo2>()?.FrameId(&mut f).is_ok(){if let Some(id)=frames.get(&f){ids.push(*id)}}
 it.MoveNext(&mut has)?;}
 if !ids.is_empty(){let limit=sample.renderer(pid as u32,&ids);send(&q,json!({"op":"renderer","limit41":limit,"ids":ids,"pid":pid,"mb":monitor::process_mb(pid as u32),"cpu":monitor::process_cpu(pid as u32)}))}
 }}Ok(())
 })));
        }
    }
}
#[link(name = "kernel32")]
extern "system" {
    fn GetSystemPowerStatus(data: *mut u8) -> i32;
}
pub fn battery() -> bool {
    let mut data = [0u32; 3];
    unsafe { GetSystemPowerStatus(data.as_mut_ptr().cast()) != 0 && data[0] & 255 == 0 }
}
// Recognition runs on an isolated worker, using installed Windows language packs.
pub fn lens(encoded:&str) -> Option<String> {
    use windows::{
        Graphics::Imaging::BitmapDecoder,
        Media::Ocr::OcrEngine,
        Storage::Streams::{DataWriter,InMemoryRandomAccessStream},
        Win32::System::WinRT::{RoInitialize,RoUninitialize,RO_INIT_MULTITHREADED},
    };
    if encoded.len()>16_000_000 { return None; }
    let bytes=STANDARD.decode(encoded).ok()?;
    if !bytes.starts_with(b"\x89PNG\r\n\x1a\n") {return None;}
    struct Runtime;
    impl Drop for Runtime {
        fn drop(&mut self){
            // SAFETY: this guard is local to the same worker as the successful initialization.
            unsafe { RoUninitialize() };
        }
    }
    // SAFETY: a dedicated worker has no prior apartment, and releases it after all WinRT objects.
    unsafe {RoInitialize(RO_INIT_MULTITHREADED).ok()?}
    let _runtime=Runtime;
    let stream=InMemoryRandomAccessStream::new().ok()?;
    let writer=DataWriter::CreateDataWriter(&stream).ok()?;
    writer.WriteBytes(&bytes).ok()?;
    writer.StoreAsync().ok()?.join().ok()?;
    writer.DetachStream().ok()?;
    stream.Seek(0).ok()?;
    let decoder=BitmapDecoder::CreateAsync(&stream).ok()?.join().ok()?;
    let max=OcrEngine::MaxImageDimension().ok()?.min(4096);
    if decoder.PixelWidth().ok()?>max || decoder.PixelHeight().ok()?>max {return None;}
    let bitmap=decoder.GetSoftwareBitmapAsync().ok()?.join().ok()?;
    let engine=OcrEngine::TryCreateFromUserProfileLanguages().ok()?;
    let result=engine.RecognizeAsync(&bitmap).ok()?.join().ok()?;
    Some(result.Text().ok()?.to_string().chars().take(32000).collect())
}
fn pdf(bytes: &str, index: u32) -> Option<Value> {
    use windows::{
        Data::Pdf::PdfDocument,
        Storage::Streams::{DataReader, DataWriter, InMemoryRandomAccessStream},
        Win32::System::WinRT::*,
    };
    unsafe { RoInitialize(RO_INIT_MULTITHREADED).ok()? }
    let raw = STANDARD.decode(bytes).ok()?;
    if !raw.starts_with(b"%PDF-") {
        return None;
    }
    let s = InMemoryRandomAccessStream::new().ok()?;
    let w = DataWriter::CreateDataWriter(&s).ok()?;
    w.WriteBytes(&raw).ok()?;
    w.StoreAsync().ok()?.join().ok()?;
    w.DetachStream().ok()?;
    s.Seek(0).ok()?;
    let doc = PdfDocument::LoadFromStreamAsync(&s).ok()?.join().ok()?;
    let page = doc.GetPage(index).ok()?;
    let out = InMemoryRandomAccessStream::new().ok()?;
    let opt = windows::Data::Pdf::PdfPageRenderOptions::new().ok()?;
    opt.SetDestinationWidth(1080).ok()?;
    page.RenderWithOptionsToStreamAsync(&out, &opt)
        .ok()?
        .join()
        .ok()?;
    let n = out.Size().ok()?;
    if n > 16_000_000 {
        return None;
    }
    out.Seek(0).ok()?;
    let r = DataReader::CreateDataReader(&out).ok()?;
    r.LoadAsync(n as u32).ok()?.join().ok()?;
    let mut buf = vec![0; n as usize];
    r.ReadBytes(&mut buf).ok()?;
    Some(json!({"pages":doc.PageCount().ok()?,"image":STANDARD.encode(buf)}))
}
pub fn render(m: Value, p: Proxy) {
    std::thread::spawn(move || {
        let result = pdf(
            m["bytes"].as_str().unwrap_or(""),
            m["index"].as_u64().unwrap_or(0) as u32,
        );
        send(
            &p,
            json!({"op":"pdfResult","token":m["token"],"result":result}),
        );
    });
}
#[test]
fn limits() {
    let r = evolution::Rules::default();
    r.set(json!({"hosts":["demo.test"],"until":9999999999999u64}));
    assert!(r.focus("https://a.demo.test"));
    assert!(!r.focus("https://notdemo.test"));
    assert!(miner("https://www.coinhive.com/"));
    assert!(!miner("https://example.test/coinhive.com"));
    r.set(json!({"hosts":["demo.test"],"until":1}));
    assert!(!r.focus("https://demo.test"));
}
