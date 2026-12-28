#![windows_subsystem = "windows"]
mod connect15;
mod link;
mod eclipse;
mod genesis;
mod horizon;
mod infinity;
mod phantom;
mod ultimate;
mod motion37;
use wry::WebViewBuilderExtWindows;
mod evolution;
mod features;
mod monitor;
mod workbench;
mod transfer34;
mod origin38;
mod files39;
mod orbit;
mod obsidian;
mod popup;
mod services;
mod updater;
mod vault;
use features::{attach, command, Flag};
use serde_json::{json, Value};
use std::{collections::HashMap, fs, path::PathBuf};
use tao::platform::windows::WindowBuilderExtWindows;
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
    fn GetAsyncKeyState(key: i32) -> i16;
    fn GetForegroundWindow() -> isize;
}

fn context_for(pair: &mut (std::path::PathBuf, Option<WebContext>)) -> &mut WebContext {
    let (path, context) = pair;
    context.get_or_insert_with(|| WebContext::new(Some(path.clone())))
}
fn hover_allowed(source: &str, link: &str) -> bool {
    let (Ok(from), Ok(to)) = (Url::parse(source), Url::parse(link)) else { return false };
    from.scheme()=="https" && valid(link) && from.origin()==to.origin()
        && (from.path()!=to.path() || from.query()!=to.query())
}
#[test]
fn same_origin_preview_only() {
    assert!(hover_allowed("https://a.com/start","https://a.com/news"));
    for s in ["https://a.com/#here","http://a.com/news","https://b.com","https://x@a.com/news","https://a.com:400/news","file:///local"] {
        assert!(!hover_allowed("https://a.com/",s));
    }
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
fn shortcuts(w: &WebView, p: Proxy, page: bool,source:u64) -> windows_core::Result<()> {
    unsafe {
        w.controller().add_AcceleratorKeyPressed(
            &AcceleratorKeyPressedEventHandler::create(Box::new(move |_, arg| {
                if let Some(a) = arg {
                    let mut key = 0;
                    let mut kind = Default::default();
                    a.VirtualKey(&mut key)?;
                    a.KeyEventKind(&mut kind)?;
                    if kind.0 == 0
                        && (!matches!(key, 190 | 65) || GetKeyState(16) < 0)
                        && (!matches!(key, 187 | 189 | 48 | 96 | 107 | 109) || page)
                        && (key == 122
                            || (GetKeyState(17) < 0
                                && GetKeyState(18) >= 0
                                && matches!(
                                    key,
                                    32 | 65
                                        | 70
                                        | 187
                                        | 189
                                        | 48
                                        | 96
                                        | 107
                                        | 109
                                        | 190
                                        | 71
                                        | 74
                                        | 84
                                        | 87
                                        | 76
                                        | 68
                                        | 72
                                        | 82
                                        | 75
                                        | 9
                                        | 49..=57
                                )))
                    {
                        a.SetHandled(true)?;
                        send(&p, json!({"op":"key","id":source,"key":key,"shift":GetKeyState(16)<0}));
                    }
                }
                Ok(())
            })),
            &mut 0,
        )?;
    }
    Ok(())
}
fn swatch36(signal:&str,private:bool)->Option<&str> {
    let v=signal.strip_prefix("tone36:")?;
    (!private && (v.is_empty() || (v.len()==6 && v.bytes().all(|b|b.is_ascii_hexdigit())))).then_some(v)
}
#[test]
fn swatches_are_scoped_and_plain_hex_only() {
    assert_eq!(swatch36("tone36:afB921",false),Some("afB921"));
    assert_eq!(swatch36("tone36:",false),Some(""));
    assert_eq!(swatch36("tone36:afB921",true),None);
    for value in ["tone36:12","tone36:zzffgg","tone36:#ffee00","tone36:ffffff;","tone36:calc()","other:abc123"] {
        assert_eq!(swatch36(value,false),None);
    }
}
fn site(
    win: &Window,
    p: Proxy,
    ctx: &mut WebContext,
    id: u64,
    url: &str,
    left: f64,
    private: bool,
    shield: Flag,
    deny: Flag,
    rules: evolution::Rules,
) -> wry::Result<WebView> {
    let (p1, p2, p3, p4) = (p.clone(), p.clone(), p.clone(), p.clone());
    let dl = p.clone();
    let guard = rules.clone();
    let warn = p.clone();
    let activity = p.clone();
    // Site signals belong only to the sending tab. Do not forward
    // untrusted JSON to the shell's privileged IPC dispatcher.
    let flags = std::rc::Rc::new(std::cell::Cell::new(0u8));
    let nav_flags = flags.clone();
    let last_tone=std::cell::Cell::new(None::<std::time::Instant>);
    let builder = WebViewBuilder::new_with_web_context(ctx)
        .with_initialization_script(include_str!("activity.js")
            .replace("/*REFLECT_ENABLED37*/false",if private {"false"} else {"true"})
            .replace("/*READ_COLOR37*/\"\"",include_str!("reflection37.js")))
        .with_ipc_handler(move |req| {
            let signal=req.body().as_str();
            if matches!(signal, "silk-hover"|"silk-leave"|"silk-down"|"silk-up") {
                send(&activity,json!({"op":signal,"id":id}));
                return;
            }
            if signal=="peek-shift" {
                send(&activity,json!({"op":"peekStart","id":id}));
                return;
            }
            if let Some(color)=swatch36(signal,private) {
                if last_tone.get().is_none_or(|t|t.elapsed().as_millis()>=180) {
                    last_tone.set(Some(std::time::Instant::now()));
                    send(&activity,json!({"op":"tone36","id":id,"color":color}));
                }
                return;
            }
            if let Some(lang)=signal.strip_prefix("lang:") {
                if (2..=3).contains(&lang.len()) && lang.bytes().all(|b|b.is_ascii_lowercase()){
                    send(&activity,json!({"op":"language13","id":id,"lang":lang}));
                }
                return;
            }
            let Some(code) = signal.strip_prefix("guard:")
                .and_then(|v| v.parse::<u8>().ok()).filter(|v| *v <= 15)
            else { return };
            if flags.replace(code) != code {
                send(&activity, json!({"op":"activity13","id":id,"flags":code}));
            }
        })
        .with_additional_browser_args("--renderer-process-limit=4");
    let v=if private{builder.with_profile_name(format!("Ghost{id}"))}else{builder}
        .with_incognito(private)
.with_download_started_handler(move|_,_|id!=u64::MAX)
.with_download_completed_handler(move|_,path,ok|{if !private{send(&dl,json!({"op":"file","ok":ok,"name":path.and_then(|x|x.file_name().map(|n|n.to_string_lossy().to_string()))}))}})
        .with_bounds(area(win, left, 106.))
        .with_visible(false)
        .with_focused(false)
        .with_navigation_handler(move|s|{if guard.focus(&s){send(&warn,json!({"op":"focusBlock","id":id}));false}else{valid(&s)}})
        .with_new_window_req_handler(|_, _|NewWindowResponse::Deny)
        .with_document_title_changed_handler(move |title| {
            send(
                &p2,
                json!({"op":"title","id":id,"title":title.chars().take(180).collect::<String>()}),
            )
        })
        .with_on_page_load_handler(move |e, _| {
            if matches!(e,PageLoadEvent::Started) { nav_flags.set(0); }
            send(
                &p3,
                json!({"op":"location","id":id,"busy":matches!(e,PageLoadEvent::Started)}),
            )
        })
        .build_as_child(win)?;
    if private && !features::is_private(&v) {
        return Err(wry::Error::Io(std::io::Error::other(
            "Private profile unavailable",
        )));
    }
    attach(&v, p.clone(), id, shield, deny, rules, private);
    let _ = infinity::attach(&v, id, p.clone());
    let _ = shortcuts(&v, p, true,id);
    unsafe {
        let _=v.webview().add_NewWindowRequested(&webview2_com::NewWindowRequestedEventHandler::create(Box::new(move|sender,args|{
 if let (Some(c),Some(a))=(sender,args){a.SetHandled(true)?;let mut uri=windows_core::PWSTR::null();a.Uri(&mut uri)?;let url=webview2_com::take_pwstr(uri);
 if valid(&url){let mut user=windows_core::BOOL(0);a.IsUserInitiated(&mut user)?;let mut src=windows_core::PWSTR::null();c.Source(&mut src)?;
 let origin=Url::parse(&webview2_com::take_pwstr(src)).ok().map(|u|u.origin().ascii_serialization());
 send(&p1,json!({"op":"popup","url":url,"id":id,"user":user.as_bool(),"origin":origin}));}}
 Ok(())
 })),&mut 0);
        let _ = v.webview().add_SourceChanged(
            &SourceChangedEventHandler::create(Box::new(move |_, _| {
                send(&p4, json!({"op":"location","id":id}));
                Ok(())
            })),
            &mut 0,
        );
    }
    v.load_url(url)?;
    Ok(v)
}
fn set_volume(v: &WebView, x: f64) {
    let _ = v.evaluate_script(&format!(
        "document.querySelectorAll('audio,video').forEach(m=>m.volume={})",
        x.clamp(0., 1.)
    ));
}
fn finish(file: &PathBuf) {
    if let Ok(bytes) = fs::read(file) {
        if let Ok(mut d) = serde_json::from_slice::<Value>(&bytes) {
            if d["clear"] == true {
                d["log"] = json!([]);
                let _ = genesis::replace_file(file, &d);
            }
        }
    }
}
mod upgrade;
mod recovery40;
mod budget41;
mod phantom14;
fn load_profile(settings: &std::path::Path, recovery: &std::path::Path) -> (Option<Value>,Option<Value>) {
    let read = |file: &std::path::Path| fs::read(file).ok().and_then(|b| serde_json::from_slice::<Value>(&b).ok());
    (read(settings), read(recovery))
}
fn profile_slot22(arg: Option<&str>) -> u8 {
    match arg {
        Some("--profile=1") => 1,
        Some("--profile=2") => 2,
        Some("--profile=3") => 3,
        _ => 0,
    }
}
#[test]
fn only_known_profiles() {
    assert_eq!(profile_slot22(Some("--profile=2")),2);
    for a in ["--profile=4","--profile=../","--safe-mode","https://example.org"] {
        assert_eq!(profile_slot22(Some(a)),0);
    }
}
fn main() {
    let launched=std::time::Instant::now();
    let mut measured=false;
    let safe = std::env::args_os().nth(1).is_some_and(|v|v=="--safe-mode");
    // Local preview builds must never migrate the installed browser's profile.
    let preview = option_env!("VANTA_PREVIEW");
    let profile = match (preview, safe) {
        (Some("hyperglass"), false) => "VantaBrowser-Light-Preview",
        (Some("hyperglass"), true) => "VantaBrowser-Light-Preview-Safe",
        (Some("lumen"), false) => "VantaBrowser-LumenRC",
        (Some("lumen"), true) => "VantaBrowser-LumenRC-Safe",
        (Some("1"), false) => "VantaBrowser-ContinuumPreview",
        (Some("1"), true) => "VantaBrowser-ContinuumPreview-Safe",
        (_, true) => "VantaBrowser-Safe",
        (_, false) => "VantaBrowser",
    };
    let slot = profile_slot22(std::env::args_os().nth(1).as_deref().and_then(|v| v.to_str()));
    let base = PathBuf::from(std::env::var_os("LOCALAPPDATA").unwrap());
    let profile_dir = move |n: u8| recovery40::folder(&base,profile,n);
    let root = profile_dir(slot);
    let reserve = move |n| recovery40::reserve(&profile_dir(n));
    let _reservation = if slot != 0 {
        match reserve(slot) {Ok(file) => Some(file), Err(_) => return}
    } else {None};
    fs::create_dir_all(&root).expect("Vanta profile");
    let settings = root.join("library.json");
    let direct_dir=root.join("Direct34");
    let mut inspector38=origin38::Inspector::default();
    let mut files39=files39::Panels::default();
    let mut direct=None;
    // Parse the profile while Windows initializes the first WebView.
    let initial_settings = settings.clone();
    let initial_recovery = root.join("recovery.json");
    let mut initial = Some(std::thread::spawn(move || {
        let loaded = load_profile(&initial_settings, &initial_recovery);
        let version = if preview==Some("hyperglass"){"3.1.0-light.1"}else{env!("CARGO_PKG_VERSION")};
        if !safe && loaded.0.as_ref().is_some_and(|db| {
            db["clear"] != true && db["seenBuild"].as_str().is_some_and(|v| v != version)
        }) {
            let prefix = if preview==Some("hyperglass") {"VantaBackups-Light-Preview"} else if preview == Some("lumen") {"VantaBackups-LumenRC"} else {"VantaBackups"};
            let folder = if slot == 0 {String::from(prefix)} else {format!("{prefix}-Profile-{slot}")};
            let profile = initial_settings.parent().unwrap();
            let backups = profile.with_file_name(folder);
            upgrade::snapshot(profile, &backups, version)?;
        }
        Ok::<_,std::io::Error>(loaded)
    }));
    let mut layout_pending=false;
    let ev = EventLoopBuilder::<Value>::with_user_event().build();
    let win = WindowBuilder::new()
        .with_title(if safe {"VANTA · Safe Mode"}else if preview==Some("hyperglass") {"VANTA 3.1 · Light"}else if preview==Some("lumen") {"VANTA · Lumen 2.0.0 RC"}else{"VANTA · Lumen"})
        .with_decorations(false)
        .with_undecorated_shadow(true)
        .with_transparent(preview==Some("hyperglass") && !safe)
        // A redirected WebView2 child can composite on white instead of DWM glass.
        .with_no_redirection_bitmap(preview==Some("hyperglass") && !safe)
        .with_theme(Some(Theme::Dark))
        .with_inner_size(tao::dpi::LogicalSize::new(1250., 810.))
        .with_min_inner_size(tao::dpi::LogicalSize::new(860., 580.))
        .build(&ev)
        .unwrap();
    let p = ev.create_proxy();
    let reduced_monitor = std::sync::Arc::new(std::sync::atomic::AtomicBool::new(false));
    let mut live_monitor=false;
    services::monitor(p.clone(),reduced_monitor.clone());
    let ps = p.clone();
    let mut local = WebContext::new(Some(root.join("Interface")));
    // A blank startup only needs the shell. Create each browsing context
    // on its first navigation and retain it for the life of its WebViews.
    let mut profiles = ["Web", "Work", "Games", "Private"]
        .map(|dir| (root.join(dir), None::<WebContext>));
    let rules = evolution::Rules::default();
    let mut full = false;
    let mut detached=HashMap::<u64,Window>::new();
    let mut motion37=motion37::Motion::default();
    let mut last_page37=0;
    let mut link_state=None::<bool>;
    let mut hud: Option<ultimate::Hud> = None;
    let mut protected = std::collections::HashSet::<u64>::new();
    let mut low_memory = false;
    let budget41=budget41::Budget::default();
    let mut target41=0u32;
    let mut render_guard41=std::collections::HashSet::<u64>::new();
    let mut mini: Option<phantom::Mini> = None;
    let mut mini_ru = false;
    let mut mini_hide = false;
    let mut mini_hotkey=phantom::Hotkey::default();
    let mut peek_enabled=false;
    let mut hover_enabled = false;
    let mut hover_seq: u64 = 0;
    let mut hover_open = false;
    let mut next_peek=None::<std::time::Instant>;

    let shield: Flag = Default::default();
    let deny: Flag = Default::default();
    let mut grid = obsidian::Grid::default();
    let mut floating: Option<obsidian::Float> = None;
    let audio = monitor::audio(p.clone());
    let mut epoch = 0u64;
    let mut preserve_recovery = false;
    let mut damaged40 = false;
    let mut unlocked = false;
    let mut verifying = false;
    let mut lock = false;
    let mut connect15 = None;
    let mut peek: Option<WebView> = None;
    let mut seen_link = String::new();

    let recovery = root.join("recovery.json");
    let writer = genesis::Writer::start(settings.clone(), recovery.clone(), p.clone());
    let mut visible = std::collections::HashSet::<u64>::new();

    let mut sleep = false;
    // Do not touch the renderer on every warm switch. Remember individual
    // sleepers too, even if a preference changes before the tab is shown.
    let mut pending_wake = std::collections::HashSet::<u64>::new();
    let first = std::cell::Cell::new(true);
    let ui = WebViewBuilder::new_with_web_context(&mut local)
        .with_bounds(area(&win, 0., 0.))
        .with_transparent(true)
        .with_custom_protocol("vanta".into(), |_, request| {
            if let Some((mime, bytes)) = orbit::asset(request.uri().path()) {
                return wry::http::Response::builder()
                    .header("Content-Type", mime)
                    .header("Cache-Control", "private, max-age=86400")
                    .body(std::borrow::Cow::Borrowed(bytes)).unwrap();
            }
            wry::http::Response::builder()
                .header("Content-Type", "text/html; charset=utf-8")
                .body(std::borrow::Cow::Borrowed(
                    &include_bytes!("../ui.html")[..],
                ))
                .unwrap()
        })
        .with_https_scheme(true)
        .with_url("vanta://shell/")
        .with_navigation_handler(move |s| {
            first.replace(false) && matches!(s.as_str(), "https://vanta.shell/" | "vanta://shell/")
        })
        .with_new_window_req_handler(|_, _| NewWindowResponse::Deny)
        .with_ipc_handler(move |req| {
            if let Ok(v) = serde_json::from_str::<Value>(req.body()) {
                if v["op"] != "verified" && v["op"] != "init" {
                    send(&ps, v)
                }
            }
        })
        .build_as_child(&win)
        .unwrap();
    let _ = shortcuts(&ui, p.clone(), false,0);
    let mut tabs: HashMap<u64, WebView> = HashMap::new();
    let mut popup = popup::Popup::default();
    let mut active = 0;
    let left = 0.;
    let mut retiring = HashMap::<u64, WebView>::new();
    let mut minimized = false;
    let mut closing = false;
    let updater = updater::Updater::default();
    let mut seq = 0u64;
    let mut retire = move |v: WebView,
                           rules: &evolution::Rules,
                           p: &Proxy,
                           retiring: &mut HashMap<u64, WebView>| {
        if rules.has("wipe", &v.url().unwrap_or_default()) {
            seq += 1;
            let key = seq;
            let _ = v.set_visible(false);
            if evolution::clear_cookies(&v, p.clone(), Some(key)).is_ok() {
                retiring.insert(key, v);
                let proxy = p.clone();
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_millis(2500));
                    send(&proxy, json!({"op":"wiped","key":key,"ok":false}));
                });
            } else {
                send(p, json!({"op":"error"}));
            }
        }
    };
    let mut switching = false;
    ev.run(move |e, target, flow| {
        reduced_monitor.store(minimized && !live_monitor && hud.is_none() && mini.is_none(),std::sync::atomic::Ordering::Relaxed);
        *flow = ControlFlow::Wait;
        if let Some(deadline)=next_peek {
            if deadline<=std::time::Instant::now(){
                next_peek=None;
                send(&p,json!({"op":"peekStart","id":active}));
            }else{
                *flow=ControlFlow::WaitUntil(deadline);
            }
        }
        // Poll only during a switch. Focus may move to another WebView between
        // keydown and release, so a DOM keyup alone can leave a stuck chooser.
        if switching {
            use tao::platform::windows::WindowExtWindows;
            let cancel = unsafe { GetForegroundWindow()!=win.hwnd() || GetAsyncKeyState(27)<0 };
            if cancel || minimized || lock || unsafe { GetAsyncKeyState(17)>=0 } {
                switching=false;
                notify(&ui,json!({"op":"switchFinish26","cancel":cancel || minimized || lock}));
            } else {
                let soon=std::time::Instant::now()+std::time::Duration::from_millis(12);
                if !matches!(*flow, ControlFlow::WaitUntil(t) if t<soon) { *flow=ControlFlow::WaitUntil(soon); }
            }
        }
        motion37.tick(&detached,flow);
        match e {
Event::WindowEvent{window_id,event,..} if detached.values().any(|w|w.id()==window_id)=>{
 if let Some((&id,w))=detached.iter().find(|(_,w)|w.id()==window_id){
 if let Some(v)=tabs.get(&id){
 match event{
 WindowEvent::CloseRequested=>send(&p,json!({"op":"dockTab","id":id})),
 WindowEvent::Resized(_)|WindowEvent::ScaleFactorChanged{..}=>{let _=v.set_bounds(area(w,0.,0.));},
 _=>{}
 }
 }
 }
}
Event::WindowEvent{window_id,event:WindowEvent::CloseRequested,..} if hud.as_ref().is_some_and(|x|x.window.id()==window_id)=>{hud=None;notify(&ui,json!({"op":"hudState","value":false}));}
Event::WindowEvent{window_id,..} if hud.as_ref().is_some_and(|x|x.window.id()==window_id)=>{}
Event::WindowEvent{window_id,event,..} if mini.as_ref().is_some_and(|x|x.w.id()==window_id)=>{
 if let Some(x)=mini.as_ref(){match event{WindowEvent::CloseRequested=>mini=None,WindowEvent::Resized(_)=>x.resize(),WindowEvent::Focused(false) if x.hide=>x.w.set_visible(false),_=>{}}}
}
            Event::WindowEvent {
                window_id, event, ..
            } if window_id != win.id() => {
                if matches!(event, WindowEvent::CloseRequested) {
                    floating = None;
                    notify(&ui, json!({"op":"floatClosed"}));
                    audio.store(false, std::sync::atomic::Ordering::Relaxed);
                }
            }
            Event::WindowEvent {
                event: WindowEvent::CloseRequested,
                ..
            } => send(&p,json!({"op":"exit"})),
            Event::WindowEvent {
                event: WindowEvent::Resized(_) | WindowEvent::ScaleFactorChanged { .. },
                ..
            } => {
                if minimized != win.is_minimized(){
                    minimized = win.is_minimized();
                    notify(&ui,json!({"op":"minimized26","value":minimized}));
                    let _ = ui.set_visible(!minimized);
                    ultimate::priority(&ui,minimized);
                    // Only hide docked content. Detached windows, calls and audio keep running.
                    for k in &visible {
                        if !detached.contains_key(k) {
                            if let Some(v)=tabs.get(k) { let _=v.set_visible(!minimized); }
                        }
                    }
                }
                layout_pending = !minimized;
            }
            Event::MainEventsCleared if layout_pending => {
                layout_pending = false;
                let _ = ui.set_bounds(area(&win, 0., 0.));
                grid.layout(&win, &tabs);
            }
            Event::UserEvent(mut msg) => {
                let id = msg["id"].as_u64().unwrap_or(0);
                let op = msg["op"].as_str().unwrap_or("").to_string();
                if op=="wiped"{
                    if retiring.remove(&msg["key"].as_u64().unwrap_or_default()).is_some() && msg["ok"]!=true && !closing && !lock{notify(&ui,json!({"op":"error"}));}
                    if closing && retiring.is_empty(){*flow=ControlFlow::Exit;}
                    return;
                }
                if closing{return;}
                if op=="exit"{
                    budget41.clear();
                    closing=true;
                    updater.on_exit(msg["restart"]==true);
                    if link_state.is_some(){link::stop()}
                    motion37.clear();
                    for (_,v) in tabs.drain(){retire(v,&rules,&p,&mut retiring);}
                    if retiring.is_empty(){*flow=ControlFlow::Exit;}
                    return;
                }
                if damaged40 {
                    if op=="restore40" {
                        if recovery40::restore(&settings).is_ok() {
                            damaged40=false;
                            send(&p,json!({"op":"ready"}));
                        }else{notify(&ui,json!({"op":"damaged40","available":false,"slot":slot}));}
                    }
                    return;
                }
                if lock
                    && !matches!(
                        op.as_str(),
                        "auth"
                            | "ended"
                            | "paused"
                            | "verified"
                            | "exit"
                            | "min"
                            | "drag"
                            | "stats"
                            | "lock"
                            | "prefs"
                            | "policy"
                            | "filters"
                            | "glass" | "installer" | "updates-result"
                    )
                {
                    return;
                }
                match op.as_str() {
                    "files39" if !safe&&!lock=>files39.command(&win,p.clone(),&msg),
                    "files39Result" if !safe&&!lock=>notify(&ui,msg),
                    "file38" if !safe=>inspector38.command(&win,p.clone(),&msg),
                    "file38Result" if !safe=>notify(&ui,msg),
                    "direct34" if !safe=>direct.get_or_insert_with(||transfer34::Manager::start(direct_dir.clone(),p.clone())).command(msg),
                    "directState" if !safe=>{
                        connect15::finish42(&connect15,&msg);
                        if !msg["request"].is_string(){notify(&ui,msg)}
                    }
                    "prismAdd" if !safe=>workbench::dispatch(p.clone(),msg),
                    "prismResult"=>{
                        connect15::finish42(&connect15,&msg);
                        if !msg["request"].is_string(){notify(&ui,msg)}
                    }
                    "addressPopup" => {
                        if let Ok(rect) = serde_json::from_value::<[i32;5]>(msg["rect"].take()) {
                            popup.update(&tabs, &grid.ids, rect);
                        } else {
                            popup.clear(&tabs);
                        }
                    }
                    "lock" => {
                        budget41.clear();target41=0;
                        popup.clear(&tabs);
                        features::clear_finished();
                        epoch += 1;
                        unlocked = false;
                        if link_state.take().is_some(){link::stop()}
                        for (key,w) in &detached{w.set_visible(false);if let Some(v)=tabs.get(key){ultimate::dock(&win,v);}}
                        motion37.clear();detached.clear();
                        connect15 = None;lock = true;inspector38.clear();files39.clear();mini_hotkey.change(0,p.clone());mini=None;hud=None;notify(&ui,json!({"op":"hudState","value":false}));
                        visible.clear();
                        floating = None;
                        peek = None;
                        audio.store(false, std::sync::atomic::Ordering::Relaxed);
                        for v in tabs.values() {
                            let _ = v.set_visible(false);
                        }
                        let _ = ui.focus();
                        notify(&ui, json!({"op":"locked"}))
                    }
                    "auth" => {
                        if !verifying {
                            verifying = true;
                            vault::verify(
                                &win,
                                p.clone(),
                                epoch,
                                if lock {
                                    "unlock".into()
                                } else {
                                    msg["kind"].as_str().unwrap_or("vault").into()
                                },
                            )
                        }
                    }
                    "verified" => {
                        verifying = false;
                        if msg["epoch"] != epoch || msg["ok"] != true {
                            notify(&ui, json!({"op":"denied"}));
                            return;
                        }
                        if msg["kind"] == "unlock" {
                            lock = false;
                            notify(&ui, json!({"op":"unlocked"}))
                        } else if msg["kind"] == "vault" {
                            if let Some(items) = vault::read(&root) {
                                unlocked = true;
                                notify(&ui, json!({"op":"vault","items":items}))
                            } else {
                                notify(&ui, json!({"op":"error"}))
                            }
                        } else {
                            notify(&ui, json!({"op":"authorized","kind":msg["kind"]}))
                        }
                    }
                    "seal" => {
                        unlocked = false;
                        epoch += 1;
                    }
                    "reject16" => {
                        if let Some(v) = tabs.get(&id) {
                            if !features::is_private(v) && v.url().is_ok_and(|s| s.starts_with("https://")) {
                                let _ = v.evaluate_script(r#"(()=>{const e=document.querySelector('#onetrust-reject-all-handler,#CybotCookiebotDialogBodyButtonDecline,#didomi-notice-disagree-button');if(e?.tagName==='BUTTON'&&e.offsetWidth&&e.offsetHeight&&!e.disabled&&!e.form)e.click()})()"#);
                            }
                        }
                    }
                    "fill16" if unlocked => {
                        let Some(v)=tabs.get(&id) else{return};
                        let Some(index)=msg["index"].as_u64() else{return};
                        let Some(entries)=vault::read(&root) else{return};
                        let Some(record)=entries.get(index as usize) else{return};
                        let Some(site)=record["url"].as_str().and_then(|s|url::Url::parse(s).ok()) else{return};
                        if site.scheme()!="https" || !site.username().is_empty() || site.password().is_some() ||
                            !v.url().ok().and_then(|s|url::Url::parse(&s).ok()).is_some_and(|u|u.origin()==site.origin()) {return}
                        let Some(pass)=record["password"].as_str().filter(|s|!s.is_empty()) else{return};
                        let args=json!([site.origin().ascii_serialization(),record["login"],pass]);
                        let script=r#"(([origin,user,pass])=>{
                            if(window!==top || location.origin!==origin || window.origin!==origin)return false;
                            const live=e=>e.offsetWidth&&e.offsetHeight&&!e.disabled&&!e.readOnly;
                            const p=[...document.querySelectorAll('input[type=password]')].find(live);
                            if(!p?.form||p.autocomplete==='new-password'||new URL(p.form.action).origin!==origin)return false;
                            const u=[...p.form.querySelectorAll('input[type=email],input[type=text],input:not([type])')].find(live);
                            p.value=pass;if(u)u.value=user;
                            for(const e of [p,u])e?.dispatchEvent(new Event('input',{bubbles:true}));
                            return true;
                        })(ARGS)"#.replace("ARGS",&args.to_string());
                        let proxy=p.clone();
                        let _=v.evaluate_script_with_callback(&script,move|ok|{
                            send(&proxy,json!({"op":"fill16Done","ok":ok=="true"}));
                        });
                    }
                    "fill16Done"=>notify(&ui,msg),
                    "vaultSave" => {
                        if unlocked {
                            if vault::write(&root, &msg["items"]).is_some() {
                                notify(&ui, json!({"op":"vault","items":msg["items"]}))
                            } else {
                                notify(&ui, json!({"op":"error"}))
                            }
                        }
                    }
                    "recoveryActive" => { if !writer.select(id){notify(&ui,json!({"op":"saveError"}))} }
                    "recovery" => {
                        preserve_recovery=false;
                        if !writer.recovery(msg["items"].take()) {
                            notify(&ui,json!({"op":"saveError"}));
                        }
                    }
                    "saveError"=> notify(&ui,msg),
                    "archive"=>horizon::sync(msg,p.clone()),"snapshotIO"=>notify(&ui,msg),
"audioMeter" => {
                        audio.store(msg["value"] == true, std::sync::atomic::Ordering::Relaxed)
                    }
                    "level" => {
                        if let Some(f) = &floating {
                            let _ = f
                                .view
                                .evaluate_script(&format!("window.level?.({})", msg["level"]));
                        }
                        notify(&ui, msg)
                    }
                    "float" => {
                        floating = obsidian::Float::open(target, p.clone(), msg["data"].clone());
                        if floating.is_none() {
                            notify(&ui, json!({"op":"error"}))
                        }
                    }
                    "floatSync" => {
                        if let Some(f) = &mut floating {
                            f.data = msg["data"].clone();
                            notify(&f.view, f.data.clone())
                        }
                    }
                    "floatingAction" => {
                        if let Some(f) = &floating {
                            match msg["action"].as_str() {
                                Some("drag") => {
                                    let _ = f.window.drag_window();
                                }
                                Some("close") => {
                                    floating = None;
                                    notify(&ui, json!({"op":"floatClosed"}))
                                }
                                Some("ready") => notify(&f.view, f.data.clone()),
                                _ => notify(&ui, msg),
                            }
                        }
                    }
                    "connectionRC"|"paused"|"holdFailed"|"receipt"=>notify(&ui,msg),
                    "forgetRC"=>features::clear_finished(),
                    "revealRC"=>if !features::reveal(msg["key"].as_u64().unwrap_or(0)){notify(&ui,json!({"op":"error"}))},
                    "retryRC"=>if let Some(row)=features::retry(msg["key"].as_u64().unwrap_or(0)){notify(&ui,row)},
                    "cancelDownload"=>if !features::cancel(msg["key"].as_u64().unwrap_or(0)){notify(&ui,json!({"op":"error"}))},
                    "motion37" if !safe && !lock=>motion37.configure(&msg),
                    "place37" if !lock=>{
                        if let Some(w)=detached.get(&id){
                            if let Some(view)=tabs.get(&id){ultimate::keep_edge37(view);}
                            w.set_minimized(false);
                            w.set_maximized(false);
                            motion37.position(id,w,&win,false);
                            w.set_focus();
                        }
                    }
                    "detachTab"=>{budget41.clear();if !detached.contains_key(&id){
                        popup.clear(&tabs);
                        if let Some(v)=tabs.get(&id){
                            let _=command(v,"wake",&msg,p.clone());
                            motion37.forget(id);
                            if let Some(w)=ultimate::detach(target,v,msg["ru"]==true){
                                motion37.position(id,&w,&win,true);
                                w.set_visible(true);
                                w.set_focus();
                                let _=v.focus();
                                grid.forget(id);grid.ids.retain(|&k|k!=id);visible.remove(&id);detached.insert(id,w);
                                notify(&ui,json!({"op":"tabDetached","id":id}));
                            }else{notify(&ui,json!({"op":"error"}))}
                        }
                    }}
                    "dockTab"=>{if detached.contains_key(&id)&&tabs.get(&id).is_some_and(|v|ultimate::dock(&win,v)){
                        motion37.forget(id);detached.remove(&id);win.set_focus();
                        notify(&ui,json!({"op":"tabDocked","id":id}));
                    }}
                    "alphaLink"=>{if msg["enabled"]==true{link_state=Some(msg["boost"]==true)}
                        else if link_state.take().is_some(){link::stop()}}
                    "hudConfig"=>if let Some(x)=&hud{x.configure(&msg);},
                    "hudMedia"=>notify(&ui,msg),
                    "hud"=>{if msg["value"]!=true{hud=None;}else if hud.is_none(){hud=ultimate::Hud::open(target,p.clone());if hud.is_none(){notify(&ui,json!({"op":"error"}));}}
                    notify(&ui,json!({"op":"hudState","value":hud.is_some()}));}
                    "hudDrag"=>if let Some(x)=&hud{let _=x.window.drag_window();},
                    "guardTabs"=>{
                        let next41=if safe{0}else{msg["cap41"].as_u64().and_then(|n|u32::try_from(n).ok()).unwrap_or_default()};
                        let foreground=msg["foreground41"].as_array().into_iter().flatten().filter_map(Value::as_u64).collect();
                        if next41!=target41 || foreground!=render_guard41 {budget41.clear();}
                        target41=next41;render_guard41=foreground;
                        let next:std::collections::HashSet<u64>=msg["ids"].as_array().into_iter().flatten().filter_map(Value::as_u64).collect();
                        let low=msg["low"]==true;
                        for(k,v)in &tabs{
                         if visible.contains(k)||detached.contains_key(k){continue}
                         if next.contains(k)&&!protected.contains(k){let _=command(v,"wake",&msg,p.clone());}
                         else if low!=low_memory||next.contains(k)!=protected.contains(k){
                           if sleep&&!next.contains(k)&&!rules.keep(v){pending_wake.insert(*k);let _=command(v,"sleep",&msg,p.clone());}
                           else{ultimate::priority(v,low&&!next.contains(k)&&!rules.keep(v));}
                         }
                        }
                        if protected!=next{budget41.clear();}
                        protected=next;low_memory=low;
                    }
                    "downloadAction" => {
                        let resume = msg["resume"] == true;
                        if features::download_action(msg["key"].as_u64().unwrap_or(0), resume) {
                            notify(
                                &ui,
                                json!({"op":"paused","key":msg["key"],"paused":!resume}),
                            )
                        } else {
                            notify(&ui, json!({"op":"error"}))
                        }
                    }
                    "monitorMode"=>live_monitor=msg["live"]==true,
                    "peekPrefs"=>{
                        peek_enabled=msg["enabled"]==true;
                        hover_seq = hover_seq.wrapping_add(1);
                        hover_enabled = peek_enabled && msg["hover"]==true;
                        if !peek_enabled || (hover_open && !hover_enabled) {
                            hover_open=false;
                            next_peek=None;
                            peek=None;
                            seen_link.clear();
                        }
                    }
                    "silk-up" | "silk-down" if id==active && !lock && !minimized => {
                        notify(&ui,msg);
                    }
                    "silk-leave" if id==active => {
                        hover_seq = hover_seq.wrapping_add(1);
                        if hover_open {peek=None;seen_link.clear();hover_open=false;}
                    }
                    "silk-hover" if id==active && hover_enabled && !minimized && !lock && peek.is_none() => {
                        use tao::platform::windows::WindowExtWindows;
                        if unsafe { GetForegroundWindow()!=win.hwnd() } { return; }
                        if let Some(v)=tabs.get(&id).filter(|v| !features::is_private(v)) {
                            hover_seq = hover_seq.wrapping_add(1);
                            let seq = hover_seq;
                            let proxy = p.clone();
                            let _ = v.evaluate_script_with_callback(
                                r#"(()=>{let a=document.querySelector('a[href]:hover:not([download])');if(!a)return null;let b=a.getBoundingClientRect();return [a.href,b.left+b.width/2>innerWidth/2]})()"#,
                                move |s| {
                                    if let Ok((link,right))=serde_json::from_str::<(String,bool)>(&s) {
                                        send(&proxy,json!({"op":"peekLink","id":id,"url":link,"hover":seq,"right":right}));
                                    }
                                });
                        }
                    }
                    "peekStart" if id==active => {
                        use tao::platform::windows::WindowExtWindows;
                        if active == 0
                            || !peek_enabled || minimized || lock
                            || unsafe {
                                GetAsyncKeyState(16) >= 0 || GetForegroundWindow() != win.hwnd()
                            }
                        {
                            peek = None;
                            seen_link.clear();
                            next_peek=None;
                        } else {
                            next_peek=Some(std::time::Instant::now()+std::time::Duration::from_millis(170));
                            *flow=ControlFlow::WaitUntil(next_peek.unwrap());
                            if peek.is_some(){return}
                            if let Some(v) = tabs.get(&active) {
                                let proxy = p.clone();
                                let k = active;
                                let _ = v.evaluate_script_with_callback(
                                    "document.querySelector('a[href]:hover')?.href||''",
                                    move |s| {
                                        if let Ok(link) = serde_json::from_str::<String>(&s) {
                                            send(&proxy, json!({"op":"peekLink","id":k,"url":link}));
                                        }
                                    },
                                );
                            }
                        }
                    }
                    "dismissPeek24" => {peek=None;seen_link.clear();next_peek=None;hover_open=false;}
                    "openPeek24" | "peekLink" => {
                        let manual=op=="openPeek24";
                        let s = msg["url"].as_str().unwrap_or("");
                        use tao::platform::windows::WindowExtWindows;
                        let hover = msg["hover"].is_u64();
                        if hover && (!hover_enabled || msg["hover"]!=hover_seq || peek.is_some()
                            || !tabs.get(&active).and_then(|v|v.url().ok()).is_some_and(|url| hover_allowed(&url,s))) {return;}
                        if id == active && (peek_enabled || manual) && !minimized && !lock
                            && valid(s)
                            && (manual || s != seen_link)
                            && (manual && s.starts_with("https://") || !manual && unsafe { GetForegroundWindow()==win.hwnd() && (hover || GetAsyncKeyState(16)<0) })
                        {
                            seen_link = s.into();
                            let peek_space = 3;
                            if let Ok(v) = site(
                                &win,
                                p.clone(),
                                context_for(&mut profiles[peek_space]),
                                u64::MAX,
                                s,
                                0.,
                                peek_space == 3,
                                shield.clone(),
                                std::rc::Rc::new(std::cell::Cell::new(true)),
                                rules.clone(),
                            ) {
                                let sz = win.inner_size().to_logical::<f64>(win.scale_factor());
                                let _ = v.set_bounds(Rect {
                                    position: LogicalPosition::new(sz.width * if !hover {0.19} else if msg["right"]==true {0.025} else {0.57}, 130.).into(),
                                    size: LogicalSize::new(sz.width * if hover {0.405} else {0.62}, (sz.height - 160.).max(60.)).into(),
                                });
                                let _ = v.set_visible(true);
                                if manual {notify(&ui,json!({"op":"peekReady24","id":id,"url":s}));}
                                hover_open = hover;
                                peek = Some(v);
                            }else if manual{notify(&ui,json!({"op":"error"}))}
                        }
                    }
                    "resizeGrid" => {
                        grid.set(&msg);
                        grid.layout(&win, &tabs);
                    }
                    "inspect"=>{
                        if let Some(request)=msg["request"].as_u64(){budget41::network(&tabs,&p,request);}
                        eclipse::inspect(&tabs,p.clone(),budget41.sample());
                    }
                    "timing41" if tabs.contains_key(&id)=>notify(&ui,msg),
                    "status"|"renderer"|"failed"|"webMenu"|"pdfResult"|"permissionDone"|"focusBlock"=>notify(&ui,msg),
                    "renderPdf"=>eclipse::render(msg,p.clone()),
                    "permission"=>if let Some(v)=tabs.get(&id){if eclipse::permission(v,&msg,p.clone()).is_err(){notify(&ui,json!({"op":"error"}))}},
                    "suspend" | "resume" => if let Some(v) = tabs.get(&id) {
                        if op == "resume" {
                            if command(v, "wake", &msg, p.clone()).is_ok() { pending_wake.remove(&id); }
                        } else if !grid.ids.contains(&id) && !protected.contains(&id) && !rules.keep(v) {
                            pending_wake.insert(id);
                            let _ = command(v, "sleep", &msg, p.clone());
                        }
                    },
                    "stats" => {if let Some(request)=link_state{msg["nexus"]=json!(link::exchange(request));}
                        msg["battery"]=json!(eclipse::battery());
                        if target41>0 && !lock {
                            let eligible=tabs.iter().filter_map(|(&k,v)|{
                                (!visible.contains(&k)&&!render_guard41.contains(&k)&&!protected.contains(&k)
                                 && !detached.contains_key(&k)&&!features::is_private(v)&&!rules.keep(v))
                                    .then_some(k)
                            }).collect();
                            budget41.update(target41,eligible);
                            if budget41.target()>0 {eclipse::inspect(&tabs,p.clone(),budget41.sample());}
                        }
                        use tao::platform::windows::WindowExtWindows;
                        msg["active"] = json!(unsafe { GetForegroundWindow() == win.hwnd() });
                        msg["mb"] = json!(monitor::private_mb(
                            std::iter::once(&ui).chain(tabs.values())
                        ));
                        if let Some(x)=&hud{x.update(&msg);}
if let Some(ref x)=mini{let _=x.bar.evaluate_script(&format!("window.metrics?.({})",json!([msg["cpu"],msg["ram"],msg["gpu"]])));}
notify(&ui, msg)
                    }
                    "gestures18" if !lock && id==active => {
                        if let Some(view)=tabs.get(&id){
                            let actions: Vec<_>=msg["actions"].as_array().into_iter().flatten().take(4)
                                .map(|s|match s.as_str(){Some(v @ ("up"|"down"|"back"|"forward"|"reload"))=>v,_=>"off"}).collect();
                            let source=include_str!("gestures18.js").replace("/*directions*/", &json!(actions).to_string());
                            let _=view.evaluate_script(&source);
                        }
                    }
                    "lens18" if !lock => {
                        let proxy=p.clone();
                        std::thread::spawn(move || {
                            let text=msg["image"].as_str().and_then(eclipse::lens);
                            send(&proxy,json!({"op":"lensResult","request":msg["request"],"text":text}));
                        });
                    }
                    "lensResult" if !lock=>notify(&ui,msg),
                    "connect15" if !lock && !closing && (!safe || msg["action"]!="queue42") => {
                        let mut status=connect15::handle(&mut connect15,&msg,&root);
                        if let Some(task)=status.as_object_mut().and_then(|s|s.remove("handoff42")){
                            if task["target"]=="prism" {workbench::dispatch(p.clone(),task)}
                            else {direct.get_or_insert_with(||transfer34::Manager::start(direct_dir.clone(),p.clone())).command(task)}
                        }
                        if !status.is_null(){notify(&ui,status)}
                    }
                    "find14" => if let Some(view)=tabs.get(&id){phantom14::find(view,p.clone(),id,&msg)},
                    "found14" | "mediaError14" | "rules" | "answer" | "cookiesDone" => notify(&ui, msg),
                    "sound" => {
                        if msg["playing"] == true {
                            if let Some(v) = tabs.get(&id) {
                                evolution::query(v, p.clone(), id, "track".into());
                            }
                        }
                        notify(&ui, msg)
                    }
                    "filters" => rules.load(
                        &root,
                        p.clone(),
                        msg["update"] == true,
                        msg["force"] == true,
                    ),
                    "policy"=>{rules.set(msg["sites"].clone());for v in tabs.values(){let _=eclipse::tracking(v,rules.option("strict"));if rules.keep(v){let _=command(v,"wake",&msg,p.clone());}}},
                    "glass" => {
                        let mode = msg["mode"].as_i64().unwrap_or(1).clamp(1, 3) as i32;
                        let applied = if evolution::glass(&win, mode, msg["clear"]==true) { mode } else { 1 };
                        notify(&ui, json!({"op":"windowMaterial","mode":applied}));
                    }
                    "full" => {
                        full = !full;
                        win.set_fullscreen(if full {
                            Some(tao::window::Fullscreen::Borderless(None))
                        } else {
                            None
                        });
                    }
                    "safeModeRC" if !safe => {
                        if std::env::current_exe().and_then(|path|std::process::Command::new(path).arg("--safe-mode").spawn()).is_err(){
                            notify(&ui,json!({"op":"error"}));
                        }
                    }
                    "default" | "snip" => {
                        let exe =
                            PathBuf::from(std::env::var_os("SystemRoot").unwrap()).join("explorer.exe");
                        let _ = std::process::Command::new(exe)
                            .arg(if msg["op"] == "snip" {
                                "ms-screenclip:"
                            } else {
                                "ms-settings:defaultapps"
                            })
                            .spawn();
                    }
                    "print" => {
                        if let Some(v) = tabs.get(&id) {
                            use webview2_com::Microsoft::Web::WebView2::Win32::*;
                            use windows_core::Interface;
                            unsafe {
                                if v.webview()
                                    .cast::<ICoreWebView2_16>()
                                    .and_then(|c| c.ShowPrintUI(COREWEBVIEW2_PRINT_DIALOG_KIND_BROWSER))
                                    .is_err()
                                {
                                    notify(&ui, json!({"op":"error"}))
                                }
                            }
                        }
                    }
                    "cookies" => {
                        if let Some(v) = tabs.get(&id) {
                            if evolution::cookies(v, p.clone()).is_err() {
                                notify(&ui, json!({"op":"error"}))
                            }
                        }
                    }
                    "found"=>notify(&ui,msg),
 "find"=>if let Some(v)=tabs.get(&id){if infinity::search(v,id,p.clone(),&msg).is_err(){notify(&ui,json!({"op":"found","id":id,"error":true}))}},
 "zoom"=>if let Some(v)=tabs.get(&id){if infinity::zoom(v,&msg).is_err(){notify(&ui,json!({"op":"error"}))}},
 "selection" | "reader" | "track" => {
                        if let Some(v) = tabs.get(&id) {
                            evolution::query(v, p.clone(), id, msg["op"].as_str().unwrap().into())
                        }
                    }
                    "read12Result"|"position18"=>notify(&ui,msg),
                    "read12" | "resume12" | "siteStyle" | "share18" | "restore18" => {
                        if let Some(v)=tabs.get(&id){
                            let address=msg["url"].as_str().unwrap_or_default();
                            if !valid(address)||v.url().ok().as_deref()!=Some(address){return;}
                            let expected=msg["url"].to_string();
                            if op=="share18" && !lock {
                                let next=p.clone();
                                let page=address.to_string();
                                let device=msg["device"].as_u64().unwrap_or_default();
                                let code=format!("location.href==={expected} ? [Math.max(0,Math.min(1,scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight))),document.querySelector('video')?.currentTime||0] : null");
                                let _=v.evaluate_script_with_callback(&code,move|s|{
                                    if let Ok([ratio,seconds])=serde_json::from_str::<[f64;2]>(&s){
                                        send(&next,json!({"op":"position18","id":id,"device":device,"address":page,"ratio":ratio,"seconds":seconds}));
                                    }
                                });
                            } else if op=="restore18" && !lock {
                                if let (Some(r),Some(t))=(msg["ratio"].as_f64(),msg["seconds"].as_f64()){
                                    let _=v.evaluate_script(&format!("if(location.href==={expected}){{scrollTo(0,{}*Math.max(0,document.documentElement.scrollHeight-innerHeight));const v=document.querySelector('video');if(v&&{}>0)v.currentTime={}}}",r.clamp(0.,1.),t,t.clamp(0.,604800.)));
                                }
                            } else if op=="read12" {
                                let next=p.clone();
                                let page=address.to_string();
                                let code=format!("location.href==={expected} ? scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight) : -1");
                                let _=v.evaluate_script_with_callback(&code,move|s|{
                                    if let Ok(value)=s.parse::<f64>(){
                                        if (0.0..=1.0).contains(&value){
                                            send(&next,json!({"op":"read12Result","id":id,"address":page,"fraction":value}));
                                        }
                                    }
                                });
                            } else if op=="resume12" {
                                if let Some(value)=msg["value"].as_f64(){
                                    let _=v.evaluate_script(&format!("if(location.href==={expected})scrollTo(0,{}*(document.documentElement.scrollHeight-innerHeight))",value.clamp(0.,1.)));
                                }
                            } else {
                                let css=if msg["flag"]==true {
                                    r#"let s=document.createElement('style');s.id='vanta-theme-12';s.textContent=':root{color-scheme:light!important;filter:invert(.91) hue-rotate(180deg)!important;background:white}img,video,canvas,iframe,svg{filter:invert(1) hue-rotate(180deg)}';document.head?.appendChild(s)"#
                                } else {""};
                                let _=v.evaluate_script(&format!("if(location.href==={expected}){{document.querySelector('style#vanta-theme-12')?.remove();{css}}}"));
                            }
                        }
                    }
                    "preview" => {
                        if let Some(v) = tabs.get(&id) {
                            let _ = features::capture(v, p.clone(), id);
                        }
                    }
                    "folder" => {
                        if let Some(v) = tabs.get(&id) {
                            if features::folder(v, msg["path"].as_str().unwrap_or("")).is_err() {
                                notify(&ui, json!({"op":"error"}))
                            } else {
                                notify(&ui, json!({"op":"saved"}))
                            }
                        }
                    }
                    "progress" | "ended" => {
                        use tao::window::{ProgressBarState, ProgressState};
                        let total = msg["total"].as_i64().unwrap_or(0);
                        let done = msg["done"].as_i64().unwrap_or(0);
                        win.set_progress_bar(ProgressBarState {
                            state: Some(if msg["op"] == "ended" {
                                ProgressState::None
                            } else if total > 0 {
                                ProgressState::Normal
                            } else {
                                ProgressState::Indeterminate
                            }),
                            progress: Some((done as f64 * 100. / total.max(1) as f64).min(100.) as u64),
                            desktop_filename: None,
                        });
                        notify(&ui, msg);
                    }
                    "thumbnail" => notify(&ui, msg),
                    "tasks" => {
                        if let Some(v) = tabs.get(&id) {
                            use windows_core::Interface;
                            unsafe {
                                if let Ok(c)=v.webview().cast::<webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2_6>(){let _=c.OpenTaskManagerWindow();}
                            }
                        }
                    }
                    "nexus" => {
                        let dir = PathBuf::from(std::env::var_os("LOCALAPPDATA").unwrap());
                        let mut found = false;
                        for name in ["Nexus", "Nexus Beyond RC"] {
                            let path = dir.join("Programs").join(name).join("Nexus.exe");
                            if path.is_file() {
                                found = std::process::Command::new(path).spawn().is_ok();
                                break;
                            }
                        }
                        if !found {
                            notify(&ui, json!({"op":"missing"}))
                        }
                    }
                    "update" if !safe && !lock => updater.prepare(p.clone(),msg["tag"].as_str().unwrap_or("").chars().take(32).collect(),msg["beta"]==true),
                    "cancelUpdate" => updater.cancel(),
                    "installer" => notify(&ui, msg),
                    "weather" | "updates" => services::fetch(
                        p.clone(),
                        msg["op"] == "weather",
                        msg["city"].as_str().unwrap_or("").into(),msg["beta"]==true,
                    ),
                    "weather-result" | "updates-result" | "auto" => notify(&ui, msg),
                    "firstPaint13" if !measured => {
                        measured=true;
                        notify(&ui,json!({"op":"startup13","ms":launched.elapsed().as_millis()}));
                    }
                    "tone36"|"language13"|"activity13" => {
                        if tabs.contains_key(&id) { notify(&ui,msg); }
                    }
                    "profile22" if !safe && !lock && slot == 0 => {
                        if let Some(target @ 1..=3) = msg["slot"].as_u64() {
                            let launch = reserve(target as u8).and_then(|file|{
                                drop(file);
                                std::process::Command::new(std::env::current_exe()?)
                                    .arg(format!("--profile={target}"))
                                    .env("VANTA_SILK_NAME",msg["name"].as_str().unwrap_or("").chars().filter(|c| !c.is_control()).take(24).collect::<String>())
                                    .env("VANTA_SILK_AVATAR",msg["avatar"].as_u64().unwrap_or(0).min(5).to_string()).spawn()
                            });
                            if launch.is_err() {notify(&ui,json!({"op":"profileBusy22"}));}
                        }
                    }
                    "ready" => {
                        let (data,recovered) = if let Some(task) = initial.take() {
                            match task.join() {
                                Ok(Ok(loaded)) => loaded,
                                _ => {
                                    preserve_recovery = true;
                                    notify(&ui,json!({"op":"backupError","ru":fs::read_to_string(settings.with_file_name("language.txt")).ok().is_some_and(|s|s.trim()=="ru")}));
                                    return;
                                }
                            }
                        } else {
                            if !writer.flush(){notify(&ui,json!({"op":"saveError"}));}
                            load_profile(&settings,&recovery)
                        };
                        if !safe && !data.as_ref().is_some_and(Value::is_object) && recovery40::broken(&settings) {
                            damaged40 = true;
                            preserve_recovery = true;
                            notify(&ui,json!({"op":"damaged40","available":recovery40::available(&settings),"slot":slot}));
                            return;
                        }
                        preserve_recovery = recovered.is_some();
                        lock = data.as_ref().is_some_and(|v| v["lockStart"] == true);
                        let arg = std::env::args().nth(1).filter(|s| valid(s));
                        notify(
                            &ui,
                            json!({"op":"init","lumenPreview":matches!(preview,Some("lumen"|"hyperglass")),"hyperPreview":preview==Some("hyperglass"),"installed24":updater::supported(),"slot22":slot,"name23":std::env::var("VANTA_SILK_NAME").unwrap_or_default(),"avatar23":std::env::var("VANTA_SILK_AVATAR").unwrap_or_default(),"safe":safe,"setupLang":fs::read_to_string(settings.with_file_name("language.txt")).ok(),"installFinish":fs::read_to_string(settings.with_file_name("finish.txt")).ok(),"data":data,"arg":arg,"recovered":recovered,"locked":lock}),
                        );
                    }
                    "save" => {
                        if !writer.save(msg["data"].take(), msg["replace"]==true) {
                            notify(&ui, json!({"op":"saveError"}))
                        }
                    }
                    "go" => {
                        let s = msg["url"].as_str().unwrap_or("");
                        if rules.focus(s){notify(&ui,json!({"op":"focusBlock","id":id}));return}if !valid(s) || id == 0 {
                            return;
                        }
                        let res = if let Some(v) = tabs.get(&id) {
                            v.load_url(s)
                        } else {
                            {
                                let i = msg["space"].as_u64().unwrap_or(0).min(3) as usize;
                                site(
                                    &win,
                                    p.clone(),
                                    context_for(&mut profiles[i]),
                                    id,
                                    s,
                                    left,
                                    i == 3,
                                    shield.clone(),
                                    deny.clone(),
                                    rules.clone(),
                                )
                            }
                            .map(|w| {
                                grid.forget(id);
                                tabs.insert(id, w);
                            })
                        };
                        if res.is_err() {
                            notify(&ui, json!({"op":"error","id":id}))
                        }
                    }
                    "show" => {
                        hover_seq=hover_seq.wrapping_add(1);hover_open=false;
                        if msg["editing"] != true { popup.clear(&tabs); }
                        peek = None;
                        seen_link.clear();
                        let before:Vec<_> = visible.iter().copied().collect();
                        grid.set(&msg);
                        if grid.ids.iter().any(|k|!visible.contains(k)){budget41.clear();}
                        for k in &grid.ids {
                            if detached.contains_key(k)&&tabs.get(k).is_some_and(|v|ultimate::dock(&win,v)){
                                motion37.forget(*k);detached.remove(k);notify(&ui,json!({"op":"tabDocked","id":k,"quiet":true}));
                            }
                        }
                        active = id;
                        for k in before {
                            if !grid.ids.contains(&k) {
                                visible.remove(&k);
                                if let Some(v) = tabs.get(&k) {
                                    let _ = v.set_visible(false);
                                    if (sleep || low_memory) && !protected.contains(&k) && !rules.keep(v) {
                                        pending_wake.insert(k);
                                        if sleep {let _ = command(v, "sleep", &msg, p.clone());}
                                        else if low_memory{ultimate::priority(v,true);}
                                    }
                                }
                            }
                        }
                        grid.layout(&win, &tabs);
                        for k in &grid.ids {
                            if visible.contains(k) {continue;}
                            if let Some(v) = tabs.get(k) {
                                if (pending_wake.contains(k) || low_memory || sleep)
                                    && command(v, "wake", &msg, p.clone()).is_ok() {
                                    pending_wake.remove(k);
                                }
                                if v.set_visible(!minimized).is_ok(){
                                    visible.insert(*k);
                                    if *k==id && id!=last_page37 && !minimized && !lock && !features::is_private(v) {
                                        motion37.reveal(v);
                                    }
                                }
                            }
                        }
                        if id!=0 {last_page37=id;}
                        // A pointer press has already focused the shell. Calling MoveFocus
                        // again while the mouse is down blurs the input, which sends a
                        // second show message and returns the keyboard to the page.
                        if minimized || msg["editing"] == true { return; }
                        // Switching the shell to a replacement tab must not raise it
                        // over the Flow window the user just opened.
                        if !detached.is_empty() {
                            use tao::platform::windows::WindowExtWindows;
                            let foreground = unsafe { GetForegroundWindow() };
                            if detached.values().any(|w| w.hwnd()==foreground) { return; }
                        }
                        if msg["finding"]!=true && (id > 0 || !grid.ids.is_empty()) {
                            let _ = tabs.get(&id).unwrap_or(&ui).focus();
                        } else {
                            let _ = ui.focus();
                        }
                    }
                    "prefs" => {
                        shield.set(msg["block"] == true);
                        deny.set(msg["deny"] == true);
                        sleep = msg["sleep"] == true;
                        for (k, v) in &tabs {
                            if !grid.ids.contains(k)&&!detached.contains_key(k) {
                                let suspend = sleep && !protected.contains(k) && !rules.keep(v);
                                if suspend { pending_wake.insert(*k); }
                                let _ = command(v, if suspend { "sleep" } else { "wake" }, &msg, p.clone());
                                    if low_memory&&!sleep&&!protected.contains(k)&&!rules.keep(v){ultimate::priority(v,true);}
                            }
                        }
                    }
                    "mute" | "downloads" | "clear" => {
                        if let Some(v) = tabs.get(&id) {
                            if command(v, msg["op"].as_str().unwrap(), &msg, p.clone()).is_err() {
                                notify(&ui, json!({"op":"error"}))
                            }
                        }
                    }
"miniPrefs"=>{
    mini_ru=msg["ru"]==true;mini_hide=msg["hide"]==true;
    if let Some(x)=mini.as_mut(){x.hide=mini_hide;}
    let key=if lock {0}else{msg["key"].as_u64().unwrap_or(0)};
    if !mini_hotkey.change(key,p.clone()){notify(&ui,json!({"op":"shortcutFailed"}))}
}
"miniToggle"=>{if let Some(x)=mini.as_ref(){let show=!x.w.is_visible();x.w.set_visible(show);if show{x.w.set_focus()}}else{mini=phantom::Mini::open(target,p.clone(),mini_ru,mini_hide,rules.clone());if mini.is_none(){notify(&ui,json!({"op":"error"}))}}}
"miniAction"=>if let Some(x)=mini.as_ref(){if msg["data"]["ready"]==true{notify(&ui,json!({"op":"miniReady"}))}else{x.action(&msg["data"])}},
"cinema"=>if let Some(v)=tabs.get(&id){phantom::cinema(v,&msg)},
"speed"=>if let Some(v)=tabs.get(&id){phantom::speed(v,msg["kb"].as_u64().unwrap_or(0))},
"shoot"=>{if !tabs.get(&id).is_some_and(|v|phantom::shoot(v,p.clone(),id,msg["full"]==true,msg["token"].as_u64().unwrap_or(0)).is_ok()){notify(&ui,json!({"op":"frame","id":id,"token":msg["token"]}))}}
"frame"|"sourceResult"|"cinemaState"=>notify(&ui,msg),
"source"=>if let Some(v)=tabs.get(&id){let q=p.clone();let _=v.evaluate_script_with_callback("document.documentElement.outerHTML.slice(0,500000)",move|s|send(&q,json!({"op":"sourceResult","id":id,"text":serde_json::from_str::<String>(&s).unwrap_or_default()})));},
"media" => {
                        if let Some(v) = tabs.get(&id) {
                            if msg["action"]=="cinema"{
                                let next=p.clone();
                                let _=v.evaluate_script_with_callback(include_str!("theater.js"),move|s|{
                                    let state=serde_json::from_str::<i32>(&s).unwrap_or(-1);
                                    send(&next,json!({"op":"cinemaState","id":id,"state":state}));
                                });
                                return;
                            }
                            if let Some(action @ ("prev" | "next")) = msg["action"].as_str()
                            {
                                return obsidian::media(v, action);
                            }
                            if msg["action"]=="pause22" {
                                let _=v.evaluate_script("document.querySelectorAll('audio,video').forEach(m=>{if(!m.paused)m.pause()})");
                            } else if msg["action"]=="volume" {
                                set_volume(v,msg["volume"].as_f64().unwrap_or(1.));
                            } else {
                                phantom14::transport(v,p.clone(),id,&msg);
                            }
                        }
                    }
                    "drag" => {
                        let _ = win.drag_window();
                    }
                    "resize" => {
                        use tao::window::ResizeDirection::*;
                        let _ = win.drag_resize_window(match msg["dir"].as_str() {
                            Some("n") => North,
                            Some("s") => South,
                            Some("e") => East,
                            Some("w") => West,
                            Some("nw") => NorthWest,
                            Some("ne") => NorthEast,
                            Some("sw") => SouthWest,
                            _ => SouthEast,
                        });
                    }
                    "ghost" => {
                        floating = None;
                        notify(&ui, json!({"op":"floatClosed"}));
                        win.set_minimized(true)
                    }
                    "min" => win.set_minimized(true),
                    "max" => win.set_maximized(!win.is_maximized()),

                    "drop" => {
                        motion37.forget(id);visible.remove(&id);
                        protected.remove(&id);
                        grid.forget(id);
                        pending_wake.remove(&id);
                        if let Some(v)=tabs.remove(&id){if detached.contains_key(&id){ultimate::dock(&win,&v);detached.remove(&id);}retire(v,&rules,&p,&mut retiring);}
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
                            if msg["busy"]==false && !minimized && !lock && (visible.contains(&id)||detached.contains_key(&id)) && !features::is_private(v){
                                motion37.reveal(v);
                            }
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
                    "dockSize26" => {
                        let amount=match msg["height"].as_u64(){Some(108)=>108.,Some(5)=>5.,_=>0.};
                        if grid.dock!=amount {grid.dock=amount;grid.layout(&win,&tabs);}
                    }
                    "key" => {
                        if msg["key"]==9 && !lock && !detached.contains_key(&id) { switching=true; }
                        // Ctrl+L / Ctrl+K from a site have no pointer press to focus the
                        // shell. Transfer focus before the DOM handler selects the URL.
                        if grid.ids.contains(&id) && matches!(msg["key"].as_u64(), Some(75 | 76)) {
                            let _ = ui.focus();
                        }
                        notify(&ui, msg);
                    }
                    "favicon" | "file" | "cleared" | "blocked" | "error" | "title"
                    | "popup" => notify(&ui, msg),
                    _ => (),
                }
            }
            Event::LoopDestroyed => {
                if !damaged40 && writer.flush(){
                    if !preserve_recovery {let _=fs::remove_file(&recovery);}
                    finish(&settings)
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
