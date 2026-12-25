# VANTA 1.12.0 · Obsidian validation

## Windows

- TypeScript, the production bundle, 87 Node tests and 23 Rust tests passed. The new cases cover protected duplicates, fragment and space boundaries, missing idle timestamps, 1,000 matches and profile selection. Command search preserves previous aliases.
- Checked mixed Cyrillic and Latin input, full-height address clicks, rapid switching, partial selection, engine changes with the mouse and Alt+Down, Escape, Ctrl+L, calculator and suggestions at 100%, 125% and 150% browser scale. Input coordinates stayed fixed within each run. A selected suggestion reached the local HTTP server.
- Captured both interface languages. Tested all four finishes, wallpaper-only mode and recovery with Escape. Reopened the layout panel to verify the current finish. Checked folder shortcuts and overnight Focus hours.
- Opened a disposable secondary profile, verified that a second launch of that slot exited and that the default profile folder was untouched. Checked keyboard selection in settings search and reviewed a matching pair in Tabs. Opened all six new Tools shortcuts.
- Simulated Nexus Eco, Boost and Monitor. The editing, active tab and background sleep guard tests passed. This does not measure game FPS.
- Exercised the installer with a disposable registry key and directories. Checked installation, update from 1.11.0, migration, injected failure and rollback, locked files, uninstall and profile retention.

## Windows performance

One comparison run of the published 1.11.0 portable build and the 1.12.0 release candidate on the same PC. The last changes after this measurement were command aliases, shortcuts in Tools and caching the list of cleanup candidates. Each session had eight warm local pages. The script clicked 128 times, discarded eight warm-up samples and timed the next interface animation frame. The figures exclude network latency and site rendering. Lower times are better.

| Session size | Prism median / p95 (ms) | Obsidian median / p95 (ms) | Obsidian max (ms) |
| ---: | ---: | ---: | ---: |
| 100 | 6.70 / 9.6 | 6.50 / 10.0 | 13.2 |
| 500 | 6.75 / 9.1 | 7.10 / 10.3 | 12.4 |
| 1,000 | 7.05 / 9.6 | 7.00 / 9.3 | 12.7 |

Results vary. At 500 tabs both the median and p95 were higher in Obsidian. These figures cannot establish a consistent speedup or a guaranteed refresh rate.

A separate stress check alternated three local pages 3,000 times and opened and closed the tab list 50 times. After forced collection at 600-switch intervals, UI JavaScript heap readings were 5.64, 5.71, 5.76, 5.79 and 5.80 MiB. All five samples had 189 DOM nodes and 206 listeners. This is a short check of the UI heap. It excludes native WebView memory, page heaps and GPU allocations. Long-duration behavior, launch time, and physical high-refresh displays still need measurement.

## Mobile

- [Android](https://github.com/aqsyloo/Vanta/actions/runs/51694606160) built the preview and release targets, checked package IDs and version code 11200 and ran on an emulator. Tests include address entry, tab search, short drag, both swipe directions, close button, bookmarks, language persistence, a tablet viewport and long-press image saving. The locally signed release APK passed verification with the 1.11.0 certificate.
- [Apple](https://github.com/aqsyloo/Vanta/actions/runs/51693971323) built an unsigned IPA and simulator targets. The iPhone 16 Pro simulator on iOS 18.6 passed both UI tests for card gestures and saving an image by long press. The iPad Pro 11-inch M4 simulator on iPadOS 18.6 passed layout checks for Home and the grid. The mobile sources match the tested revisions.
- No physical mobile device, iOS 26+ native glass path, live two-device transfer, site-specific video compatibility or real game integration was verified. The Windows builds are unsigned. The IPA requires signing the application and its search widget.

## Website and presentation

- Tested 22 viewport sizes across eight chapters in both languages in Edge. Checked fallback mode, all 35 wallpaper previews, download destinations, the device comparison, seven interactive Obsidian preview states and six sizes for the design page in each language.
- Decoded all 1,800 H.264 frames at 1920 × 1080 and 60 fps with stereo AAC. Verified 30-second playback in Edge and pause on closing the player. The film uses VANTA screenshots and the existing VANTA instrumental generated with Sound.
