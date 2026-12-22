<p align="center"><img width="220" src="brand.jpg" alt="VANTA"></p>

# VANTA for Windows

A desktop browser preview built with Rust, Wry, WebView2 and React. The start page is bundled in the executable. No VANTA account or backend is required.

[Windows x64 preview](https://github.com/aqsyloo/Vanta/releases/tag/v0.1.0-preview.1) · [Telegram](https://t.me/nexusaq)

![VANTA start page](preview.png)

## Try it

Extract the entire ZIP and run vanta.exe next to WebView2Loader.dll. Requires Windows x64 with Microsoft Edge WebView2 Runtime installed.

- Open horizontal tabs and switch with Ctrl+Tab. Use Ctrl+T to open a tab and Ctrl+W to close it.
- Press Ctrl+L to enter a web address or search. Choose DuckDuckGo, Google or Yandex in Settings.
- Bookmark a page with Ctrl+D. Your first six bookmarks appear on the start page.
- Switch between English and Russian and choose from three landscape colors.

## Preview limits

This unsigned early build is for testing. Avoid sensitive accounts. No extension store, private mode, sync or automatic app updates yet. Some sites that rely on pop-up windows may not work.

VANTA stores settings, bookmarks and up to 200 recent URLs in plain JSON under %LOCALAPPDATA%\VantaBrowser. Clearing history in the interface leaves WebView2 cookies and cache intact. Searches and site requests go to the selected providers.

## Build

Use Node.js 24, Rust stable for Windows x64 GNU and MinGW with windres. Run npm install, npm run build and cargo build --locked --release. Copy the x64 WebView2Loader.dll from the webview2-com-sys build output into target/release. Run cargo test --locked for URL policy checks.

Generate artwork with node art.cjs followed by the version tag, layout number (0, 1 or 2) and a quoted English headline.
