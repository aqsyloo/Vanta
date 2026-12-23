use super::*;
use webview2_com::{
    FindActiveMatchIndexChangedEventHandler, FindMatchCountChangedEventHandler,
    FindStartCompletedHandler, Microsoft::Web::WebView2::Win32::*,
};
use windows_core::{Interface, HSTRING};
fn report(f: &ICoreWebView2Find, id: u64, p: &Proxy) -> windows_core::Result<()> {
    let (mut index, mut total) = (-1, 0);
    unsafe {
        f.MatchCount(&mut total)?;
        let _ = f.ActiveMatchIndex(&mut index);
    }
    send(
        p,
        json!({"op":"found","id":id,"index":(index+1).clamp(0,total.max(0)),"total":total}),
    );
    Ok(())
}
pub fn attach(v: &WebView, id: u64, p: Proxy) -> windows_core::Result<()> {
    unsafe {
        let f = v.webview().cast::<ICoreWebView2_28>()?.Find()?;
        let q = p.clone();
        f.add_MatchCountChanged(
            &FindMatchCountChangedEventHandler::create(Box::new(move |source, _| {
                if let Some(source) = source {
                    report(&source, id, &q)?;
                }
                Ok(())
            })),
            &mut 0,
        )?;
        f.add_ActiveMatchIndexChanged(
            &FindActiveMatchIndexChangedEventHandler::create(Box::new(move |source, _| {
                if let Some(source) = source {
                    report(&source, id, &p)?;
                }
                Ok(())
            })),
            &mut 0,
        )
    }
}
pub fn search(v: &WebView, id: u64, p: Proxy, m: &Value) -> windows_core::Result<()> {
    unsafe {
        let f = v.webview().cast::<ICoreWebView2_28>()?.Find()?;
        match m["action"].as_str() {
            Some("next") => f.FindNext(),
            Some("prev") => f.FindPrevious(),
            Some("stop") => f.Stop(),
            _ => {
                let term = m["term"].as_str().unwrap_or("");
                if term.is_empty() {
                    return f.Stop();
                }
                let options = v
                    .environment()
                    .cast::<ICoreWebView2Environment15>()?
                    .CreateFindOptions()?;
                options.SetFindTerm(&HSTRING::from(term))?;
                options.SetShouldHighlightAllMatches(true)?;
                options.SetIsCaseSensitive(m["exact"] == true)?;
                options.SetShouldMatchWord(m["word"] == true)?;
                options.SetSuppressDefaultFindDialog(true)?;
                let obj = f.clone();
                f.Start(
                    &options,
                    &FindStartCompletedHandler::create(Box::new(move |hr| {
                        if hr.is_ok() {
                            report(&obj, id, &p)?
                        } else {
                            send(&p, json!({"op":"found","id":id,"error":true}))
                        }
                        Ok(())
                    })),
                )
            }
        }
    }
}
pub fn zoom(v: &WebView, m: &Value) -> windows_core::Result<()> {
    let factor = m["value"].as_f64().unwrap_or(100.).clamp(30., 300.) / 100.;
    unsafe { v.controller().SetZoomFactor(factor) }
}
