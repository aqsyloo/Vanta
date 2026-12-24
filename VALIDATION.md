# VANTA 1.10.0 · Glass validation

## Windows

- The released 1.9.0 build reproduced two missed clicks at 6 and 35 px inside the 41 px address bar. Its input was 21 px tall. Clicking a suggestion also dismissed the list before navigation.
- Ran `check-address.cjs` against the release build in isolated WebView2 profiles at 100%, 125% and 150% browser scale. Verified top, bottom and center clicks, the search and site icons, Latin and Cyrillic input, Ctrl+L, Ctrl+K, Escape, calculator results, partial selection, rapid switches and arrow navigation. A loopback server received the selected URL.
- On a loaded page, checked native hit testing before, during and after showing suggestions. The list area moved to the shell while the rest of the child page stayed visible. The page regained its full area after navigation.
- Repeated 30 input and clearing cycles in each of two themes on the Carina background. No input blur or old full-screen animation fired during typing. Checked reduced motion and forced-color focus indication.
- Reviewed the English and Russian shell, wallpaper favorites and preview, Spotlight, privacy, tab overview and downloads. Checked active-tab and form sleep protection and simulated Nexus Eco, Monitor and Boost signals.
- Tested the installer in isolated directories with a temporary registry key. Verified 1.9.0 upgrade, repeat installation, backup and rollback, locked-file protection, removal and profile preservation. Compared both portable binaries against the release output.
- TypeScript check passed. All 81 Node tests and 22 Rust tests passed.

### Warm tab switching

Measured on one Windows PC with eight loaded loopback pages in each session. The table shows 120 switches per size after warmup. Timing runs from a scripted click to the next interface animation frame. It excludes network latency, web content rendering and display scanout.

| Session tabs | Median (ms) | p95 (ms) | Maximum (ms) | Above 16.67 ms |
| --- | ---: | ---: | ---: | ---: |
| 100 | 8.6 | 12.4 | 14.1 | 0 |
| 500 | 7.6 | 9.8 | 13.5 | 0 |
| 1,000 | 7.6 | 10.6 | 14.0 | 0 |

An earlier prototype reached 70 ms on one switch. Repeated runs in a single process showed that overlapping row shadow transitions increased frame times. Glass now uses one travelling highlight and skips repeated launches during fast switches. These measurements vary with workload and hardware.

## Mobile

- [Android workflow](https://github.com/aqsyloo/Vanta/actions/runs/51633796341) built debug and release APKs. After a temporary Maven rate limit, the retry passed. The emulator ran the debug build and checked image saving, tab search, short drag, both swipe directions, URL entry, offline reading, bookmarks, language persistence and tablet layout. The signed release APK passed v2 and v3 verification and matched the certificate from 1.9.0.
- [Apple workflow](https://github.com/aqsyloo/Vanta/actions/runs/51634771848) built the unsigned IPA with the VantaSearch widget. Inspected both binaries in the archive and reviewed start and tab screens from an English iPhone 16 Pro and a Russian iPad Pro 11-inch (M4). Both simulators used iOS 18.6.
- Both iPhone UI tests passed. Card gestures covered short drag, dismissal to either side, opening a card and returning to the grid. The image test used long press and the workflow verified a saved photo.

## Website

Checked eight chapters in two languages at 22 viewport sizes using Edge. Verified the four package links, device comparison, 1080p film, reduced motion and fallback graphics. All 35 scenes delivered live worker frames.

## Limits

Mobile checks used simulators and an emulator. The Apple tests exercised the material fallback. Native glass on newer OS versions, physical devices, display refresh behavior and physical LAN transfers were outside this test run. The IPA requires signing of the app and widget. Windows packages are unsigned.
