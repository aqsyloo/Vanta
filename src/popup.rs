//! A WebView2 child is normally in front of the whole shell. Cut out only
//! the suggestion list. Moving, resizing or hiding the page loses scroll,
//! triggers responsive layout and may run background-tab sleep policies.
use std::collections::HashMap;
use windows::Win32::Graphics::Gdi::{
    CombineRgn, CreateRectRgn, CreateRoundRectRgn, DeleteObject, SetWindowRgn, RGN_DIFF,
};
use wry::{WebView, WebViewExtWindows};

#[derive(Default)]
pub struct Popup {
    clipped: Vec<u64>,
}

impl Popup {
    pub fn clear(&mut self, tabs: &HashMap<u64, WebView>) {
        for id in self.clipped.drain(..) {
            if let Some(view) = tabs.get(&id) {
                // SAFETY: the live child belongs to this UI thread. A null
                // region restores its default rectangular client area.
                unsafe { SetWindowRgn(view.hwnd(), None, true) };
            }
        }
    }

    pub fn update(&mut self, tabs: &HashMap<u64, WebView>, ids: &[u64], rect: [i32; 5]) {
        let mut next = Vec::new();
        for &id in ids {
            let Some(view) = tabs.get(&id) else { continue };
            let Ok(bounds) = view.bounds() else { continue };
            // Wry returns physical positions relative to the parent on Windows.
            let origin = bounds.position.to_physical::<i32>(1.);
            let size = bounds.size.to_physical::<i32>(1.);
            let Some([l, t, r, b, d]) = local(rect, origin.x, origin.y, size.width, size.height)
            else {
                continue;
            };
            // SAFETY: all regions are local to this call. No borrowed handles
            // are retained, and failures leave no unowned GDI objects.
            unsafe {
                let area = CreateRectRgn(0, 0, size.width, size.height);
                if area.is_invalid() {
                    continue;
                }
                let hole = CreateRoundRectRgn(l, t, r, b, d, d);
                if !hole.is_invalid() {
                    let combined = CombineRgn(Some(area), Some(area), Some(hole), RGN_DIFF);
                    let _ = DeleteObject(hole.into());
                    if combined.0 != 0 && SetWindowRgn(view.hwnd(), Some(area), true) != 0 {
                        // On success Windows owns area, including its cleanup.
                        next.push(id);
                        continue;
                    }
                }
                let _ = DeleteObject(area.into());
            }
        }
        self.clipped.retain(|id| !next.contains(id));
        self.clear(tabs);
        self.clipped = next;
    }
}

fn local(rect: [i32; 5], x: i32, y: i32, w: i32, h: i32) -> Option<[i32; 5]> {
    let [l, t, r, b, d] = rect;
    if !(0..=65536).contains(&l)
        || !(0..=65536).contains(&t)
        || !(l + 1..=65536).contains(&r)
        || !(t + 1..=65536).contains(&b)
        || !(0..=512).contains(&d)
    {
        return None;
    }
    let (l, t, r, b) = (l - x, t - y, r - x, b - y);
    (l < w && t < h && r > 0 && b > 0).then_some([l, t, r, b, d])
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_intersecting_panes_are_cut() {
        let popup = [140, 111, 1030, 164, 42];
        assert_eq!(local(popup, 4, 106, 800, 550), Some([136, 5, 1026, 58, 42]));
        assert_eq!(
            local(popup, 804, 106, 800, 550),
            Some([-664, 5, 226, 58, 42])
        );
        assert_eq!(local(popup, 4, 661, 800, 550), None);
        assert_eq!(local([0; 5], 4, 106, 800, 550), None);
        assert_eq!(local([i32::MAX; 5], 4, 106, 800, 550), None);
    }
}
