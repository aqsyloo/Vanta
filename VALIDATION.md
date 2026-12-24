# VANTA 1.8.0 Spectra validation

## Windows x64

- Passed 78 Node tests, the TypeScript check and 18 Rust release tests. The Rust suite includes local TLS handoff, device approval, replay protection, batch limits and reading position validation.
- Used isolated English and Russian profiles for the shell, screens, wallpaper gallery, favorites and per-scene controls. A separate check selected the Vivid preset and verified the intensity setting.
- Exercised install, upgrade, backup, injected failure rollback, locked file protection, uninstall and profile preservation with a disposable registry key. Ran the 1.7.0 and 1.8.0 portable ZIPs against the same test profile and checked three restored tabs, wallpaper 17 and backup bytes.
- Sent a synthetic PNG with “VANTA Spectra 12345” through the Lens handler and got an exact match from Windows OCR. Language availability depends on the Windows installation. The cloud translation step was not exercised.
- Selected 120, 144, 165 and 60 Hz as reference budgets and recorded a five-second browser UI sample. This changes the reference line, not the physical refresh rate. Physical display modes were not independently tested.
- Verified that the gesture handler initialized in VANTA and checked vertical gestures, remapping and disabling on a local Edge test page.
- Confirmed the sleep guard for active and edited pages and simulated Nexus Eco, Monitor and Boost modes.

### Tab switching

Each row covers 120 switches in a single test environment, eight warm local pages per session. The interval ends on the next browser interface frame. It excludes network time and the page's own rendering. Measurements on other machines will differ.

| Session tabs | Median (ms) | p95 (ms) | Maximum (ms) | Above 16.67 ms |
| --- | ---: | ---: | ---: | ---: |
| 100 | 9.95 | 13.9 | 16.0 | 0 |
| 500 | 9.40 | 13.0 | 17.3 | 1 |
| 1000 | 9.85 | 14.2 | 15.9 | 0 |

## Website

- Ran `node check-spectra.cjs` in Edge with local HTTP. The layout check covers 22 viewport sizes, both languages and all eight chapters. It also checks short wheel gestures, rapid arrow keys, mobile viewport changes, reduced motion and a no-WebGL fallback.
- Ran `node check-continuum.cjs` for the gallery, interactive demo, player, platform comparison, archive and package names.
- Reviewed intermediate frames of the flight and exported a 1920 × 1080 preview with a fixed 60 fps clock. Export frame rate is independent of real-time performance on a visitor's device.

## Mobile

