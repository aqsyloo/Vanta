# VANTA 1.3.0 Velocity Beta 2 validation

## Windows x64, isolated profiles

- Production bundle, TypeScript, locked Rust release build, 12 Rust tests and 62 Node tests passed.
- Checked all 50 catalog entries in Russian and primary sections in English. Verified five default toolbar buttons, eight quick actions, pinning and unpinning, six settings categories, legacy search terms, optional shortcuts below the new tab search box and a single Nexus Link toggle. A localhost page marked as French triggered the translation action in Russian and English.
- Checked edited form protection, background sleep and navigation reset with `node check-switch.cjs guards`. Simulated Nexus status files covered the Eco, Boost and Monitor only transitions. An earlier build during this iteration also passed the download pause, resume, receipt, history and private tab smoke tests.
- Ran Beta 1 and Beta 2 from separate extracted ZIPs against the same temporary profile. The second version retained the test bookmark, note, language and customized button order. Pinning a new command updated the profile.
- Verified installer and ZIP payload SHA-256, installation, upgrade, locked files, rollback after an injected error and uninstall with a separate test registry path. A stable profile fixture remained unchanged.

## Latency in milliseconds

One local run of `node check-switch.cjs` per session size on the same PC. Eight warm localhost tabs, eight warm-up clicks and 120 measured switches per size. Each cell gives the median and p95. Selection ends when the tab gains its active CSS class. Frame timing ends at the next requestAnimationFrame callback. Neither measurement includes network latency or page readiness.

| Entries | Beta 1 selection | Beta 2 selection | Beta 1 next frame | Beta 2 next frame | Beta 2 frames over 16.67 ms |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 1.8 / 3.2 | 1.7 / 2.8 | 8.4 / 13.9 | 9.0 / 13.0 | 1 / 120 |
| 500 | 2.0 / 3.1 | 2.0 / 3.4 | 9.2 / 13.3 | 9.1 / 14.3 | 2 / 120 |
| 1,000 | 1.85 / 3.2 | 1.7 / 2.9 | 8.5 / 14.6 | 8.35 / 12.4 | 1 / 120 |

The 500-entry p95 was higher in Beta 2. A separate 20.2-second minimized start page sample measured 0.052% of total CPU capacity across seven processes on twelve logical CPUs. These short measurements cannot establish a general performance or memory improvement. The Shift event filter was tested in isolation. Real keyboard hover previews on external sites, real games, physical 240 Hz displays, live media calls and extended sessions remain unverified.

---

# VANTA 1.3.0 Velocity Beta 1 validation

## Windows x64, isolated profiles

- Production bundle, TypeScript, locked Rust release build, 12 Rust tests and 57 Node tests passed.
- With eight saved local pages, page four opened first. Staged restore then opened five, six and seven. Under Boost with Performance Lab open, four remained awake and the three loaded background tabs slept.
- `node check-switch.cjs guards` exercised editing a local HTML input, keeping the draft and active page awake, sleeping an idle neighbor and resetting edit protection on navigation. A simulated Nexus status file exercised Eco, Boost and Monitor only. The media capture lifecycle was unit-tested with a mock stream.
- Tested the English and Russian Performance Lab and manual Boost reports, graph and interval controls, private history and recovery exclusions. A local file transfer covered scheduled and manual pause, Gaming hold, resume, category, receipt and size.
- SetupSmoke verified isolated installation, shortcuts, payload, upgrade, backup, injected failure and rollback, locked-file handling, uninstall and profile preservation. A separate stable profile fixture stayed intact. The installer and ZIP payload hashes matched the release files.

## Switching latency in milliseconds

One run per session size on the same Windows machine. `node check-switch.cjs` uses eight warm localhost tabs, eight warm-up clicks and 120 measured switches per size. Each cell shows the median and p95. Selection ends when the tab gains its active CSS class. Frame timing ends at the next requestAnimationFrame callback. These measurements exclude network time, page readiness and physical display latency.

| Session entries | Nebula selection | Beta selection | Nebula next frame | Beta next frame | Beta frames over 16.67 ms |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 4.6 / 7.4 | 1.8 / 3.2 | 11.2 / 17.5 | 8.4 / 13.9 | 0 / 120 |
| 500 | 4.2 / 6.4 | 2.0 / 3.1 | 10.5 / 15.1 | 9.2 / 13.3 | 1 / 120 |
| 1,000 | 4.7 / 7.1 | 1.85 / 3.2 | 11.2 / 16.2 | 8.5 / 14.6 | 3 / 120 |

Three additional runs reached a first local page title in 845, 799 and 786 ms from process launch. With eight loaded pages, private memory across the 20-process tree was 600, 608 and 599 MiB respectively. The short sample shows no clear improvement in memory consumption over Nebula. A separate minimized start page test measured 0.032% of total CPU capacity over 20.2 seconds with seven processes on twelve logical CPUs.

These are local observations. Real games, live calls, simultaneous use of Nexus, physical 240 Hz displays and a 24-hour soak remain unverified.

---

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
