<p align="center"><img width="220" src="brand.jpg" alt="VANTA"></p>

# VANTA 0.2.0 for Windows

A desktop browser preview built with Rust, Wry, Microsoft WebView2 and React. The interface and backgrounds run locally without a VANTA account or server.

[Windows installer](https://github.com/aqsyloo/Vanta/releases/download/v0.2.0/Vanta-Setup-x64.exe) · [Portable ZIP](https://github.com/aqsyloo/Vanta/releases/download/v0.2.0/Vanta-Windows-x64.zip) · [Telegram](https://t.me/nexusaq)

![VANTA Graphite](preview.png)

## Start here

Use Windows x64 with the Microsoft Edge WebView2 Runtime. Close any running copy before installing. The installer targets the current user and creates a Start menu shortcut. For portable use, extract both files into the same directory.

- Use the top-left menu for Personal, Work, Gaming and Private. Each uses a separate WebView2 data directory. Private browsing requests InPrivate mode. Browser preferences and the library are shared.
- Drag tabs to reorder them. Right-click for pinning, a thumbnail, group labels, color, mute and duplicate. Use Ctrl+T, Ctrl+W, Ctrl+Shift+T, Ctrl+Tab, Ctrl+L, Ctrl+D, Ctrl+H and Ctrl+J.
- Open two sites in one space, choose Split View, adjust the width and select the second site. Open Split View again to swap or save a pair.
- The media panel provides best-effort HTML media controls. Some sites restrict scripted playback and picture-in-picture.
- Boost detects fullscreen windows on the primary display. Suspension is a WebView2 request and can be declined. Launch Nexus from its default installation path or open WebView2 tasks.
- The 15 animated scenes use rendering code from [Nexus](https://github.com/aqsyloo/Nexus). Local photos and videos last until restart. The screenshot below shows Aurora.

![Aurora](aurora.png)

## Data and limitations

Unsigned preview software. Avoid sensitive accounts. No security audit, extensions or cloud sync. Pop-ups, sign-in flows and media may behave differently from a full Chromium browser.

Settings, bookmarks, up to 200 recent URLs, completed file names and optional session data live in plain JSON under %LOCALAPPDATA%\VantaBrowser. Clearing history does not remove saved sessions, bookmarks or cookies. The profile clearing command targets the space containing the current page. Private browsing excludes tabs from VANTA history and session restore. Downloaded files remain on disk.

Search uses the selected provider. Translation sends text or the page URL to Google only upon request. Weather sends an optional city to wttr.in. Startup release checks contact GitHub and can be disabled. Installer updates require confirmation and a matching GitHub asset digest. The blocklist targets a small set of domains. It cannot stop all ads or tracking.

## Build

Use Node.js 24, Rust stable for Windows x64 GNU and MinGW with windres. Run npm install, npm run build, cargo test --locked and cargo build --locked --release. Run package.ps1 with the .NET Framework 4 compiler installed to bundle the x64 WebView2 loader and generate the installer and portable ZIP.

Generate a monochrome release card with node art.cjs followed by the version tag, layout number (0, 1 or 2) and a quoted English headline.
