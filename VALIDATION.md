# VANTA 1.1.0 Aurora validation

## Windows x64

- TypeScript check, production bundle, locked Rust release build, 12 Rust tests and 43 Node tests passed.
- Separate local test profiles covered all seven WebGL planet previews, 39 gallery choices, 12 earlier animated scenes, preset import and export, Cinema Mode on and off on a local video element, and tab snapshots while the new tab address bar has focus.
- Verified private history, recovery exclusions, Safe Mode, selective recovery, search, diagnostics, bookmark import, reset and the offline error page. A localhost transfer covered Gaming pause, scheduling, manual pause, resume, file category, receipt and size.
- Public pages for YouTube, Twitch, Discord, Telegram, Google, Steam and Spotify returned titles. Login, protected playback, calls, purchases and individual site controls were outside these checks.
- Setup smoke tests covered install, upgrade, backup, rollback, locked files, RC import conflicts and uninstall with profile preservation. An isolated 1.0.0 profile opened in 1.1.0 with its bookmark and language intact. The saved library backup matched the original SHA-256. The portable ZIP payload passed its integrity check.

## Local measurements

Three fresh profiles per version opened the same eight localhost pages. The launch interval ends when the automation client sees the first local page title. Committed private memory is the sum for the process tree five seconds after visiting the eight pages.

| Build | Launch samples (ms) | Private memory samples (MiB) |
| --- | --- | --- |
| 1.0.0 | 929, 899, 903 | 599, 595, 596 |
| 1.1.0 | 888, 888, 878 | 576, 577, 582 |

With 1,000 session entries, eight pages were loaded and 992 stayed on standby. Across 48 measured switches after warmup, the interval from a tab click to the next animation frame was 7.8 ms at the median and 10.3 ms at the 95th percentile. The test measures browser UI timing. Page rendering and network load can take longer.

These are short tests on one Windows machine. Results depend on hardware, WebView2, cache state, system load and websites. A full day of Aurora use and background CPU/GPU savings have not been measured. The binaries are unsigned.

## Website

The planet tour passed 22 viewport checks plus animated navigation, modal and playback checks in Edge. The English and Russian demo and archive passed interaction and width checks at 320×568, 390×844, 667×375, 768×1024 and 1440×900. The 31-second film decoded as H.264 1920×1080 at 30 fps with stereo AAC. The demo transfer is simulated. The release archive shows a local list when GitHub is unavailable.

[Previous validation](https://github.com/aqsyloo/Vanta/blob/v1.0.0/VALIDATION.md)
