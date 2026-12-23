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
            .with_inner_size(LogicalSize::new(330., 76.))
            .with_position(LogicalPosition::new(24., 32.))
            .build(el)
            .ok()?;
        let view = WebViewBuilder::new()
            .with_html(include_str!("hud.html"))
            .with_navigation_handler(|s| s == "about:blank" || s.starts_with("data:text/html"))
            .with_new_window_req_handler(|_, _| NewWindowResponse::Deny)
            .with_ipc_handler(move |req| match req.body().as_str() {
                "drag" => send(&proxy, json!({"op":"hudDrag"})),
                "close" => send(&proxy, json!({"op":"hud","value":false})),
                _ => {}
            })
            .build(&window)
            .ok()?;
        Some(Self { view, window })
    }
    pub fn update(&self, m: &Value) {
        let values = json!([m["cpu"], m["gpu"], m["ram"]]);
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
