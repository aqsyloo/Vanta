#![windows_subsystem = "windows"]
use serde_json::{json, Value};
use std::{collections::HashMap, fs, path::PathBuf};
use tao::{
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoopBuilder, EventLoopProxy},
    window::{Theme, Window, WindowBuilder},
};
use url::Url;
use webview2_com::{AcceleratorKeyPressedEventHandler, SourceChangedEventHandler};
use wry::{
    dpi::{LogicalPosition, LogicalSize},
    NewWindowResponse, PageLoadEvent, Rect, WebContext, WebView, WebViewBuilder, WebViewExtWindows,
};
type Proxy = EventLoopProxy<Value>;
#[link(name = "user32")]
extern "system" {
    fn GetKeyState(key: i32) -> i16;
}

fn valid(s: &str) -> bool {
    Url::parse(s).is_ok_and(|u| {
        matches!(u.scheme(), "http" | "https")
            && u.host().is_some()
            && u.username().is_empty()
            && u.password().is_none()
    })
}
fn send(p: &Proxy, v: Value) {
    let _ = p.send_event(v);
}
fn notify(ui: &WebView, v: Value) {
    let _ = ui.evaluate_script(&format!("window.receive?.({v})"));
}
fn area(win: &Window, left: f64, top: f64) -> Rect {
    let s = win.inner_size().to_logical::<f64>(win.scale_factor());
    Rect {
        position: LogicalPosition::new(left, top).into(),
        size: LogicalSize::new((s.width - left).max(1.), (s.height - top).max(1.)).into(),
    }
}
fn shortcuts(w: &WebView, p: Proxy) -> windows_core::Result<()> {
    unsafe {
        w.controller().add_AcceleratorKeyPressed(
            &AcceleratorKeyPressedEventHandler::create(Box::new(move |_, arg| {
                if let Some(a) = arg {
                    let mut key = 0;
                    let mut kind = Default::default();
                    a.VirtualKey(&mut key)?;
                    a.KeyEventKind(&mut kind)?;
                    if kind.0 == 0
                        && GetKeyState(17) < 0
                        && GetKeyState(18) >= 0
                        && matches!(key, 84 | 87 | 76 | 68 | 72 | 82 | 75 | 9 | 49..=57)
                    {
                        a.SetHandled(true)?;
                        send(&p, json!({"op":"key","key":key,"shift":GetKeyState(16)<0}));
                    }
                }
                Ok(())
            })),
            &mut 0,
        )?;
    }
    Ok(())
}
fn site(
    win: &Window,
    p: Proxy,
    ctx: &mut WebContext,
    id: u64,
    url: &str,
    left: f64,
) -> wry::Result<WebView> {
    let (p1, p2, p3, p4) = (p.clone(), p.clone(), p.clone(), p.clone());
    let v = WebViewBuilder::new_with_web_context(ctx)
        .with_url(url)
        .with_bounds(area(win, left, 106.))
        .with_visible(false)
        .with_focused(false)
        .with_navigation_handler(|s| valid(&s))
        .with_new_window_req_handler(move |s, _| {
            if valid(&s) {
                send(&p1, json!({"op":"popup","url":s,"id":id}))
            }
            NewWindowResponse::Deny
        })
        .with_document_title_changed_handler(move |title| {
            send(
                &p2,
                json!({"op":"title","id":id,"title":title.chars().take(180).collect::<String>()}),
            )
        })
        .with_on_page_load_handler(move |e, _| {
            send(
                &p3,
                json!({"op":"location","id":id,"busy":matches!(e,PageLoadEvent::Started)}),
            )
        })
        .build_as_child(win)?;
    let _ = shortcuts(&v, p);
    unsafe {
        let _ = v.webview().add_SourceChanged(
            &SourceChangedEventHandler::create(Box::new(move |_, _| {
                send(&p4, json!({"op":"location","id":id}));
                Ok(())
            })),
            &mut 0,
        );
    }
    Ok(v)
}
fn main() {
    let root = PathBuf::from(std::env::var_os("LOCALAPPDATA").unwrap()).join("VantaBrowser");
    fs::create_dir_all(&root).expect("Vanta profile");
    let settings = root.join("library.json");
    let ev = EventLoopBuilder::<Value>::with_user_event().build();
    let win = WindowBuilder::new()
        .with_title("VANTA")
        .with_theme(Some(Theme::Dark))
        .with_inner_size(tao::dpi::LogicalSize::new(1250., 810.))
        .with_min_inner_size(tao::dpi::LogicalSize::new(860., 580.))
        .build(&ev)
        .unwrap();
    let p = ev.create_proxy();
    let ps = p.clone();
    let mut local = WebContext::new(Some(root.join("Interface")));
    let mut web = WebContext::new(Some(root.join("Web")));
    let first = std::cell::Cell::new(true);
    let ui = WebViewBuilder::new_with_web_context(&mut local)
        .with_bounds(area(&win, 0., 0.))
        .with_background_color((14, 15, 22, 255))
        .with_html(include_str!("../ui.html"))
        .with_navigation_handler(move |s| {
            first.replace(false) && (s.starts_with("data:") || s == "about:blank" || s.is_empty())
        })
        .with_new_window_req_handler(|_, _| NewWindowResponse::Deny)
        .with_ipc_handler(move |req| {
            if let Ok(v) = serde_json::from_str::<Value>(req.body()) {
                send(&ps, v)
            }
        })
        .build_as_child(&win)
        .unwrap();
    let _ = shortcuts(&ui, p.clone());
    let mut tabs: HashMap<u64, WebView> = HashMap::new();
    let mut active = 0;
    let left = 0.;
    ev.run(move |e, _, flow| {
        *flow = ControlFlow::Wait;
        match e {
            Event::WindowEvent {
                event: WindowEvent::CloseRequested,
                ..
            } => *flow = ControlFlow::Exit,
            Event::WindowEvent {
                event: WindowEvent::Resized(_) | WindowEvent::ScaleFactorChanged { .. },
                ..
            } => {
                let _ = ui.set_bounds(area(&win, 0., 0.));
                if let Some(v) = tabs.get(&active) {
                    let _ = v.set_bounds(area(&win, left, 106.));
                }
            }
            Event::UserEvent(mut msg) => {
                let id = msg["id"].as_u64().unwrap_or(0);
                match msg["op"].as_str().unwrap_or("") {
                    "ready" => {
                        let data = fs::read(&settings)
                            .ok()
                            .and_then(|b| serde_json::from_slice::<Value>(&b).ok());
                        notify(&ui, json!({"op":"init","data":data}));
                    }
                    "save" => {
                        let tmp = settings.with_extension("tmp");
                        if fs::write(&tmp, msg["data"].to_string())
                            .and_then(|_| fs::rename(tmp, &settings))
                            .is_err()
                        {
                            notify(&ui, json!({"op":"error"}))
                        }
                    }
                    "go" => {
                        let s = msg["url"].as_str().unwrap_or("");
                        if !valid(s) || id == 0 {
                            return;
                        }
                        let res = if let Some(v) = tabs.get(&id) {
                            v.load_url(s)
                        } else {
                            site(&win, p.clone(), &mut web, id, s, left).map(|w| {
                                tabs.insert(id, w);
                            })
                        };
                        if res.is_err() {
                            notify(&ui, json!({"op":"error","id":id}))
                        }
                    }
                    "show" => {
                        if active != id {
                            if let Some(v) = tabs.get(&active) {
                                let _ = v.set_visible(false);
                            }
                        }
                        active = id;
                        if let Some(v) = tabs.get(&id) {
                            let _ = v.set_bounds(area(&win, left, 106.));
                            let _ = v.set_visible(true);
                            let _ = v.focus();
                        } else {
                            let _ = ui.focus();
                        }
                    }
                    "focus" => {
                        let _ = ui.focus();
                        notify(&ui, json!({"op":"select"}));
                    }
                    "drop" => {
                        tabs.remove(&id);
                    }
                    "back" | "forward" | "reload" | "stop" => {
                        if let Some(v) = tabs.get(&id) {
                            unsafe {
                                let c = v.webview();
                                let _ = match msg["op"].as_str() {
                                    Some("back") => c.GoBack(),
                                    Some("forward") => c.GoForward(),
                                    Some("stop") => c.Stop(),
                                    _ => c.Reload(),
                                };
                            }
                        }
                    }
                    "location" => {
                        if let Some(v) = tabs.get(&id) {
                            let mut back = windows_core::BOOL(0);
                            let mut next = back;
                            unsafe {
                                let _ = v.webview().CanGoBack(&mut back);
                                let _ = v.webview().CanGoForward(&mut next);
                            }
                            msg["url"] = json!(v.url().unwrap_or_default());
                            msg["back"] = json!(back.as_bool());
                            msg["next"] = json!(next.as_bool());
                            notify(&ui, msg);
                        }
                    }
                    "key" | "title" | "popup" => notify(&ui, msg),
                    _ => (),
                }
            }
            _ => (),
        }
    })
}
#[test]
fn web_only() {
    for bad in [
        "file:///C:/test",
        "javascript:alert(1)",
        "data:text/html,test",
        "https://name:pw@example.com",
        "about:blank",
        "vanta://new",
    ] {
        assert!(!valid(bad))
    }
    assert!(valid("https://example.com/a"));
    assert!(valid("http://localhost:3000"));
}
