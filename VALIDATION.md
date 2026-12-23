# VANTA 1.2.0 Nebula validation

## Windows x64

- TypeScript check, production bundle, locked Rust release build, 12 Rust tests and 50 Node tests passed.
- Isolated profiles covered six new scenes, a gallery with 45 entries, preset import and export, tab snoozing, snapshot recovery, dark styling and reading progress on a local page.
- In a 1920×1080 window with a localhost tab, the upper bars showed an uninterrupted background at the former rectangle edges near x=558 and x=1319. The original search results page was not part of this test.
- Verified private history, recovery exclusions, Safe Mode, selective recovery, search, diagnostics, bookmark import, reset and the offline error page. A localhost transfer covered Gaming pause, scheduling, manual pause, resume, file category, receipt and size.
- Public pages for YouTube, Twitch, Discord, Telegram, Google, Steam and Spotify returned titles. Login, protected playback, calls, purchases and individual site controls were outside these checks.
- Setup smoke tests covered install, upgrade, backup, rollback, locked files, RC import conflicts and uninstall with profile preservation. An isolated 1.1.0 profile opened in 1.2.0 with its bookmark and language intact. The saved library backup matched the original SHA-256. The portable ZIP payload passed its integrity check.

## Local measurements

Three fresh profiles per version opened the same eight localhost pages. The launch interval ends when the automation client sees the first local page title. Committed private memory is the sum for the process tree five seconds after visiting the eight pages.

| Build | Launch samples (ms) | Private memory samples (MiB) |
| --- | --- | --- |
| 1.1.0 | 888, 888, 878 | 576, 577, 582 |
| 1.2.0 | 910, 834, 1209 | 610, 603, 601 |

Aurora launch and memory samples came from its earlier release run. The newer samples show higher medians for both launch time and memory use. These short runs do not establish an overall performance improvement.

### Tab switching on one 165 Hz display

We compared the two versions in paired runs with eight pages loaded and all remaining session entries on standby. Each run used eight warmup switches and 48 measured switches. Values in milliseconds show the median and 95th percentile from a click until the active tab style changed or the next animation frame was requested by the test and its callback ran. Page content may take longer to render.

| Entries | Aurora active style | Nebula active style | Aurora next frame | Nebula next frame |
| --- | --- | --- | --- | --- |
| 100 | 5.9 / 9.4 | 4.4 / 7.1 | 12.8 / 20.0 | 9.8 / 14.2 |
| 500 | 5.7 / 7.5 | 5.1 / 7.2 | 10.9 / 14.8 | 10.9 / 16.0 |
| 1,000 | 5.9 / 8.5 | 4.8 / 7.5 | 10.6 / 15.0 | 10.8 / 16.0 |

Frame scheduling tests at 144, 165 and 240 Hz used simulated timestamps. Actual animation rates depend on the display, GPU and WebView2. Background CPU and GPU savings have not been quantified. A 24-hour memory test was still running when these notes were written. The binaries are unsigned.

## Website

The planet tour passed 22 viewport checks plus animated navigation, modal and playback checks in Edge. The English and Russian demo and archive passed interaction and width checks at 320×568, 390×844, 667×375, 768×1024 and 1440×900. The orbital map and gallery were checked in both languages across the same five viewport sizes. The 31-second film decoded as H.264 1920×1080 at 30 fps with stereo AAC. The demo transfer is simulated. The release archive shows a local list when GitHub is unavailable.

[Previous validation](https://github.com/aqsyloo/Vanta/blob/v1.1.0/VALIDATION.md)
