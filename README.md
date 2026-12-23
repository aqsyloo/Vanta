<p align="center"><img width="112" src="mark.svg" alt="VANTA"></p>

# VANTA 1.1.0 · Aurora

A Windows x64 browser built with Rust, Wry, Microsoft WebView2 and React. Separate work and gaming tabs, put idle pages to sleep and recover only the tabs you need. The start page works offline. No VANTA account is required.

[Explore seven planets](https://aqsyloo.github.io/Vanta/) · [Try the demo](https://aqsyloo.github.io/Vanta/demo.html) · [Release history](https://aqsyloo.github.io/Vanta/history.html) · [Watch the film](https://aqsyloo.github.io/Vanta/aurora.mp4) · [Telegram](https://t.me/nexusaq) · [Changelog](CHANGELOG.md)

![VANTA Aurora start page](docs/home110.png)

## Download

[Windows installer](https://github.com/aqsyloo/Vanta/releases/download/v1.1.0/Vanta-Setup-x64.exe) · [Portable ZIP](https://github.com/aqsyloo/Vanta/releases/download/v1.1.0/Vanta-Windows-x64.zip) · [SHA-256](SHA256SUMS.txt)

Use Windows x64 with [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). These binaries are unsigned. Compare the output of `Get-FileHash .\Vanta-Setup-x64.exe -Algorithm SHA256` with the published checksum. Close VANTA before installing or replacing files. For the ZIP, extract all files together and launch vanta.exe.

## Upgrade and privacy

- The installer and portable build share `%LOCALAPPDATA%\VantaBrowser` with 1.0.0. Setup preserves the existing library and registers VANTA as an option for HTTP and HTTPS. Choose your browser in Windows Default apps.
- Upgrades can leave personal data in `%LOCALAPPDATA%\VantaBackups`. Review the new profile and remove unwanted backup copies. See [Privacy](PRIVACY.md).
- RC 1 and RC 2 used a different profile. Close the preview and choose library and vault import in Setup on a fresh stable profile. With an existing stable library, use Diagnostics to merge bookmarks from the RC library instead.
- In VANTA Hub, check for updates manually or opt into automatic installation on exit at the standard install location. Use manual downloads for custom paths or portable copies.

## Explore Aurora

- Pick English or Russian, choose a theme and personalize live scenes. Wallpaper Engine 4.0 includes 39 scenes with seven new 3D planets and local fallback images.
- Use Dynamic Island 3.0 to control playback, pause or resume a transfer and review recent messages. Open Media to dim the page around a video with Cinema Mode.
- Try Liquid Glass and Smart Colors in settings. Hover over a tab to preview it. WebView2 can decline captures on sleeping or hidden pages.
- Gaming 4.0 can pause transfers while playing. Downloads 2.0 supports schedules, categories and file checks. Shield 2.0 offers site controls and a local blocklist.
- After an unexpected shutdown, select pages to recover. For troubleshooting, launch `vanta.exe --safe-mode` with its separate profile or export a report in Diagnostics.
- Use the top-left menu for Personal, Work, Gaming and Private. Each uses a separate WebView2 data directory. Private browsing requests InPrivate mode. Browser preferences and the library are shared.
- Drag tabs to reorder them. Right-click for pinning, a thumbnail, group labels, color, mute and duplicate. Use Ctrl+T, Ctrl+W, Ctrl+Shift+T, Ctrl+Tab, Ctrl+L, Ctrl+D, Ctrl+H and Ctrl+J.
- Open two sites in one space, choose Split View, adjust the width and select the second site. Open Split View again to swap or save a pair.
- The media panel provides best-effort HTML media controls. Some sites restrict scripted playback and picture-in-picture.
- Boost detects fullscreen windows on the primary display. Suspension is a WebView2 request and can be declined. Launch Nexus from its default installation path or open WebView2 tasks.

## Limits and testing

Sites, sign-in flows and media playback can behave differently in WebView2. VANTA does not include extension support or a cloud account. Unloading pages can discard unsaved forms. Check [validation and limitations](VALIDATION.md) before relying on the release.

## Build and test

Use Node.js 24, stable Rust for Windows x64 GNU and MinGW with windres. Install the .NET Framework 4 compiler for packaging.

```powershell
npm install
npm run build
node --test *.test.mjs
cargo test --release --locked
cargo build --release --locked
./package.ps1
```

With Microsoft Edge and playwright-core installed, run `node check-tour.cjs` and `node check-tour.cjs motion` to validate the website.

[Third-party notices](THIRD-PARTY-NOTICES.txt) · [Support](https://github.com/aqsyloo/Vanta/issues)
