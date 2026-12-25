use super::*;
use tao::platform::windows::WindowExtWindows;
use webview2_com::CallDevToolsProtocolMethodCompletedHandler as Reply;
use windows_core::HSTRING;
#[link(name = "user32")]
extern "system" {
    fn PostThreadMessageW(id:u32,msg:u32,w:usize,l:isize)->i32;
    fn RegisterHotKey(hwnd: isize, id: i32, mods: u32, key: u32) -> i32;
    fn GetMessageW(msg: *mut usize, hwnd: isize, lo: u32, hi: u32) -> i32;
    fn SetLayeredWindowAttributes(hwnd: isize, color: u32, alpha: u8, flags: u32) -> i32;
    fn GetWindowLongW(hwnd: isize, index: i32) -> i32;
    fn SetWindowLongW(hwnd: isize, index: i32, val: i32) -> i32;
}
#[link(name = "kernel32")]
extern "system" { fn GetCurrentThreadId()->u32; }

#[derive(Default)]
pub struct Hotkey {
    key:u64,
    worker:Option<(u32,std::thread::JoinHandle<()>)>,
}
impl Hotkey {
    pub fn change(&mut self, key:u64, p:Proxy) -> bool {
        let key=if matches!(key,66|77|86) {key} else {0};
        if key==self.key {return true;}
        if let Some((id,worker))=self.worker.take(){
            // The thread owns its queue and registration. Let it exit before rebinding.
            if unsafe{PostThreadMessageW(id,0x12,0,0)}!=0 {let _=worker.join();}
        }
        self.key=0;
        if key==0{return true;}
        let (tx,rx)=std::sync::mpsc::channel();
        let worker=std::thread::spawn(move || unsafe {
            if RegisterHotKey(0,1,0x4003,key as u32)==0{return;}
            if tx.send(GetCurrentThreadId()).is_err(){return;}
            let mut msg=[0usize;12];
            while GetMessageW(msg.as_mut_ptr(),0,0x312,0x312)>0 {
                send(&p,json!({"op":"miniToggle"}));
            }
        });
        if let Ok(id)=rx.recv(){
            self.worker=Some((id,worker)); self.key=key; true
        }else{false}
    }
}
pub struct Mini {
    pub bar: WebView,
    pub page: WebView,
    pub w: Window,
    pub hide: bool,
}
impl Mini {
    pub fn open(
        el: &tao::event_loop::EventLoopWindowTarget<Value>,
        proxy: Proxy,
        ru: bool,
        hide: bool,
        rules: evolution::Rules,
    ) -> Option<Self> {
        let w = WindowBuilder::new()
            .with_title("VANTA Mini")
            .with_theme(Some(Theme::Dark))
            .with_always_on_top(true)
            .with_inner_size(tao::dpi::LogicalSize::new(490., 590.))
            .with_min_inner_size(tao::dpi::LogicalSize::new(390., 300.))
            .build(el)
            .ok()?;
        let first = std::cell::Cell::new(true);
        let bar = WebViewBuilder::new()
            .with_html(include_str!("mini.html").replace("LANGUAGE", if ru { "ru" } else { "en" }))
            .with_navigation_handler(move |s| {
                first.replace(false) && (s == "about:blank" || s.starts_with("data:text/html"))
            })
            .with_new_window_req_handler(|_, _| NewWindowResponse::Deny)
            .with_ipc_handler(move |req| {
                if let Ok(v) = serde_json::from_str::<Value>(req.body()) {
                    send(&proxy, json!({"op":"miniAction","data":v}))
                }
            })
            .build_as_child(&w)
            .ok()?;
        let page = WebViewBuilder::new()
            .with_html(
                include_str!("mini-start.html").replace("BRANDMARK", include_str!("../mark.svg")),
            )
            .with_profile_name("VantaMini")
            .with_incognito(true)
            .with_navigation_handler(move |s| {
                s == "about:blank"
                    || s.starts_with("data:text/html")
                    || valid(&s) && !rules.focus(&s)
            })
            .with_new_window_req_handler(|_, _| NewWindowResponse::Deny)
            .with_download_started_handler(|_, _| false)
            .with_visible(true)
            .build_as_child(&w)
            .ok()?;
        if !features::is_private(&page) {
            return None;
        }
        let mini = Self { w, page, bar, hide };
        mini.resize();
        Some(mini)
    }
    pub fn resize(&self) {
        let mut bar = area(&self.w, 0., 0.);
        bar.size = LogicalSize::new(
            self.w
                .inner_size()
                .to_logical::<f64>(self.w.scale_factor())
                .width,
            113.,
        )
        .into();
        let _ = self.bar.set_bounds(bar);
        let _ = self.page.set_bounds(area(&self.w, 0., 113.));
    }
    pub fn action(&self, v: &Value) {
        if let Some(u) = v["url"].as_str().filter(|s| valid(s)) {
            let _ = self.page.set_visible(true);
            let _ = self.page.load_url(u);
        }
        if let Some(x) = v["alpha"].as_i64() {
            unsafe {
                let h = self.w.hwnd();
                SetWindowLongW(h, -20, GetWindowLongW(h, -20) | 0x80000);
                SetLayeredWindowAttributes(h, 0, x.clamp(105, 255) as u8, 2);
            }
        }
        if let Some(compact) = v["compact"].as_bool() {
            let (w,h) = if compact {(390.,340.)} else {(490.,590.)};
            self.w.set_inner_size(tao::dpi::LogicalSize::new(w,h));
        }
        if v["back"] == true {
            unsafe {
                let _ = self.page.webview().GoBack();
            }
        }
    }
}
pub fn cinema(v: &WebView, m: &Value) {
    let speed = m["speed"].as_f64().unwrap_or(1.).clamp(0.25, 4.);
    let gain = m["gain"].as_f64().unwrap_or(1.).clamp(0., 2.);
    let mode = m["mode"].as_str().unwrap_or("");
    let args = json!([speed, gain, mode, m["bands"]]);
    let _ = v.evaluate_script(&format!(
        "({})({args})",
        include_str!("cinema.js").trim().trim_end_matches(';')
    ));
}
pub fn shoot(v: &WebView, p: Proxy, id: u64, full: bool, token: u64) -> windows_core::Result<()> {
    let c = v.webview();
    let params =
        json!({"format":if full{"png"}else{"jpeg"},"quality":83,"captureBeyondViewport":full});
    unsafe {
        c.CallDevToolsProtocolMethod(
            &HSTRING::from("Page.captureScreenshot"),
            &HSTRING::from(params.to_string()),
            &Reply::create(Box::new(move |hr, s| {
                let data = if hr.is_ok() && s.len() < 64 * 1024 * 1024 {
                    serde_json::from_str::<Value>(&s)
                        .ok()
                        .and_then(|mut v| v.get_mut("data").map(Value::take))
                } else {
                    None
                };
                send(
                    &p,
                    json!({"op":"frame","id":id,"data":data,"full":full,"token":token}),
                );
                Ok(())
            })),
        )
    }
}
pub fn speed(v: &WebView, kb: u64) {
    let param = json!({"offline":false,"latency":0,"downloadThroughput":if kb==0{-1}else{kb.min(100000) as i64*1024},"uploadThroughput":-1});
    unsafe {
        let _ = v.webview().CallDevToolsProtocolMethod(
            &HSTRING::from("Network.emulateNetworkConditions"),
            &HSTRING::from(param.to_string()),
            &Reply::create(Box::new(|_, _| Ok(()))),
        );
    }
}