- [Android run](https://github.com/aqsyloo/Vanta/actions/runs/51558503963) built debug and release variants. Emulator checks used the debug variant for tab search, short drag, dismissal in both directions, closing, image saving, bookmarks, language persistence and tablet layout. The release APK was signed separately. Its v2 and v3 signatures verified and its certificate matched the previous 1.7.0 release.
- [iPhone job](https://github.com/aqsyloo/Vanta/actions/runs/51571620706/job/159391482011) built the unsigned IPA and captured the compact toolbar and grid in English on an iPhone 16 Pro simulator with iOS 18.6. XCTest checked short drags, swipe dismissal to both sides, opening a card, returning to the grid, selecting again and saving an image by long press. The photo check also looked for a new file in the simulator's DCIM directory.
- [iPad job](https://github.com/aqsyloo/Vanta/actions/runs/51574151746/job/159399875739) launched the app in Russian on an iPad Pro 11-inch M4 simulator with iOS 18.6. Checked the tab strip and overview screenshots. The iPad job in the original matrix was cancelled in the queue, so this run used a separate iPad-only matrix with identical iOS sources.
- The Apple checks used simulators. Physical iOS 27 devices, frame pacing on hardware and a real phone-to-PC file or media handoff were not tested. The exported tab animation preview uses screenshots and the transition timing curve. It is not a hardware recording.

---

# VANTA 1.7.0 Continuum validation

## Windows x64

- All 78 Node tests, the TypeScript check and all 17 Rust release tests passed. The English and Russian UI checks used isolated profiles.
- Exercised Windows setup in a temporary directory and isolated registry key. Checks covered Russian and English labels, layout, progress and completion screens, payload integrity, upgrade, backup, injected failure rollback, locked files, uninstall and profile preservation. The progress screenshot uses a simulated 63% state.
- Ran the 1.6.1 and 1.7.0 portable ZIPs in sequence against the same test profile. The check covered the session, pinned actions, saved data, backup bytes and migration from wallpaper 57 to 17. The installed Windows profile was left untouched.
- The active tab and a modified form stayed awake. Resetting the guard allowed background sleep. Nexus Link tests simulated Eco, Boost and Monitor modes. The Connect tests covered approval and group transfers locally. No physical phone-to-PC pairing or battery endurance test was performed.
- The following results measure a synthetic click to the next animation frame of the browser UI on one Windows machine. Each run used eight warm local pages, eight warm-up switches and 120 measured switches. Session size counts tab entries. These numbers exclude network and web page rendering.

| Session entries | Median (ms) | P95 (ms) | Worst (ms) | Over 16.67 ms |
| --- | ---: | ---: | ---: | ---: |
| 100 | 8.8 | 12.5 | 15.0 | 0 |
| 500 | 9.55 | 13.4 | 17.3 | 2 |
| 1,000 | 9.6 | 14.6 | 18.5 | 3 |

## Mobile

- The [Android workflow](https://github.com/aqsyloo/Vanta/actions/runs/51552401023) built both variants. Its emulator used the preview variant to check launch, tab search, short drags and swipes in both directions, closing tabs, bookmarks, language persistence, restart, tablet layout and saving an image by long press. The release variant was signed separately. Its v2 and v3 signatures verified and its certificate matches the published 1.6.1 APK.
- The [Apple workflow](https://github.com/aqsyloo/Vanta/actions/runs/51551598306) checked the arm64 binary, bundle version, device families, photo permission description and IPA integrity. The iPhone simulator exercised tab gestures and saved a photo after a long press. Add-only photo access was granted before the test and a new file was confirmed in DCIM. The iPad simulator check covered launch and opening the tab grid.
- No physical mobile devices were used. The Android 8 and 9 document picker, denial of photo access, biometric prompts and installation of a user-signed IPA still need device coverage.

## Website

- Local Edge checks covered English desktop (1440 × 900) and Russian mobile layout (390 × 844) with reduced motion. The gallery produced 20 distinct canvas samples. The checks also covered the WebGL fallback, device screenshots, film playback and four package links.
- The 25-second silent 1920 × 1080 H.264 film was decoded to verify the media stream.

---

# VANTA 1.6.1 Eclipse X validation

- The [Android emulator run](https://github.com/aqsyloo/Vanta/actions/runs/51469581984) long-pressed an embedded image in a regular tab, selected Save image, checked for a new PNG in Pictures/VANTA and confirmed that the browser controls were still available. The release APK uses the same signing certificate as the prior release. Android 8 and 9 use the system picker, which was not tested on a device.
- In the [Apple simulator run](https://github.com/aqsyloo/Vanta/actions/runs/51483523074), an iPhone 16 Pro running iOS 18.6 long-pressed an embedded PNG, tapped Save to Photos and kept the browser running. PhotoKit reported success and the simulator recorded IMG_0007.PNG in DCIM. Add-only access was pre-granted. The iPhone tab gestures also passed. The iPad Pro 11-inch simulator checked launch and the tab overview only. The site uses the [earlier 1.6.1 iPad capture](https://github.com/aqsyloo/Vanta/actions/runs/51477240385) because the final screenshot caught the transition. The unsigned IPA requires signing.
- Windows x64 passed 73 Node tests, 16 Rust tests, TypeScript checks, a locked release build and the isolated installer checks for upgrade, rollback and uninstall. A right-click on a local PNG reached the page, VANTA did not intercept it with its custom menu, and the browser stayed open. The native file dialog was not automated. The release executable SHA-256 is `4E68267CAC0F50AC2C6403644CD8D08099D792C4FB1588FD6D83390F5EFE4983`.
- Both language versions of the download page were checked at desktop and mobile sizes. The gallery, feature flight and seven WebGL demos were exercised in Edge.
- No physical mobile devices or user crash logs were available for this patch.

# VANTA 1.6.0 Eclipse X validation

- Windows x64 passed the TypeScript check, the locked Rust release build, 16 Rust tests, 73 Node tests, WebView2 checks for active tabs, duplicate tabs, independent playback, editing and background protection, and an isolated installer upgrade, rollback and uninstall. Connect transferred 4 MiB, merged bookmarks and tested approval and device removal. The gallery presented 57 scenes.
- The Android 15 emulator opened the grid by swiping up on the address bar. It exercised the browser menu, wallpaper selection, short and full card swipes, pinning, undo, offline reading and the tablet layout. The release signature matches the existing Android identity.
- The iPhone and iPad simulators captured the start page and tab grid. The Apple device build requires signing.
- The Windows release executable SHA-256 is `1480BFF7C69B9D894515111A07709E226B140EA91029810468877BBEA8FC7371`. The [Android emulator run](https://github.com/aqsyloo/Vanta/actions/runs/51467601758) and [Apple simulator run](https://github.com/aqsyloo/Vanta/actions/runs/51455694722) tested the mobile sources included here.
- The interactive demo rendered seven distinct scenes in Edge at desktop and mobile sizes. The Vault form checks used synthetic records and intercepted requests in Edge. They cover the three platform scripts, matching origins, ports, hidden fields, disabled fields and off-site form actions.
- No physical biometrics, real-device battery life, sustained high-refresh performance or four-hour soak were measured for this release. Android Flow previews are script-free. Apple preview and Android browser storage differ. Android and Apple use simplified versions of the desktop scenes.

# VANTA 1.4.0 Phantom validation

## Windows x64

The tested vanta.exe has SHA-256 `C87496360A679B819629A7758373E587A608A643BF2F3A2DC326FB4F3C24C2B0`. The Windows release uses the normal VantaBrowser profile. The tests used isolated profiles.

- The production UI, TypeScript check, locked Rust release build, 14 Rust tests and 69 Node tests passed.
- Compared the installer and portable ZIP payloads to the release files. Tested installation, locked files, rollback, migration, upgrade and removal with profile preservation. Tested the 1.3.0 to 1.4.0 ZIP upgrade and verified the backup bytes, bookmarks, notes, language, toolbar choices and update preferences.
- Exercised English at 100% and Russian at 175%. Checked a page body match, exclusion of editable text, duplicate handling, group recovery, MP4 and WebM decoding, wallpaper pause, stardust, two media sources, volume, seeking and picture-in-picture.
- Checked form protection, background sleep, the active tab and the Nexus bridge with a separate Nexus profile. A local paddle game ran during the test. The fullscreen event was simulated. Automatic foreground detection with a third-party game remains unverified.
- The four-hour memory test was stopped early and is not included in the passed tests. Run `node check-soak.cjs` to sample private memory during four hours of local reloads. A successful exit checks duration, process exit, request count and sample count. Inspect memory trends separately.

## Switching measurements

Each run includes eight loaded local tabs and 120 measured switches. Session size includes unloaded entries. These are elapsed times from click to the next animation frame. They exclude website loading and do not measure display latency.

| Session entries | Median (ms) | p95 (ms) | Maximum (ms) | Above 16.67 ms |
| ---: | ---: | ---: | ---: | ---: |
| 100 | 9.60 | 13.7 | 19.7 | 1 |
| 500 | 7.80 | 14.1 | 15.5 | 0 |
| 1000 | 11.90 | 20.3 | 40.4 | 17 |
| 1000 repeat 1 | 9.65 | 13.8 | 16.1 | 0 |
| 1000 repeat 2 | 8.10 | 13.0 | 14.0 | 0 |

The first 1,000-entry run exceeded a 60 Hz frame budget repeatedly. The two repeats stayed inside it. These samples do not establish a guaranteed frame rate or a speedup over Velocity.

## Apple platforms

[Xcode build and launch checks](https://github.com/aqsyloo/Vanta/actions/runs/51391717287) passed. The workflow verified the arm64 device binary, device families, version and IPA archive. It installed and launched the simulator app on iPhone in English and iPad in Russian. The start screens were inspected. No physical iPhone or iPad was tested. The [iOS project](ios/README.md) describes signing for distribution.

## Android

[The Android build and emulator checks](https://github.com/aqsyloo/Vanta/actions/runs/51397815343) passed. The job verified the debug APK signature, package, minimum SDK and version, then installed it in an Android 15 emulator. Checks covered two tabs, opening example.org over HTTPS, adding a bookmark, switching to Russian, a cold restart and restoring the bookmark on a tablet-sized display. Screenshots confirmed both layouts. No physical Android device was tested. The tested APK has SHA-256 `3708e4bab88aec53429aeee14a5c592f4a715de92a846d091f580c6711e81a14`.

---

# VANTA 1.3.0 Velocity validation

Tests used dedicated Windows x64 profiles. The release candidate used VantaVelocityRC. The final installer and portable build use the stable VantaBrowser profile.

## Stable packages

- Production UI bundle, TypeScript, locked Rust release build, 13 Rust tests and 62 Node tests passed.
- Compared SHA-256 for the executable, WebView2 loader, privacy notice and third-party notices inside both packages with the original build files.
- Ran the published 1.2.0 installer payload and the 1.3.0 installer payload against the same isolated install directory and test registry keys. Verified the new version, profile preservation, shortcuts, file locking, rollback with an injected failure and removal. Also passed the legacy 0.9.9 registration test.
- Ran the public Nebula ZIP and the Velocity ZIP in order against one test profile. Verified the bookmark, note, language, update preference, toolbar migration and pinning. Matched the pre-upgrade library and an opaque vault fixture byte for byte with the snapshot. No personal data was used.
- Verified editing protection, release of the guard on navigation, active tab protection and background sleep. The real Nexus app exchanged link state with Velocity. Manual Boost and a simulated fullscreen event both enabled and cleared Boost. The separate fullscreen game fixture did not receive foreground focus on this desktop. Automatic Windows foreground detection during gameplay remains unverified.

## Tab switching

One run of `node check-switch.cjs` per session size on one 165 Hz Windows display. Eight local tabs were loaded. Each run used eight warm-up clicks followed by 120 switches. Selection ends when the active CSS class changes. Frame time ends at the next requestAnimationFrame callback. These timings exclude page readiness, network latency and physical display presentation.

| Session entries | Selection median | Selection p95 | Frame median | Frame p95 | Frame max | Frames over 16.67 ms |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 1.9 ms | 3.4 ms | 8.4 ms | 13.8 ms | 20.4 ms | 1/120 |
| 500 | 2.1 ms | 3.8 ms | 10.1 ms | 14.2 ms | 31.7 ms | 2/120 |
| 1,000 | 1.9 ms | 3.3 ms | 8.7 ms | 14.2 ms | 27.2 ms | 2/120 |

Performance varies with hardware and site load. No physical 60, 120, 144 or 240 Hz display was tested.

## Release candidate checks

- Opened 50 command entries in Russian. Exercised primary panels, pinning and six settings categories in English and Russian at simulated WebView2 scale factors of 100%, 125%, 150% and 175%.
- Opened the public YouTube, Twitch, Discord and Telegram Web pages. Ran a local WebRTC call with synthetic audio and video in a fullscreen VANTA window. The receiver decoded 108 frames. No signed-in calls, hardware devices or protected streams were tested. A page request for fullscreen without a user gesture was denied.
- Verified selective recovery with an interrupted-session fixture, filtering invalid and private entries. Checked history isolation and a 128 MiB localhost download with scheduling, Gaming hold, manual pause, resume, receipt and file size.
- During a ten-minute run the local page loaded 198 times and VANTA exited normally. Process tree private bytes were 393,953,280 at the first sample and 390,963,200 at the last. Longer sessions and real sites can behave differently.

## Distribution

The Windows packages are unsigned. Check SHA256SUMS.txt before installing. The browser only stages stable upgrades with explicit opt-in in the standard installation directory. The opt-in is off by default. Direct upgrades were tested separately from live update delivery.
