use super::*;

// Return one bit per loaded page. The search string stays in Rust and no page
// text is forwarded to the browser UI, saved to the profile or sent over HTTP.
pub fn find(view: &WebView, proxy: Proxy, id: u64, message: &Value) {
    let Some(needle) = message["needle"].as_str() else {
        return;
    };
    let Some(generation) = message["generation"].as_u64() else {
        return;
    };
    if needle.len() > 512 || needle.trim().chars().count() < 2 {
        return;
    }
    let Some(url) = message["url"].as_str() else {
        return;
    };
    if !valid(url) || view.url().ok().as_deref() != Some(url) {
        return;
    }
    let needle = needle.trim().to_lowercase();
    let _ = view.evaluate_script_with_callback(include_str!("search14.js"), move |json| {
        let hit = serde_json::from_str::<String>(&json)
            .ok()
            .is_some_and(|text| text.len() <= 400000 && text.to_lowercase().contains(&needle));
        send(
            &proxy,
            json!({"op":"found14","id":id,"generation":generation,"hit":hit}),
        );
    });
}

pub fn transport(view: &WebView, proxy: Proxy, id: u64, message: &Value) {
    let action = match message["action"].as_str() {
        Some("pip") => "pip",
        Some("seek") => "seek",
        Some("play") => "play",
        Some("pause") => "pause",
        _ => "toggle",
    };
    let fraction = message["fraction"]
        .as_f64()
        .unwrap_or_default()
        .clamp(0.0, 1.0);
    let code = format!(
        "({})('{}',{})",
        include_str!("transport14.js").trim().trim_end_matches(';'),
        action,
        fraction
    );
    let _ = view.evaluate_script_with_callback(&code, move |s| {
        let state = serde_json::from_str::<String>(&s).unwrap_or_default();
        if matches!(state.as_str(), "missing" | "unsupported" | "live") {
            send(&proxy, json!({"op":"mediaError14","id":id,"state":state}));
        }
    });
}
