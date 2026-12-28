use super::*;
pub struct Float {
    pub view: WebView,
    pub window: Window,
    pub data: Value,
}
impl Float {
    pub fn open(
        el: &tao::event_loop::EventLoopWindowTarget<Value>,
        proxy: Proxy,
        m: Value,
    ) -> Option<Self> {
        let note = m["note"].is_string();
        let music = m["music"] == true;
        let w = WindowBuilder::new()
            .with_title(if note {
                "VANTA Notes"
            } else if music {
                "VANTA Music"
            } else {
                "VANTA Downloads"
            })
            .with_theme(Some(Theme::Dark))
            .with_decorations(false)
            .with_undecorated_shadow(true)
            .with_always_on_top(music || note)
            .with_resizable(false)
            .with_inner_size(if music {
                tao::dpi::LogicalSize::new(380., 212.)
            } else {
                tao::dpi::LogicalSize::new(540., 520.)
            })
            .build(el)
            .ok()?;
        let v = WebViewBuilder::new()
            .with_html(include_str!("float.html"))
            .with_navigation_handler(|s| s == "about:blank" || s.starts_with("data:text/html"))
            .with_new_window_req_handler(|_, _| NewWindowResponse::Deny)
            .with_ipc_handler(move |req| {
                if let Ok(val) = serde_json::from_str::<Value>(req.body()) {
                    send(
                        &proxy,
                        json!({"op":"floatingAction","action":val["op"],"key":val["key"]}),
                    )
                }
            })
            .build(&w)
            .ok()?;
        Some(Self {
            view: v,
            window: w,
            data: m,
        })
    }
}
fn pane36(n:usize,i:usize,w:f64,h:f64,rx:f64,ry:f64)->[f64;4] {
    let right = i % 2 == 1;
    let split = n == 4 || n == 3 && !right;
    let x = if right { w * rx + 4. } else { 0. };
    let y = if i >= 2 { h * ry + 4. } else { 0. };
    let width = if n == 1 {
        w
    } else if right {
        w - x
    } else {
        w * rx - 4.
    };
    let height = if !split {
        h
    } else if i < 2 {
        h * ry - 4.
    } else {
        h - y
    };
    [x,y,width,height]
}
#[test]
fn grid_dimensions_36() {
    for n in 2..=4 {
        for (x,y) in [(0.28,0.72),(0.5,0.5),(0.63,0.41)] {
            let cells: Vec<_>=(0..n).map(|i|pane36(n,i,1000.,800.,x,y)).collect();
            for (j,&[left,top,w,h]) in cells.iter().enumerate() {
                assert!(w>0. && h>0. && left+w<=1000.01 && top+h<=800.01);
                for &[l,t,width,height] in &cells[..j] {
                    assert!(left>=l+width+7.99||top>=t+height+7.99||l>=left+w+7.99||t>=top+h+7.99);
                }
            }
            assert_eq!(cells[0][2],1000.*x-4.);
            if n==3 {assert_eq!(cells[1][3],800.);}
            if n==4 {assert_eq!(cells[3][1],800.*y+4.);}
        }
    }
}
#[derive(Default)]
pub struct Grid {
    placed: HashMap<u64, [f64; 5]>,
    pub ids: Vec<u64>,
    pub x: f64,
    pub y: f64,
    pub top: f64,
    pub dock: f64,
    pub side: bool,
    pub tool: bool,
}
impl Grid {
    pub fn set(&mut self, m: &Value) {
        self.ids.clear();
        self.side = m["side"] == true;
        self.tool = m["tool"] == true;
        for id in [
            m["id"].as_u64(),
            m["second"].as_u64(),
            m["third"].as_u64(),
            m["fourth"].as_u64(),
        ]
        .into_iter()
        .flatten()
        {
            if id > 0 && !self.ids.contains(&id) {
                self.ids.push(id)
            }
        }
        if self.side {
            self.ids.push(9000000);
        }
        self.x = m["ratio"].as_f64().unwrap_or(0.5).clamp(0.28, 0.72);
        self.y = m["height"].as_f64().unwrap_or(0.5).clamp(0.28, 0.72);
        self.top = if m["hidden"] == true { 6. } else { 106. };
    }
    // A replacement or reparented WebView can reuse the same tab ID.
    pub fn forget(&mut self, id: u64) {
        self.placed.remove(&id);
    }
    pub fn layout(&mut self, win: &Window, tabs: &HashMap<u64, WebView>) {
        let scale = win.scale_factor();
        let sz = win.inner_size().to_logical::<f64>(scale);
        let w = sz.width - 8. - if self.side || self.tool { 364. } else { 0. };
        let h = (sz.height - self.top - 4. - self.dock).max(1.);
        let n = self.ids.len() - usize::from(self.side);
        for (i, k) in self.ids.iter().enumerate() {
            if let Some(v) = tabs.get(k) {
                if *k == 9000000 {
                    let _ = v.set_bounds(Rect {
                        position: LogicalPosition::new(sz.width - 360., self.top + 55.).into(),
                        size: LogicalSize::new(352., (h - 59.).max(1.)).into(),
                    });
                    continue;
                }
                let [x,y,width,height] = pane36(n,i,w,h,self.x,self.y);
                let bounds = [x + 4., self.top + y, width.max(1.), height.max(1.), scale];
                if self.placed.get(k) == Some(&bounds) {
                    continue;
                }
                if v.set_bounds(Rect {
                    position: LogicalPosition::new(bounds[0], bounds[1]).into(),
                    size: LogicalSize::new(bounds[2], bounds[3]).into(),
                }).is_ok() {
                    self.placed.insert(*k, bounds);
                } else {
                    self.placed.remove(k);
                }
            }
        }
    }
}
pub fn media(v: &WebView, action: &str) {
    let js = match action {
        "prev" => {
            r#"document.querySelector('.ytp-prev-button,[data-testid="control-button-skip-back"],button[aria-label^="Previous"],button[aria-label^="Предыдущ"]')?.click()"#
        }
        "next" => {
            r#"document.querySelector('.ytp-next-button,[data-testid="control-button-skip-forward"],button[aria-label^="Next"],button[aria-label^="Следующ"]')?.click()"#
        }
        _ => "document.querySelectorAll('audio,video').forEach(m=>m.paused?m.play():m.pause())",
    };
    let _ = v.evaluate_script(js);
}
#[test]
fn grid() {
    let mut g = Grid::default();
    g.set(&json!({"id":2,"second":4,"third":2,"fourth":7,"ratio":5}));
    assert_eq!(g.ids, vec![2, 4, 7]);
    assert_eq!(g.x, 0.72);
    g.placed.insert(2, [0., 106., 800., 540., 1.]);
    g.forget(2);
    assert!(!g.placed.contains_key(&2));
}
