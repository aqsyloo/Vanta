use super::*;
use std::{
    collections::HashSet,
    os::windows::process::CommandExt,
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, RwLock,
    },
};
use webview2_com::{Microsoft::Web::WebView2::Win32::*, *};
use windows_core::Interface;
#[derive(Clone, Default)]
pub struct Rules {
    domains: Arc<RwLock<HashSet<String>>>,
    running: Arc<AtomicBool>,
    sites: std::rc::Rc<std::cell::RefCell<Value>>,
}
fn parse(s: &str) -> HashSet<String> {
    s.lines()
        .filter_map(|s| s.strip_prefix("||")?.strip_suffix('^'))
        .filter(|d| {
            d.contains('.')
                && d.len() < 254
                && d.bytes()
                    .all(|b| b.is_ascii_alphanumeric() || b == b'.' || b == b'-')
        })
        .map(str::to_ascii_lowercase)
        .collect()
}
impl Rules {
    pub fn set(&self, v: Value) {
        *self.sites.borrow_mut() = v
    }
    pub fn has(&self, kind: &str, url: &str) -> bool {
        Url::parse(url).is_ok_and(|u| {
            self.sites.borrow()[kind]
                .as_array()
                .is_some_and(|a| a.iter().any(|v| v == &u.origin().ascii_serialization()))
        })
    }
    pub fn matches(&self, url: &str) -> bool {
        let Ok(u) = Url::parse(url) else { return false };
        let Some(mut h) = u.host_str().map(|s| s.trim_end_matches('.')) else {
            return false;
        };
        let Ok(list) = self.domains.read() else {
            return false;
        };
        loop {
            if list.contains(h) {
                return true;
            }
            if let Some((_, tail)) = h.split_once('.') {
                h = tail
            } else {
                return false;
            }
        }
    }
    pub fn load(&self, root: &std::path::Path, p: Proxy, update: bool, force: bool) {
        if self.running.swap(true, Ordering::Relaxed) {
            return;
        }
        let file = root.join("filters.txt");
        let data = self.domains.clone();
        let running = self.running.clone();
        std::thread::spawn(move || {
            let mut list = parse(&fs::read_to_string(&file).unwrap_or_default());
            let stale = file
                .metadata()
                .and_then(|m| m.modified())
                .ok()
                .and_then(|t| t.elapsed().ok())
                .is_none_or(|d| d.as_secs() > 86400);
            let mut failed = false;
            if update && (stale || force) {
                let result=std::process::Command::new(PathBuf::from(std::env::var_os("SystemRoot").unwrap()).join("System32/WindowsPowerShell/v1.0/powershell.exe"))
 .args(["-NoProfile","-NonInteractive","-Command",r#"$ErrorActionPreference='Stop';foreach($n in 'easylist','easyprivacy'){(Invoke-WebRequest -UseBasicParsing -TimeoutSec 20 -Uri ('https://easylist.to/easylist/'+$n+'.txt')).Content | ForEach-Object { if($_ -is [byte[]]){[Text.Encoding]::UTF8.GetString($_)}else{$_} }}"#]).creation_flags(0x08000000).output();
                failed = true;
                if let Ok(o) = result {
                    let next = parse(&String::from_utf8_lossy(&o.stdout));
                    if o.status.success() && next.len() > 1000 {
                        let tmp = file.with_extension("tmp");
                        let raw = next.iter().map(|d| format!("||{d}^\n")).collect::<String>();
                        if fs::write(&tmp, raw)
                            .and_then(|_| fs::rename(tmp, file))
                            .is_ok()
                        {
                            list = next;
                            failed = false;
                        }
                    }
                }
            }
            let count = list.len();
            *data.write().unwrap() = list;
            running.store(false, Ordering::Relaxed);
            send(&p, json!({"op":"rules","count":count,"failed":failed}));
        });
    }
}
pub fn cookies(v: &WebView, p: Proxy) -> windows_core::Result<()> {
    unsafe {
        let mgr = v.webview().cast::<ICoreWebView2_2>()?.CookieManager()?;
        let uri = windows_core::HSTRING::from(v.url().unwrap_or_default());
        let copy = mgr.clone();
        mgr.GetCookies(
            &uri,
            &GetCookiesCompletedHandler::create(Box::new(move |hr, list| {
                let result = (|| -> windows_core::Result<u32> {
                    hr?;
                    let list = list.ok_or_else(windows_core::Error::empty)?;
                    let mut n = 0;
                    list.Count(&mut n)?;
                    for i in 0..n {
                        copy.DeleteCookie(&list.GetValueAtIndex(i)?)?;
                    }
                    Ok(n)
                })();
                send(
                    &p,
                    match result {
                        Ok(n) => json!({"op":"cookiesDone","count":n}),
                        Err(_) => json!({"op":"error"}),
                    },
                );
                Ok(())
            })),
        )
    }
}
pub fn audio(c: &ICoreWebView2, p: Proxy, id: u64) -> windows_core::Result<()> {
    unsafe {
        c.cast::<ICoreWebView2_8>()?
            .add_IsDocumentPlayingAudioChanged(
                &IsDocumentPlayingAudioChangedEventHandler::create(Box::new(move |sender, _| {
                    if let Some(s) = sender {
                        let mut b = windows_core::BOOL(0);
                        s.cast::<ICoreWebView2_8>()?
                            .IsDocumentPlayingAudio(&mut b)?;
                        send(&p, json!({"op":"sound","id":id,"playing":b.as_bool()}));
                    }
                    Ok(())
                })),
                &mut 0,
            )
    }
}
pub fn query(v: &WebView, p: Proxy, id: u64, kind: String) {
    let js = match kind.as_str() {
        "selection" => "String(getSelection()).slice(0,1500)",
        "reader" => {
            r#"(document.querySelector('article, [role=main], main')||document.body).innerText.slice(0,180000)"#
        }
        _ => {
            r#"(()=>{let m=navigator.mediaSession?.metadata,el=document.querySelector('video,audio');let art=m?.artwork?.at(-1)?.src||el?.poster||'';let a=Array.from(document.images).find(x=>x.currentSrc===art&&x.complete)||window.__vantaArt;let png='';try{if(!art||!/^https?:|^data:image\//i.test(art))throw 0;if(a?.src!==art){a=new Image();a.crossOrigin='anonymous';a.referrerPolicy='no-referrer';a.src=art;window.__vantaArt=a}if(!a.complete)throw 0;let c=document.createElement('canvas');c.width=c.height=72;c.getContext('2d').drawImage(a,0,0,72,72);if(a.naturalWidth)png=c.toDataURL()}catch{}return {title:String(m?.title||document.title).slice(0,140),artist:String(m?.artist||'').slice(0,80),png}})()"#
        }
    };
    let _ = v.evaluate_script_with_callback(js, move |s| {
        let data = serde_json::from_str::<Value>(&s).unwrap_or_default();
        send(&p, json!({"op":"answer","kind":kind,"id":id,"data":data}));
    });
}
#[link(name = "dwmapi")]
extern "system" {
    fn DwmSetWindowAttribute(hwnd: isize, a: u32, val: *const i32, size: u32) -> i32;
    fn DwmExtendFrameIntoClientArea(hwnd: isize, m: *const i32) -> i32;
}
pub fn glass(win: &Window, mode: i32) {
    use tao::platform::windows::WindowExtWindows;
    unsafe {
        let h = win.hwnd();
        if DwmSetWindowAttribute(h, 38, &mode, 4) >= 0 {
            DwmExtendFrameIntoClientArea(h, [-1; 4].as_ptr());
        }
    }
}
#[link(name = "kernel32")]
extern "system" {
    fn GlobalMemoryStatusEx(m: *mut u32) -> i32;
    fn GetSystemTimes(i: *mut u64, k: *mut u64, u: *mut u64) -> i32;
}
pub fn stats(prev: &mut (u64, u64)) -> Value {
    let mut mem = [0u32; 16];
    mem[0] = 64;
    let (mut i, mut k, mut u) = (0, 0, 0);
    unsafe {
        GlobalMemoryStatusEx(mem.as_mut_ptr());
        GetSystemTimes(&mut i, &mut k, &mut u);
    }
    let total = k + u;
    let delta = total.saturating_sub(prev.1).max(1);
    let cpu = 100 - (i.saturating_sub(prev.0) * 100 / delta).min(100);
    *prev = (i, total);
    json!({"op":"stats","ram":mem[1],"cpu":cpu})
}
#[test]
fn filters() {
    let r = Rules::default();
    *r.domains.write().unwrap() =
        parse("||tracker.test^\n@@||other.test^\n||wrong.test^$third-party\n||*.test^");
    assert!(r.matches("https://a.tracker.test/"));
    assert!(!r.matches("https://nottracker.test"));
    assert!(!r.matches("https://wrong.test"));
    r.set(json!({"allow":["https://example.org"]}));
    assert!(r.has("allow", "https://example.org/foo"));
    assert!(!r.has("allow", "http://example.org"));
}
