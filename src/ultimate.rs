use super::*;
use webview2_com::Microsoft::Web::WebView2::Win32::*;
use windows_core::Interface;

pub struct Hud {
    pub view: WebView,
    pub window: Window,
}
impl Hud {
    pub fn open(el: &tao::event_loop::EventLoopWindowTarget<Value>, proxy: Proxy) -> Option<Self> {
        let window = WindowBuilder::new()
            .with_title("VANTA HUD")
            .with_theme(Some(Theme::Dark))
            .with_decorations(false)
            .with_always_on_top(true)
            .with_focused(false)
            .with_resizable(false)
            .with_inner_size(LogicalSize::new(444., 68.))
            .with_position(LogicalPosition::new(24., 32.))
            .build(el)
            .ok()?;
        let view = WebViewBuilder::new()
            .with_html(include_str!("hud.html"))
            .with_navigation_handler(|s| s == "about:blank" || s.starts_with("data:text/html"))
            .with_new_window_req_handler(|_, _| NewWindowResponse::Deny)
            .with_ipc_handler(move |req| match req.body().as_str() {
                "media" => send(&proxy, json!({"op":"hudMedia"})),
                "drag" => send(&proxy, json!({"op":"hudDrag"})),
                "close" => send(&proxy, json!({"op":"hud","value":false})),
                _ => {}
            })
            .build(&window)
            .ok()?;
        Some(Self { view, window })
    }
    pub fn configure(&self, m: &Value) {
        use tao::platform::windows::WindowExtWindows;
        let compact = m["compact"] == true;
        let scale = m["scale"].as_f64().unwrap_or(100.).clamp(75., 150.) / 100.;
        let (width, height) = if compact { (310., 42.) } else { (444., 68.) };
        self.window.set_inner_size(LogicalSize::new(width * scale, height * scale));
        let opacity = (m["opacity"].as_f64().unwrap_or(92.).clamp(45., 100.) * 2.55).round() as u8;
        unsafe {
            let h = self.window.hwnd();
            let style = GetWindowLongW(h, -20);
            SetWindowLongW(h, -20, style | 0x80000);
            SetLayeredWindowAttributes(h, 0, opacity, 2);
        }
        let _ = self.view.evaluate_script(&format!(
            "window.session?.({})",
            json!([m["start"], m["music"], m["ru"],m["track"],compact])
        ));
    }
    pub fn update(&self, m: &Value) {
        let values = json!([m["cpu"], m["gpu"], m["ram"], m["network"]]);
        let _ = self
            .view
            .evaluate_script(&format!("window.metrics?.({values})"));
    }
}
pub fn priority(v: &WebView, background: bool) {
    unsafe {
        if let Ok(mem) = v.webview().cast::<ICoreWebView2_19>() {
            let _ = mem.SetMemoryUsageTargetLevel(if background {
                COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
            } else {
                COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
            });
        }
    }
}
#[link(name = "user32")]
extern "system" {
    fn GetWindowLongW(w: isize, k: i32) -> i32;
    fn SetWindowLongW(w: isize, k: i32, v: i32) -> i32;
    fn SetLayeredWindowAttributes(w: isize, key: u32, a: u8, flags: u32) -> i32;
}
pub fn detach(
    el: &tao::event_loop::EventLoopWindowTarget<Value>,
    view: &WebView,
    ru: bool,
) -> Option<Window> {
    use tao::platform::windows::WindowExtWindows;
    let w = WindowBuilder::new()
        .with_title(if ru {
            "VANTA   /   Закройте окно, чтобы вернуть вкладку"
        } else {
            "VANTA   /   Close to return the tab"
        })
        .with_theme(Some(Theme::Dark))
        .with_visible(false)
        .with_min_inner_size(LogicalSize::new(330., 240.))
        .with_inner_size(LogicalSize::new(940., 640.))
        .build(el)
        .ok()?;
    keep_edge37(view);
    view.reparent(w.hwnd()).ok()?;
    let _ = view.set_bounds(area(&w, 0., 0.));
    let _ = view.set_visible(true);
    keep_edge37(view);
    Some(w)
}
pub fn keep_edge37(v: &WebView) {
    let _=v.evaluate_script("window.dispatchEvent(new Event('vanta-flow37'))");
}
pub fn dock(win: &Window, v: &WebView) -> bool {
    keep_edge37(v);
    use tao::platform::windows::WindowExtWindows;
    if v.reparent(win.hwnd()).is_err() {
        return false;
    }
    let _ = v.set_visible(false);
    true
}
