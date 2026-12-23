<p align="center"><img width="220" src="brand.jpg" alt="VANTA"></p>

# VANTA 0.9.9 Ultimate for Windows

A desktop browser preview built with Rust, Wry, Microsoft WebView2 and React. The interface and backgrounds run locally without a VANTA account or server.

[Official website](https://aqsyloo.github.io/Vanta/) · [Website in Russian](https://aqsyloo.github.io/Vanta/ru.html) · [Windows installer](https://github.com/aqsyloo/Vanta/releases/download/v0.9.9/Vanta-Setup-x64.exe) · [Portable ZIP](https://github.com/aqsyloo/Vanta/releases/download/v0.9.9/Vanta-Windows-x64.zip) · [Telegram](https://t.me/nexusaq)

![VANTA start page with Ultimate shortcuts](preview.png)

## Eclipse preview

The local Windows candidate is 1.0.0-rc.2. [Read the testing notes](RC.md) for recovery, Safe Mode, profile locations and installation. Stable download links above still point to 0.9.9.

The [interactive tour](docs/index.html) is a standalone bilingual HTML page. Scroll through the five planets, use the arrow keys or choose a destination. The tour includes a motion toggle, local fonts, a WebGL renderer and fallback images. The [download guide](docs/download.html) and [Russian guide](docs/download-ru.html) retain setup instructions, hashes and help. Run `node build-site.mjs` after changing the shared wallpaper renderer used by the guide.

## Start here

Use Windows x64 with the Microsoft Edge WebView2 Runtime. Close any running copy before installing. The installer targets the current user and creates a Start menu shortcut. For portable use, extract both files into the same directory.

- Use the top-left menu for Personal, Work, Gaming and Private. Each uses a separate WebView2 data directory. Private browsing requests InPrivate mode. Browser preferences and the library are shared.
- Drag tabs to reorder them. Right-click for pinning, a thumbnail, group labels, color, mute and duplicate. Use Ctrl+T, Ctrl+W, Ctrl+Shift+T, Ctrl+Tab, Ctrl+L, Ctrl+D, Ctrl+H and Ctrl+J.
- Open two sites in one space, choose Split View, adjust the width and select the second site. Open Split View again to swap or save a pair.
- The media panel provides best-effort HTML media controls. Some sites restrict scripted playback and picture-in-picture.
- Boost detects fullscreen windows on the primary display. Suspension is a WebView2 request and can be declined. Launch Nexus from its default installation path or open WebView2 tasks.
- The 15 animated scenes use rendering code from [Nexus](https://github.com/aqsyloo/Nexus). Studio stores a local copy of your custom photo or video in the interface profile until you replace or remove it. The screenshot below shows Aurora.

![Aurora](aurora.png)

## What's new in Ultimate

Choose **Ultimate** on the start page or use **Ctrl + Space → VANTA Ultimate**. Change the shape of the address bar, hide extra actions, adjust the hover preview delay or disable previews.

- **Tabs** display up to 16 at once. Use the arrows to move between sets or **Ctrl + Shift + A** to search the whole space. Optional domain grouping brings pages from the same host together while keeping manual groups and pinned tabs separate. Hidden pages can use a lower WebView2 memory target. Active playback, downloads and other protected pages can limit savings.
- **Gaming 3.0** adds a draggable CPU, GPU and RAM display. It runs in its own always-on-top window and may be hidden by exclusive fullscreen games.
- **PDF** opens local files up to 12 MiB using Windows rendering. Type a page number or change zoom. Preview your exported bookmarks before importing them.
- **Translate** sends the selected text or current URL to Google Translate when you request it. Avoid private URLs and links with access tokens. Pages behind a login may be unavailable.
- **Downloads** adds search, time estimates, bulk pause and resume, and controls for notifications and file name history.
- **Shield** accepts up to 256 additional blocked domains. With clear-on-exit enabled, VANTA skips new history, Pulse samples and file name history. Private tabs stay out of the thumbnail cache. Explicit bookmarks and saved sessions remain separate.

![Ultimate settings](docs/ultimate99.png)

## Release checks

Open **VANTA Hub** to check the latest release, visit the [download page](https://aqsyloo.github.io/Vanta/#install) or send feedback. Preview builds require a manual download. The automatic installer checks stable releases only.

This build is unsigned. Compare the SHA-256 hash of your download with the one on the website. Both packages use the same local Windows profile. The portable ZIP needs both files in the same folder.

The website is published from `main/docs` on GitHub Pages. Before releasing a new build, refresh the version and download links, then update the sizes and SHA-256 hashes in both `docs/index.html` and `docs/ru.html` from the exact binaries you intend to publish.

### Scope of the 0.9.9 checks

On one Windows x64 test machine, a local session restored 100 tabs with 8 loaded and 92 on standby. Across 48 switches among the 8 warm tabs the median tab strip update was 4.3 ms and p95 was 9.2 ms. Site loading and screen paint were outside that measurement. Results vary by device.

The installer smoke test uses isolated paths and a temporary registry key for installation, upgrade and removal. It checks that profile data survives removal. The interactive installation wizard and full system integration still need testing on more Windows configurations. These checks do not constitute an independent security audit.

## Genesis

Press **Ctrl + Space**, then choose **Performance**. The Genesis chart shows up to 32 recent tab switches in the current space. The median describes a typical switch. P95 is the time at or below which 95% of the samples fall. The timer runs from selecting an existing tab to the tab strip's layout update. It excludes site loading, network time and the final screen paint. Measurements stay in memory and can be reset.

- Address suggestions run only while you type and stop at six unique matches. Duplicate bookmark checks run in Clean.
- Tab animations follow the motion setting. The browser skips redundant visibility updates for pages that stay on screen.
- Enable **Restore tabs** to return to the last active regular page on startup. Other tabs start on standby and can load when selected or preloaded. Recovery skips invalid entries, duplicate IDs and Private tabs. Existing recovery files are supported.
- Settings and recovery writes run on a background thread. Changes are grouped over 120 ms and flushed on normal exit. An abrupt shutdown can lose recent changes. Avoid opening multiple instances with the same profile.

## Infinity

![VANTA Infinity — offline reading with sample articles](docs/read8.png)

Open **∞** in the address bar or press **Ctrl + Shift + A**. Search the current space by tab title, address or group. Use ↑ and ↓ to select, then Enter to switch.

- **Find in page** uses WebView2's native highlighting. Press **Ctrl + F** on a web page. Match case or whole words, use Enter and Shift + Enter to move between results and Esc to close. Older runtimes may need an update.
- **Site zoom** ranges from 30% to 300%. Use **Ctrl + plus**, **Ctrl + minus** or **Ctrl + 0** on a page. Normal tabs share the setting for the same origin. Private tabs keep zoom in memory per tab.
- **Offline** saves up to 180,000 characters of extracted text, the title and URL in the local interface profile. It does not archive media, layout or interactive content. Search the saved text, adjust the font and paper, resume reading or export TXT. Open the original and choose **Update copy** to replace the text and reset progress.
- Copies stay in their space until you delete them with the trash button. They are separate from browsing history and portable backups. Avoid saving sensitive pages. Private tabs cannot open or create copies.

## Horizon

Open **Control Center** beside the address bar or press **Ctrl + Shift + 1**. The Settings sidebar also links to the new tools. The [download page](docs/index.html) is self-contained with the images in `docs`. Open the local HTML file in a browser to explore its gallery.

![Control Center](docs/control7.png)

- **Customize** changes toolbar order, font, panel opacity, accent, radius, icon weight, quick buttons and four Ctrl + Shift shortcuts. Load local PNG icons up to 150 KB each, named after the listed controls. Appearance presets are local. Immersive uses fullscreen with auto-hiding controls.
- **Wallpaper Engine 2.0** adds 20 scenes, color and speed controls, day cycling, optional system-output response and weather layers. Frame limits are targets for the procedural scene, not guaranteed display rates. Nexus wallpaper import supports the shared built-in scenes and embedded PNG, JPEG, GIF and WebP files, plus particle effects, color and speed. Advanced Nexus layers and text are not transferred.
- **Notebook** renders a Markdown subset of headings, lists, emphasis and inline code. Use workspace or site notes, save selected text to the Library, pin a read-only note window, or schedule a task in the calendar. Reminders use the browser's activity indicator while VANTA is running and unlocked. Reader adds font size and paper colors.
- **Gaming 2.0** maps foreground fullscreen executables on the primary display to background muting and tab limits. Unsaved edits can be lost when unloading tabs. Mini shows CPU, RAM and available GPU activity. Streamer hides selected interface elements only. Review what is visible before broadcasting. Nexus integration uses local file exchange and launching the installed app. Importing a .nexusprofile uses executable-based gaming entries. Store IDs alone cannot identify running executables.
- **Media Center** adds a five-band equalizer for supported top-level media, optional pause of competing tabs and a system-output meter. Protected streams, cross-origin audio, frames and site-specific players can restrict controls.
- **Import** accepts HTML bookmarks exported by Chrome, Edge, Firefox, Opera and Brave, compatible bookmark JSON, history arrays or Takeout JSON, and CSV with url, title and optional time columns. Search and appearance preferences use VANTA settings JSON. The wizard skips duplicate URLs. No reading of other browsers' private profile directories is required.

### Sync and recovery

1. Enter an existing local directory or a synchronized OneDrive directory in **VANTA Sync**. Use a unique passphrase of at least 12 characters. VANTA keeps it in memory until lock or exit. Losing it prevents recovery.
2. Select **Back up** to create a timestamped .vanta file. Web Crypto encrypts portable snapshots with AES-GCM and a PBKDF2-derived key. The passphrase, cookies, Vault, private tabs and browser history are excluded. Your local working profile still uses the normal VANTA data directory.
3. On another computer choose **List versions** and enter the same passphrase. **Merge** adds bookmarks by URL. **Restore** replaces supported preferences, bookmarks, workspace desks, notes, calendar tasks, Flow groups and appearance presets after confirmation. Create a fresh backup first. Local wallpaper files and PNG icon overrides are not transferred.
4. Optional automatic sync checks the newest version each minute for new bookmarks and writes changed snapshots. Deletions do not propagate. Other categories require explicit restoration. Only the 100 most recent versions are listed. Older files are retained in the folder. OneDrive itself handles transport and account access.

## Phantom + Spectre

Press **Ctrl + Space** to find any tool, or open **Tools → Phantom · Spectre**. First run offers a language, theme, search provider, HTML bookmark import and starting space. Reopen Welcome from the command palette.

- **Design and Motion** — Graphite, Midnight, OLED Black, Frost and Carbon, Windows backdrop controls, cursor lighting, adjustable blur, opacity and timing. Reflections and the terrain are drawn locally. Glass uses CSS compositing. High refresh rates depend on the display and workload.
- **Portal** — enable quick widgets and interactive perspective terrain, export a visual preset as JSON, or import it on another computer. Personal files and profile data stay out of theme exports. Optional public GitHub activity contacts api.github.com when refreshed.
- **Search and Link** — try `10 km to mi` or `> Replay` in the address bar. Refresh reference exchange rates manually through [ExchangeRate-API](https://www.exchangerate-api.com/). Lens sends a public image URL to Google when selected. Paste a list of HTTP links to remove common tracking tags, copy Markdown or open up to 30 tabs. Review cleaned URLs before opening them.
- **Spaces and Ghost** — choose a wallpaper per space and route addresses opened from VANTA by hostname. Private tabs request separate WebView2 InPrivate profiles, deny permission requests and skip history and session recovery. Ctrl + Shift + G locks when startup lock is configured and minimizes otherwise. Optional age-based cleanup affects history only. Address warnings use local heuristics, not a reputation service.
- **Mini** — Ctrl + Alt + V toggles a private always-on-top browser with quick links, opacity, notes and simple arithmetic. Close its window to end the session. A conflicting system shortcut or exclusive fullscreen game can prevent the overlay from appearing.
- **Cinema** — Ctrl + Shift + period toggles dimming and ambient light on the largest top-level video. The panel includes speed, seeking, picture-in-picture and optional Web Audio gain. Protected, embedded and cross-origin media can restrict these controls or use a neutral glow. Boost may distort audio.
- **Capture** — full page or viewport, crop, blur, arrows, text, PNG and clipboard. Silent WebM clips use sampled frames for up to ten minutes with a 180 MiB auto-stop threshold. Stop with REC. Switching pages cancels the recording. Very large or protected pages may fail. Blur is cosmetic and unsuitable for redacting secrets.
- **Gaming and downloads** — fullscreen detection reduces background work and blocks new notification permission requests. Optional unloading can lose unsaved changes. Launch Nexus from Boost if installed. Download queueing uses WebView2 pause/resume, which depends on server support. Sorting uses suggested file extensions. The experimental speed setting applies to the whole tab, not just a single file.
- **Replay** — compare and restore saved sessions. Optional checkpoints store up to 12 sets of non-private URLs and layouts every five minutes when changed. They do not restore passwords, page state or form input. Preloading the next restored tab is opt-in and contacts its site.
- **Sound and Workbench** — optional synthesized ambience and interaction sounds, local JSON and Base64 tools, line diff, color picker, password generation, regex matching and live page HTML (first 500,000 characters).

The internal interface now uses an HTTPS-mapped local origin for clipboard and color picker support. A custom wallpaper stored in the previous interface’s IndexedDB may need to be selected again. Browser profiles and saved preferences use the existing paths.

## Eclipse

- Keep horizontal tabs on top. Adjust density, site colors and motion in Settings. Studio 3.0 saves layouts with gradients, particles, shortcuts, favorites and countdowns. Frame timing follows WebView2 and the display. High refresh rates depend on hardware and workload.
- Use the top Island for playback, timers and activity. Open Sidebar for Telegram Web, Discord, YouTube Music, translation, notes, a calculator or your own URL. Web services require connectivity and may restrict embedded sign-in.
- Search Library across bookmarks, folders, reading lists and history. Rewind shows recent previews. Use Snapshot to reopen a group, Clean to find duplicates and Drop for temporary items. Quick Look previews images and PDF pages locally.
- Focus limits navigation to selected hosts for a timer. Split Audio adjusts page media volume. Performance shows renderer IDs and private memory where available. Several tabs can share a renderer, so values are not additive. Configure sleep exceptions and battery saving here.
- Shield adds activity periods, known mining hosts, permission controls and optional cookie removal for the current URL on tab close or normal exit. Cleanup is best effort, can affect other tabs and does not erase unrelated site storage. Focus and Shield are convenience controls, not security boundaries.
- Visit Hub for updates, links and feedback. Keep exported data and local profiles private.

## Obsidian

- Tabs stay across the top. Press Ctrl+Space or use the Command button for the feature menu. Ctrl+Shift+G minimizes VANTA and closes the floating panel. Move the pointer to the top edge to reveal auto-hidden controls. Try Graphite, Carbon, OLED, Frost, Titanium or Pearl.
- Flow extends the two-page view to four sites. Open pages in the same space, choose Second site and add a page. Repeat for more panes. Drag a separator to resize, drag tabs over panes to swap, or reorder the layout tiles. Save a layout to restore its URLs and proportions.
- Peek requests a page in the Private WebView2 context while Shift is held over a link in single-page mode. This contacts the linked site. Release Shift to dismiss it or disable Peek in Settings.
- Studio 2.0 has a wallpaper gallery and custom shortcut grids. Select a GIF, video or photo in Settings. Each non-private space has its own shortcuts, notes, tasks and calendar panel. A 25-minute focus timer and 5-minute break timer run while the app stays open. Optional weather effects use the configured city.
- In Media, pop out the always-on-top player or use Cinema to dim content around the main HTML video. The visualizer reads output peaks on your default playback device, including other apps. Track controls depend on the site's player. One floating window is available at a time.
- Downloads shows file categories, progress, speed charts and pause controls. Resuming depends on the server and WebView2. The floating window can show multiple transfers.
- Boost detects fullscreen apps on the primary display, optionally mutes background tabs and lowers memory targets for sleeping views. GPU usage is the busiest engine reported by Windows. Memory is an estimate of private allocations in the browser and its active WebView2 environments. Thresholds for browser memory or system RAM trigger unloading down to four recent tabs plus protected pages. These are soft targets. Unsaved data can be lost.
- Pulse is opt-in. It records foreground site time locally in 15-second increments, excluding Private. Reset it separately from history.
- Vault requires [Windows Hello desktop verification](https://learn.microsoft.com/en-us/windows/win32/api/userconsentverifierinterop/nf-userconsentverifierinterop-iuserconsentverifierinterop-requestverificationforwindowasync) on a supported Windows installation. Enter credentials manually or leave the password empty for a protected bookmark. Vault links open in Private. There is no password autofill. Locking uses the Windows PIN or biometrics. Enable startup lock before setting an idle timeout. Vault closes when you leave it and after a short timeout.
- Vault entries are encrypted using [DPAPI](https://learn.microsoft.com/en-us/windows/win32/api/dpapi/nf-dpapi-cryptprotectdata) for the current Windows user. Hello gates access in VANTA. It does not protect against local software running as that user. The browser lock is an interface lock. Only use test credentials in this unaudited preview.

## Other features

- The toolbar has adjustable shortcuts, an animated loading line and optional favicon accents. Use F11 to toggle fullscreen. Mica and Acrylic depend on Windows composition support. The interface respects reduced motion.
- Open the palette on a new tab to move the search and shortcut block, clock and resource meter. Pick Core, Zen or Flow, change size, font and opacity, then choose Done. Import and export store layout settings only. CPU and RAM show system usage sampled by VANTA.
- The Island shows system RAM, media or download progress. Choose a media tab for playback controls. Cover art depends on site metadata and image permissions.
- Use All tabs to select multiple pages, name and collapse groups, remove duplicates, save a set or unload background pages. Right-click a tab to close tabs on either side. Private tabs cannot be saved as sets.
- Session restore loads pages on demand. A loaded tab target in Settings is optional. Pinned, visible, audible, loading and actively downloading pages can exceed the target. Unloading can lose unsaved forms or page state.
- Shield can deny new permission requests per origin, clear cookies available to a URL, count blocked requests and restrict pop-ups. Cookie deletion may sign you out. Existing Windows or WebView2 permissions are separate.
- Open the three-dot menu for Windows screen clipping, the print dialog with PDF output, local QR codes, text reading, selection translation and bookmarks import. Use exported HTML from Chrome, Edge or Firefox, Chromium Bookmarks JSON or uncompressed Firefox JSON.
- The installer registers VANTA as an HTTP and HTTPS handler for the current user. Select it manually in Windows Default apps. Portable builds do not register handlers.

## Data and limitations
Unsigned preview software. Avoid sensitive accounts. No security audit, extensions or cloud sync. Pop-ups, sign-in flows and media may behave differently from a full Chromium browser.
Settings, bookmarks, up to 200 recent URLs, completed file names and optional session data live in plain JSON under %LOCALAPPDATA%\VantaBrowser. Notes, tasks, shortcut grids, saved layouts and Pulse totals also use this file. A separate local recovery file tracks non-private pages until normal shutdown unless clear-on-exit is enabled. Clearing history does not remove saved sessions, bookmarks or cookies. Saved sets and explicit site preferences also persist. The profile clearing command targets the space containing the current page. Private browsing excludes tabs from VANTA history and session restore. Downloaded files remain on disk.

Search uses the selected provider. Translation sends text or the page URL to Google only upon request. Weather sends an optional city to wttr.in. Startup release checks contact GitHub and can be disabled. Stable installer updates check the GitHub asset digest. Installed copies can opt in to applying a newer stable installer on exit. Portable and preview-only updates require manual downloads. Shield starts with built-in domains and periodically contacts easylist.to to cache plain domain rules from [EasyList and EasyPrivacy](https://easylist.to/). Simple unconditional domain and literal path-prefix rules are supported. Cosmetic rules, options and list exceptions are not applied. Per-origin exceptions disable blocking for that page. Lists and updates can be controlled in Shield. It cannot stop all ads or tracking.

## Build

Use Node.js 24, Rust stable for Windows x64 GNU and MinGW with windres. Run npm install, npm run build, node --test ultimate.test.mjs release.test.mjs genesis.test.mjs horizon.test.mjs infinity.test.mjs instruments.test.mjs, cargo test --locked and cargo build --locked --release. Run package.ps1 with the .NET Framework 4 compiler installed to bundle the x64 WebView2 loader and generate the installer and portable ZIP.

Generate a monochrome release card with node art.cjs followed by the version tag, layout number (0, 1 or 2) and a quoted English headline.
