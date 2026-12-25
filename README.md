<p align="center"><img width="112" src="mark.svg" alt="VANTA"></p>

# VANTA 2.0.0 · Lumen RC

[Preview guide](LUMEN-RC.md) · [Watch the film](docs/lumen-film.mp4) · [Android build](https://github.com/aqsyloo/Vanta/actions/runs/51841369033) · [Apple build](https://github.com/aqsyloo/Vanta/actions/runs/51841369003)

The release candidate brings 12 new scenes, a quieter Zen view, interactive glass controls and VANTA Link 4.1. The Windows preview has a separate profile with optional Glide library import. Both iOS archives require signing. Start with [AppOnly](LUMEN-RC.md#iphone-and-ipad) for one signing target.

![VANTA Lumen Studio on Windows](docs/lumen/Studio.png)

## Stable release · VANTA 1.16.0 Glide

[Download Glide](https://aqsyloo.github.io/Vanta/download.html#install) · [Release notes](https://github.com/aqsyloo/Vanta/releases/tag/v1.16.0) · [Try Liquid Glass](https://aqsyloo.github.io/Vanta/glide.html) · [Tests and limitations](VALIDATION.md)

![VANTA Glide on Windows](docs/glide-windows.png)

Hold **Ctrl+Tab** on Windows to see recent pages in your current space. Release Ctrl to open one or press Esc to stay. In **Settings → Appearance**, choose Crystal, Frost or Obsidian. Turn on the optional **Dock**, add up to six HTTPS shortcuts and move the pointer to the bottom edge to reveal them.

![VANTA Switch on Windows](docs/glide-switch.png)

**VANTA Link 3.0** lets you save an incoming link for later. Open Link on the same local network, scan a one-time QR code and approve the device. Remember a paired PC on mobile to recognize it next time. Confirm each new session. Inbox retention varies by platform. See [Privacy](PRIVACY.md).

On Windows, customize the wallpaper, favorites and saved layouts under **Tabs → Spaces**. In Gaming, choose a profile for Counter-Strike 2, Dota 2 or VALORANT. In **Settings → General**, check release notes, review download progress or postpone reminders for a day. Stable is the default channel. Beta + RC requires manual installation approval.

**Trails** keeps related pages together. Open links in new tabs, choose **Tabs → Trails** and save the branch for later. On Windows, switch tabs mid-search and click back into the address bar to resume typing. Try `@github rust browser`, `@steam strategy` or `@youtube astronomy` on desktop or mobile. On a phone, pull a tab card down to open it or swipe sideways to dismiss it.

Use **VANTA Link** to continue reading on a paired device. Cinema UI can hide the desktop toolbar as you scroll. Optional same-origin hover previews load a page in a private view, so external requests may occur. Hold Shift to preview manually.

[Try the interactive demo](https://aqsyloo.github.io/Vanta/glide.html) · [Tab switching measurements](VALIDATION.md#quick-comparison)

- **Save images** by holding an image on iPhone, iPad or Android. Use Save Image or Save to Photos. Android 10+ uses Pictures/VANTA. Older Android devices open the file picker. On Windows, right-click the image and choose Save image as.
- **Flow** opens a movable preview on mobile. Swipe up from the address bar for your tabs or swipe sideways to switch.
- **Spotlight** searches commands, open tabs, bookmarks, history and saved excerpts on Windows. Press Ctrl+Space to search. **VANTA Clips** keeps selected text with its source.
- **Mobile tabs** support drag reordering in the overview and a choice of tab button position. Launch a search from the home screen widget.
- **Vault** stores sign-ins and private notes on this device. Generate a password, then use Fill on a matching HTTPS login form. Android Vault needs Android 9+ and compatible biometrics. Apple devices use Keychain with biometrics. Windows uses Windows Hello and DPAPI.
- **Wallpaper Studio** offers 62 live scenes. Windows adds favorites, a full-screen preview, per-scene controls and static fallback images. Android and Apple use the same artwork with lighter motion.
- **Glass controls** include OLED, glass transparency, opt-in cookie rejection on supported sites and a mobile game timer.

- **Link 3.0** shares reading progress and compatible video positions. It transfers groups of up to 50 HTTPS tabs, a single tab, text, bookmarks, one file up to 100 MiB or up to six files totaling 8 MiB on the same local network. Open Connect from the command menu, scan the one-time QR, compare device IDs and approve on Windows. Keep Link open to receive an offer. The session ends when the desktop panel closes or after 15 minutes. Remember devices, share clipboard text on request or merge bookmarks without propagating deletions.
- **Dynamic Island 6** shows track art, artist, seek controls and download speed. The indicator shrinks when idle.
- **Mobile** lets you move the address bar and undo closing a tab. Tap the tab count to open a searchable grid. On iPhone, the page menu lets you choose Compact, Bottom or Top in Settings. The iPad keeps a horizontal tab strip. Tap a card to switch. Swipe left or right, or tap ×, to close it. Previews stay in memory and private pages show a lock. On iPad and Android, drag the top tabs to reorder them. Pin pages, reopen closed tabs or save articles for offline reading. VANTA also includes tab groups, session restore, private browsing, a local host filter, downloads, wallpapers, search settings and opt-in translation. See [Android](android/README.md) and [iPhone and iPad](ios/README.md) for platform limitations and signing instructions.
- **Lens** recognizes text from an area of the screen with the Windows OCR languages installed on your PC. Translation is optional and sends text to Google.
- **Windows** offers configurable mouse gestures, a frame monitor and adjustable tab sleep. It reuses session snapshots during media and progress updates and skips redundant tab grouping.

## Downloads

[Windows installer](https://github.com/aqsyloo/Vanta/releases/download/v1.16.0/Vanta-Setup-x64.exe) · [Portable ZIP](https://github.com/aqsyloo/Vanta/releases/download/v1.16.0/Vanta-Windows-x64.zip) · [Android APK](https://github.com/aqsyloo/Vanta/releases/download/v1.16.0/Vanta-Glide-1.16.0-Android.apk) · [Unsigned IPA](https://github.com/aqsyloo/Vanta/releases/download/v1.16.0/Vanta-unsigned.ipa) · [SHA-256](SHA256SUMS.txt)

Windows x64 packages are unsigned. The signed Android 8+ APK uses the same signing certificate as 1.15.0. The 1.4 preview has a separate app identity. The unsigned IPA requires signing both the app and its search widget before installation on iOS or iPadOS 16+.

- Open Tools for Split view, VANTA Clean, per-tab volume, Shelf, Drop and Rewind. In VANTA Link (Connect on mobile), drop files, an HTTPS link or text onto a paired device and confirm the transfer. In Gaming, choose whether to pause background media.
- In Tabs, find a phrase inside loaded pages, save a set or bring back a recently closed group. Duplicate warnings help you switch to an existing tab.
- In Media, choose a source, seek, adjust its volume or float a video above other windows. Site support varies.
- In Settings, tune glass opacity, simplify the toolbar and match the accent to the wallpaper. Choose an animated scene or import a local MP4 or WebM. Eco caps rendered scenes at 24 FPS.
- In Shield, review blocked requests by category and manage permissions for individual sites.

### Mobile apps

The [native SwiftUI project](ios/README.md) includes WebKit tabs, bookmarks, search and English and Russian controls. The [Apple build workflow](.github/workflows/ios.yml) produces an unsigned development IPA and a simulator archive. Installation on a device requires signing.

The [Android project](android/README.md) runs on Android 8.0 and up with the system WebView. The [APK workflow](.github/workflows/android.yml) produces a debug-signed APK with a separate preview app ID. Normal sessions restore up to 24 pages. Private tabs stay out of restore. Bookmarks and language are local to each device.

<p align="center">
  <img height="320" alt="VANTA on iPhone" src="docs/glide-iphone.png">
  <img height="320" alt="VANTA on iPad" src="docs/glide-ipad.png">
  <img height="320" alt="VANTA on Android" src="docs/glide-android.png">
</p>

## VANTA for Windows

A Windows x64 browser built with Rust, Wry, Microsoft WebView2 and React. Separate work and gaming tabs, put idle pages to sleep and recover only the tabs you need. The start page works offline. No VANTA account is required.

[Explore seven planets](https://aqsyloo.github.io/Vanta/) · [Solar System and wallpapers](https://aqsyloo.github.io/Vanta/explore.html) · [Tab switching results](VALIDATION.md#windows-performance) · [Try the demo](https://aqsyloo.github.io/Vanta/demo.html) · [Release history](https://aqsyloo.github.io/Vanta/history.html) · [Watch the Glide film](docs/spectra.mp4) · [Telegram](https://t.me/nexusaq) · [Changelog](CHANGELOG.md)

![Glide on Windows](docs/glide-windows-ru.png)

## Installing on Windows

Use Windows x64 with [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). These binaries are unsigned. Compare the output of `Get-FileHash .\Vanta-Setup-x64.exe -Algorithm SHA256` with the published checksum. Close VANTA before installing or replacing files. For the ZIP, extract all files together and launch vanta.exe.

## Glide upgrade and privacy

- The installer and portable build share `%LOCALAPPDATA%\VantaBrowser` with earlier stable versions. Setup preserves the existing library and registers VANTA as an option for HTTP and HTTPS. Choose your browser in Windows Default apps.
- Upgrades can leave personal data in `%LOCALAPPDATA%\VantaBackups`. Review the new profile and remove unwanted backup copies. See [Glide privacy](PRIVACY.md).
- Legacy Windows beta builds have separate profiles. Use Diagnostics to import bookmarks from a preview library.json.
- Windows checks for stable releases on GitHub at launch and every six hours when enabled. A new profile starts with checks on. Existing preferences carry over. Use **Settings → General** to enable them or **About VANTA** to check manually. When **Update** appears, click it to review the release and download it. VANTA verifies the package and lets you quit and install, defer until exit or cancel.
- To download automatically, turn on **Install stable updates on exit** in General. This requires the standard installer folder. Portable or custom installs open GitHub for a manual download. Mobile update notices link to GitHub. Android requires installation confirmation and iOS requires signing.


## Explore Glide

- Memory Engine 4.0 considers recent use, window visibility and system pressure. Edited forms, calls and playing media are protected from automatic unloading.
- Review [benchmark results and test limits](VALIDATION.md) before comparing machines.

- The tab strip and address bar now have a continuous background. This fixes a rectangular patch and duplicate window controls showing through on Windows.
- Right-click a tab and open Tab Overview to search across pages, spot duplicates and idle tabs, snooze a URL or reopen a page from Time Machine. Snoozing saves the URL only. Save your work first.
- In Tab Overview → Site rules, choose a color, request dark styling, keep a site awake or opt into local reading progress. Use Continue when you return to a saved page.
- Explore the Solar System or select a wallpaper from the 62-scene gallery.
- Try floating tabs, Liquid Glass effects, a quieter launch and adaptive colors. Use Dynamic Island 6 for media, timers, transfers and quick actions.
- Gaming 7.0 offers Balanced, Competitive and Streaming presets, per-game settings, background bandwidth controls and a resource comparison. WebView2 applies network limits per supported background tab. CPU and GPU readings describe the system.
- Calculate expressions with parentheses, powers and percentages in the address bar. Tab switches now update the active recovery entry without rewriting the full session on every switch.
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
node build-gallery.mjs
node demo.mjs
node --test *.test.mjs
node check-vault.cjs
cargo test --release --locked
cargo build --release --locked
./package.ps1 -Preview
```

After verifying all four release downloads, write their SHA-256 digests to `SHA256SUMS.txt` and run `node write-update.cjs <release-directory>`. The script checks the Windows installer digest and writes the stable GitHub Pages fallback used when GitHub rate-limits API requests. Include the manifest in the matching site deployment.

The preview switch keeps the installer, ZIP and checksums under qa-pulse-1.16.0 so the stable artifacts remain intact. Use `node check-phantom.cjs` to test duplicate prompts and two independent audio sources in WebView2. Run `node check-soak.cjs` for the four-hour local reload test. Use `node check-soak.cjs <log-path>` to inspect counts and private memory in MiB. The test requires Windows and the release executable with its WebView2 loader.

With Microsoft Edge and playwright-core installed, run `node check-tour.cjs`, `node check-tour.cjs motion` and `node check-nebula.cjs` to validate the website.

On Windows, run `node check-switch.cjs` after building the release executable and placing WebView2Loader.dll beside it. The check creates temporary profiles with 100, 500 and 1,000 session entries. Run `node check-switch.cjs 100` for one size. Eight local tabs are warmed up before 120 measured switches. The output shows tab selection and next animation frame timings in milliseconds. It excludes network latency and page rendering. Temporary profile paths are printed at exit.

The desktop app and website share a pre-rendered Jupiter texture. Run `node build-jupiter.mjs` to regenerate the PNG if you change the projection.

[Third-party notices](THIRD-PARTY-NOTICES.txt) · [Support](https://github.com/aqsyloo/Vanta/issues)
