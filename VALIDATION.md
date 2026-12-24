# VANTA 1.11.0 · Prism validation

## Windows

- The TypeScript check, production bundle, 22 Rust tests and 84 Node tests passed. Schedule tests include overnight sessions, exact boundaries and invalid times.
- Ran `check-address.cjs` in isolated WebView2 profiles at 100%, 125% and 150% browser scale. Verified top, bottom and middle clicks, Cyrillic and Latin input, Escape, Ctrl+L, calculator results and partial selection. Clicking the provider or pressing Alt+Down preserved the draft and selection. Input bounds stayed fixed across focus changes. The local HTTP server received the selected URL.
- Exercised Home and Wallpaper Studio in English and Russian. Verified search position, wallpaper-only mode and recovery with Escape. Selected a folder and opened a local page. Opened Tools, enabled a schedule from 23:30 to 06:20, reopened Focus and checked the saved settings.
- Background sleep, editing guards, active tab protection and simulated Nexus modes passed. Tested installation, update from 1.10.0, migration, rollback, locked files and uninstall with a disposable profile.

### Frame timing

120 switches per session with eight local pages loaded. These numbers measure the interval from a click to the next interface frame on one Windows machine. They exclude website loading and do not establish monitor refresh rates.

| Session tabs | Median (ms) | p95 (ms) | Max (ms) |
| --- | ---: | ---: | ---: |
| 100 | 7.25 | 8.8 | 9.4 |
| 500 | 7.1 | 8.6 | 9.7 |
| 1000 | 7.3 | 8.7 | 10.5 |

## Mobile

- [Android](https://github.com/aqsyloo/Vanta/actions/runs/51662598846) built both variants. On the emulator the preview build passed launch, search, bidirectional tab swipes, close, bookmarks, language persistence, tablet layout and long-press image saving. The release APK uses the same signing certificate as 1.10.0. Verified v2 and v3 signatures.
- [iPhone simulator](https://github.com/aqsyloo/Vanta/actions/runs/51661787593/job/159692583360) passed tab gestures and long-press image saving on iPhone 16 Pro with iOS 18.6. The device build was checked for arm64, phone and tablet support, version, photo permission text and the embedded widget. [Apple follow-up](https://github.com/aqsyloo/Vanta/actions/runs/51664696358) repeated both iPhone tests successfully and verified the start page and tab grid on an iPad Pro 11-inch M4 simulator with iPadOS 18.6.
- Physical mobile devices and the iOS 26 native glass rendering path were not tested. The unsigned IPA requires signing the application and its embedded widget. The Windows packages have no Authenticode signature.

## Website and film

- Tested the bilingual site in Edge, with 22 viewport sizes across eight chapters. Checked fallback mode, all 35 wallpaper previews, the device comparison, glass slider and download destinations.
- Decoded 900 H.264 frames at 1920 × 1080 and 30 fps with 48 kHz stereo AAC. Verified 30-second playback metadata in Edge, playback start and pause on closing the player. The film uses VANTA screenshots and an original instrumental soundtrack generated with Sound.
