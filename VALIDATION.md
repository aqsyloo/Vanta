# VANTA 1.13.1 Silk for Windows

- Reproduced the loss of keyboard focus on the first address click after a link navigation in the 1.13.0 portable package. The 1.13.1 portable package passed the same test. Both runs used isolated profiles and a local HTTP server.
- Run `node check-address.cjs --native` on an interactive Windows desktop. The test disables CDP focus emulation, sends mouse messages to the actual WebView2 children and types into the window with native keyboard focus. It checks full selection, caret placement, dragging a range from an unfocused field, replacement, Escape, the Ctrl+L and Ctrl+K host dispatch path, Enter and another edit after a second navigation. Shortcut dispatch is simulated, not a physical key combination.
- The release executable passed that test and the regular address suite at 100%, 125% and 150% WebView2 scale. The fixture does not depend on a public site.
- TypeScript, production UI bundle, 24 Rust tests and 91 Node tests passed. Checked English and Russian downloads and the desktop and phone layouts with `check-continuum.cjs`.
- Verified installation and upgrade from 1.13.0, backup and rollback, locked-file protection, uninstall and profile preservation in isolated paths. Windows packages are unsigned. The 1.13.0 Android and iOS downloads are unchanged.

# VANTA 1.13.0 Silk

## Windows

- TypeScript no-emit check, production UI bundle, 24 Rust tests and 91 Node tests passed.
- Checked input focus, typing, Escape, partial selection, engine switching, calculator, keyboard and mouse suggestions at 100%, 125% and 150% scaling. The address field stayed at one measured position per scale.
- Tested the English and Russian interfaces using disposable profiles. Captured the four finishes across three Favorites layouts. Verified name and avatar edits, a second profile instance guard, settings search, Smart Tabs selection, duplicate review, daily Focus hours, bookmark folders and six Tools actions.
- A 155-tab recovery fixture showed 60 entries, expanded to 120 and supported selecting 52 work tabs. Active only restored tab 7.
- Tested Cinema UI wheel filtering in isolation and the native hide/reveal path with fixed signals from a local page. The WebView2 test connection exposed only the shell, so the complete hardware scroll interaction was not automated. Rust tests cover the automatic preview URL policy. Live remote hover behavior was not verified on arbitrary websites.
- Checked simulated Nexus Eco, Monitor and Boost states, active-tab protection, edited forms and background tab sleep. No game FPS, physical network handoff or high-refresh display measurements were taken.
- Repeated 3,000 tab changes and 50 panel cycles in the shell. After forced collections, the sample at 600 switches had 189 DOM nodes, 206 listeners and a 5.70 MiB JS heap. At 3,000 it had 189 nodes, 206 listeners and a 5.86 MiB heap. This short run cannot exclude long-term leaks or measure native and GPU memory.
- Exercised setup, upgrade from 1.12.0, pre-upgrade backup, rollback, locked-file protection, uninstall and profile preservation in isolated paths. Setup and ZIP are unsigned.

## Tab switching

Each row shows the median and 95th percentile in milliseconds from click to the next interface frame. The final paired run used the same Windows computer and local WebView2 runtime, a checksum-verified 1.12.0 ZIP, and the 1.13.0 release executable. Each test warmed eight local pages and sampled 120 switches. Session size includes unloaded tabs. Network delay and page paint are excluded.

| Session size | Obsidian 1.12.0 | Silk 1.13.0 |
| --- | --- | --- |
| 100 | 6.80 / 9.40 | 6.85 / 9.90 |
| 500 | 7.80 / 11.00 | 6.20 / 8.40 |
| 1,000 | 8.10 / 11.20 | 6.80 / 10.10 |

An earlier development build measured 7.35 ms versus 7.00 ms at 500 tabs. The final build caches the strip's color calculations, reuses position indexes and combines visibility checks during rapid switching. Timings vary with machine load. The 100-tab result shows no improvement.

## Mobile

- [Apple build and UI checks](https://github.com/aqsyloo/Vanta/actions/runs/51703289458) passed. Captured the start page and overview on iPhone 16 Pro and iPad Pro 11-inch M4 simulators running 18.6. iPhone tests for card gestures and long-press image saving passed. The IPA requires signing of both the app and its widget.
- [Android build and emulator tests](https://github.com/aqsyloo/Vanta/actions/runs/51703551152) passed. The emulator used the debug variant. The distributed APK was signed separately from the release variant, verified with v2 and v3 signatures, and matched the 1.12.0 certificate.
- No physical mobile device was used. The screenshots show the available system materials. Newer OS glass rendering, battery use, DRM playback and real-world gesture latency may differ.

## Website

- Checked 22 viewport sizes in both languages across eight stops, desktop and mobile layouts, fallback rendering and all 35 wallpaper previews. The Studio comparison has 12 start-page combinations and three panel views. Verified all 15 views in each language and layout widths from 320 to 1440 pixels.
- Decoded the complete 1,800-frame H.264 presentation at 1920 × 1080 and 60 fps. The site player reported a 30-second duration and paused after the dialog closed. The soundtrack reuses an existing VANTA track, trimmed and retimed for this cut.
