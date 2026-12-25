# VANTA 2.0.0 Lumen

The [package manifest](SHA256SUMS.txt) covers the stable Windows setup and ZIP, signed Android APK and both unsigned Apple device archives. The Windows executable in the setup and ZIP is identical. The updater fallback uses the setup digest.

- Windows upgrade checks use a synthetic 1.16.0 profile. They check the original session in the pre-upgrade snapshot, restored tabs and the first-launch dialog. The installer copy test covers an optional RC library import with vault exclusion and existing-profile protection. No personal installation was changed.
- [Android](https://github.com/aqsyloo/Vanta/actions/runs/51844633122) builds both variants. The emulator uses the preview app ID. The published release APK uses the stable package ID and the same signing certificate as 1.16.0.
- [Apple](https://github.com/aqsyloo/Vanta/actions/runs/51844633092) builds the two device archives from the same arm64 executable. AppOnly excludes the widget. Simulator testing does not verify signing and installation on physical hardware.
- English and Russian Windows fixtures cover the panel modes, Dock targeting, interrupted Island transitions and reduced motion. A separate native pointer test covers selecting and editing the address after navigation.
- In three runs of 120 tab switches on the packaged Windows EXE, p95 ranged from 5.4 to 6.8 ms for UI feedback and from 13.9 to 14.8 ms to the next animation frame. Three of the 360 frame samples exceeded 16.67 ms. The test switched among eight loaded local tabs in a 1,000-entry session. The 10 ms frame target remains open.
- The [RC measurements](LUMEN-RC.md#rc-checks) cover loaded local pages. They do not establish monitor refresh rates, the timing of internet page loads or sustained performance under a long workload.

## Historical checks for VANTA 1.16.0 Glide

The stable release uses the four packages tested as RC2 without recompilation. [SHA256SUMS.txt](SHA256SUMS.txt) lists their SHA-256 digests. The focused checks below cover these packages. RC1 measurements and simulator runs are included as historical results only.

## Quick comparison

On one Windows PC, `node check-switch.cjs 1000` alternated between eight already loaded local pages in a session with 1,000 entries. After eight warm-ups it timed 120 selections in each candidate. The UI interval ends when the selected tab is committed. The frame interval includes the wait for the next animation frame. Neither measures page loading or monitor presentation.

| Build | UI median | UI p95 | Frame median | Frame p95 | Longest frame |
| --- | ---: | ---: | ---: | ---: | ---: |
| RC1 | 1.8 ms | 3.7 ms | 6.5 ms | 8.9 ms | 11.0 ms |
| RC2 | 1.5 ms | 2.8 ms | 6.3 ms | 8.5 ms | 10.8 ms |

One run per build is too short to establish a performance trend. RC2 missed the 6 ms median and 8 ms p95 frame targets. No interval exceeded 16.67 ms. The post-run process tree snapshots were 691.27 and 692.68 MiB respectively. They are not measurements of 100 idle pages. No extended idle, soak or stress run was performed for RC2.

## Focused RC2 checks

- The Windows executable in the setup and portable ZIP matched the tested binary (SHA-256 `C2FE9959E85FA279F95716072C6E206F393D7E0556F3D8B772F9B25F6D62725F`). Windows packages are unsigned. The isolated setup check covered upgrades from Relay, migration, backup, rollback, locked files and profile preservation on uninstall.
- TypeScript, 27 Rust tests and 105 JavaScript and TypeScript tests passed. These include the lazy wallpaper lifecycle, protected downloads, session restore, bookmarks and private tabs. The updater used local responses. The vault form checks exercised the three platforms' fill scripts on synthetic pages in Edge.
- Native Windows input at 100% scaling covered URL selection, caret placement, drag selection, replacement, Escape, shortcuts and a second navigation. Both interface languages passed tab switching, Dock, settings search, glass, gaming and simulated Link inbox checks. An isolated installed layout covered tab-local drafts, Trails and update staging and cancellation. The sleep guard check used simulated Nexus activity.
- [Android](https://github.com/aqsyloo/Vanta/actions/runs/51805596683) built the debug and release variants and passed the Java checks. The release APK uses version code 11601. The signing certificate matches RC1 and the APK passed v2 and v3 verification.
- [Apple](https://github.com/aqsyloo/Vanta/actions/runs/51806725159) built the universal iPhone and iPad device package and ran the Swift checks. VANTA and its search widget are 1.16.0 (18). Both require signing. RC2 did not run mobile simulators, emulators or physical devices.
- The interactive Glide demo was checked at 1440 × 900 and 390 × 844 with `node check-glide-site.cjs --quick`. The table on the demo still uses RC1 measurements. The stable update feed contains the installer digest in SHA256SUMS.txt.

# VANTA 1.16.0 Glide RC1

RC1 was tested in the release branch using the 1.16.0 production version. The candidate ZIP uses the same Windows executable. Its SHA-256 is `400B7B45AD5D79CC8542F08C0D757B9447A31BDD9C00327084108CECD0ECA790`.

## Desktop verification

- The Windows release build, TypeScript check, 27 Rust tests and 104 JavaScript and TypeScript tests passed. The PowerShell updater fixtures covered update channels, offline and rate-limit handling, changed metadata, integrity checks and downgrade prevention.
- `node check-address.cjs en --glide` and the Russian run exercised short and held switches, cancellation, search across unopened settings, material selection, Dock actions, a gaming preset and the Link inbox. The switch and Link event sequences used fixtures. A Rust loopback test exercised the local transfer protocol. A live exchange between a physical phone and PC remains unverified.
- Native input at 100%, 125% and 150% scaling covered URL selection, caret placement, drag selection, replacement, Escape and navigation. The reload scenario performed 500 consecutive reloads before an address edit and a new navigation. Relay and Mirage regression checks covered templates, drafts, trails, deferred reminders, staging and cancellation.
- The installer harness upgraded a 1.15.0 profile, tested migration, backup, rollback and locked files, and uninstalled without removing profile data. The installer and ZIP contain matching payloads. Windows packages are unsigned.
- The game test used simulated Nexus Eco, Boost and Monitor signals. The active page and the edited form stayed protected while an eligible background page slept. No game FPS or battery gain was measured.

## Windows performance

The table uses the portable builds on one Windows host. For each size, eight warm loopback pages were switched 120 times after eight warm-up clicks. Each cell reports the median of three runs of that statistic. The second pair reversed the order of the builds. The interval ends on the next shell animation frame. A site may still have work left to paint. Two ongoing stability sessions were common to both builds.

| Session entries | Relay median, ms | Relay p95, ms | Glide median, ms | Glide p95, ms |
| ---: | ---: | ---: | ---: | ---: |
| 100 | 6.55 | 9.60 | 6.35 | 8.60 |
| 500 | 6.70 | 9.70 | 6.40 | 9.60 |
| 1000 | 6.40 | 9.30 | 6.50 | 9.30 |

The separate stress test switched between eight warm pages in a 1,000-entry session 5,000 times. Its median was 7.0 ms, p95 was 10.2 ms, p99 was 12.4 ms and the longest interval was 18.2 ms. One interval exceeded 16.67 ms. The 6 ms median and 8 ms p95 goals remain open.

An earlier pass during development activity measured 7.70 ms median and 10.30 ms p95 for Relay, versus 7.65 and 11.10 ms for Glide at 1,000 tabs. The small differences between versions depend on system load. These measurements do not establish an overall speedup.

To reproduce the table, set `VANTA_TEST_BUILD` and `VANTA_TEST_EXE` to each version and its executable, set `VANTA_MEASURE=1` and run `node check-switch.cjs`. Save the output in `bench-Relay-1.log` through `bench-Relay-3.log` and the corresponding Glide logs. Run `node build-glide-bench.mjs <folder>`. Use `VANTA_STRESS=1` with `node check-switch.cjs 1000` for the separate stress run.

### Idle pages

With `VANTA_IDLE=1` and `node check-switch.cjs 100`, the test measures private memory of the Windows process tree after 202 seconds idle, then clicks the first tab. The wake probe reports the second animation callback in the visible local document. It cannot confirm when a physical display presented a frame or whether WebView2 suspended every eligible page.

| Pass | Relay MiB | Glide MiB | Relay wake, ms | Glide wake, ms |
| --- | ---: | ---: | ---: | ---: |
| Candidate before packaging | 564.07 | 554.22 | 39 | 54 |
| Extracted portable packages | 556.24 | 569.17 | 25 | 26 |

The packaged pass ran Relay first, reversing the earlier order. Both sessions resumed the page. Timing and memory varied across runs, and the 500 MiB target was missed. Pages were eligible for suspension without forced eviction.

## Mobile, site and film

- [Android verification](https://github.com/aqsyloo/Vanta/actions/runs/51786714780) built the APKs and exercised the preview build in an API 35 emulator. The signed release package uses the same certificate as 1.15.0. The release identity differs from the preview app.
- [Apple verification](https://github.com/aqsyloo/Vanta/actions/runs/51788618635) built the unsigned package, ran the simulator screens and passed five iPhone UI tests, including tab gestures, Trails, inbox dismissal and saving an image from the long-press menu. A new PNG appeared in the simulator photo library. The app and its embedded widget both report 1.16.0 (17) and require signing before installation. No physical iPhone, iPad or Android installation was tested.
- [A second simulator run](https://github.com/aqsyloo/Vanta/actions/runs/51790857971) also tested the inbox on iPad. The test waits for a tappable link, captures the sheet and checks that closing it leaves the current page in place.
- The bilingual demo passed checks at 19 viewport sizes. The planet tour was exercised at 22 sizes in both languages and all 62 gallery workers returned frames. The release film decoded to 1,800 frames at 1920 × 1080 and 60 fps, with stereo AAC audio and separate English and Russian subtitle tracks on the site.

## Windows stability testing remains open

The longest uninterrupted run of the packaged executable lasted 70 minutes. During 141 loopback requests the harness collected 71 memory samples. The process exited with code 0 before the four-hour threshold. Early and late medians for the process tree were 350.71 and 350.65 MiB, with a peak of 373.84 MiB. A separate development build exited at almost the same time after 86 minutes. An independent retry from the extracted ZIP ended after six minutes. Run times from different processes cannot be added to satisfy the four-hour check.

The hosted runner could not download the unpublished ZIP with read-only permissions. No hosted stability test ran. RC1 remains a candidate. The public release and update feed remain on 1.15.0 Relay.

# VANTA 1.15.0 Relay

RC1 was tested in the release branch using the 1.15.0 version identifiers. Only the stable release is distributed. The Windows tests use isolated application data. No production profile is required.

## Windows

- 99 Node checks, TypeScript compilation, 27 Rust checks and the Windows PowerShell 5.1 update fixtures passed. Run `node --test *.test.mjs`, `cargo test --locked --release` and `./check-update.ps1`. The update fixtures cover stable and preview selection, a simulated outage, rate limiting, a changed release, unexpected assets, wrong hashes, truncated files, progress and downgrade prevention.
- `node check-address.cjs --native` and the WebView2 checks covered clicks after navigation, caret placement, drag selection, replacement, Escape and a second navigation at 100%, 125% and 150% display scaling. Shortcuts were simulated. The reload scenario performed 500 rapid local reloads followed by an address edit. `node check-switch.cjs guards` exercised editing, activity resets, active page protection and simulated Nexus states.
- `node check-address.cjs en --relay` and `ru --relay` covered the appearance preview, space templates, game presets, received trail UI, release notes, channel placement and deferral. The desktop peer UI used fixture data. `en --mirage --installed-fixture` checked staging, progress, restart controls and cancellation without executing a staged download. The installer harness separately tested 1.14.0 to 1.15.0 migration, locked files, rollback, profile preservation and exit codes.
- The Rust loopback test used a real TLS socket with two logical endpoints. It exercised pairing and approval, opt-in listings, bidirectional branch transfer, one-time acceptance and removal. A separate unit test expired an old listing. No physical phone-to-PC exchange was verified.
- During preflight the unauthenticated GitHub API rate-limited the test network. Windows now supports stable metadata from the project site for HTTP 403 and 429. A fixture populated with the published 1.14.0 metadata downloaded the actual Windows installer from GitHub and matched its digest. Preview installation requires manual approval. No public preview package was used in testing.

## Windows measurements

The same test host ran the portable 1.14.0 and 1.15.0 packages. Each session switched between eight warm loopback pages 120 times after eight warm-up clicks. The table shows the median of three runs of each statistic. The second pair reversed the order of the builds. The interval ends on the next shell frame, before the site necessarily paints. The launch figure includes test harness and CDP connection time. It is not a cold boot metric. Memory is process-tree private memory sampled after switching, including the host and WebView2 descendants.

| Build | Session tabs | Median ms | p95 ms | Launch to test-ready ms | Private MiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mirage | 100 | 6.60 | 8.90 | 550 | 667.62 |
| Mirage | 500 | 6.50 | 8.70 | 616 | 675.63 |
| Mirage | 1000 | 6.50 | 9.10 | 620 | 679.95 |
| Relay | 100 | 6.50 | 9.00 | 570 | 675.77 |
| Relay | 500 | 6.60 | 8.70 | 591 | 684.07 |
| Relay | 1000 | 6.65 | 9.00 | 688 | 698.23 |

The 1,000-tab stress run performed 5,000 measured switches. Median 6.3 ms, p95 8.5 ms, p99 10 ms, maximum 13.2 ms. Intervals above 16.67 ms · 0.

Set `VANTA_TEST_EXE` and `VANTA_TEST_BUILD` to the corresponding binary and version. Enable `VANTA_MEASURE=1` and run `node check-switch.cjs`. For the stress case use `VANTA_STRESS=1` and `node check-switch.cjs 1000`. Values vary with background activity, machine, WebView2 version, display and content.

- The separate 100-tab idle check used `VANTA_IDLE=1` and eight warm pages. After 202 seconds the two overlapping test sessions reported 554.80 MiB for Mirage and 562.86 MiB for Relay. Both returned to the first tab. This run does not demonstrate a 15–25% RAM reduction.
- A 15-minute RC1 soak with 30 local requests produced 16 memory samples. The early and late process-tree medians were 340.85 and 344.76 MiB. This short run preceded the final recovery and update changes. The four-hour, 480-request soak was for 1.14.0. No claim about long-term memory behavior or sustained frame rates on other refresh-rate displays follows from these results.

## Mobile and web

- [Android build and emulator](https://github.com/aqsyloo/Vanta/actions/runs/51761771258) covered the tab overview, trail close and undo, downloads, toolbar order and image saving. The release APK was signed separately. Its certificate matches 1.14.0.
- [Apple build and simulators](https://github.com/aqsyloo/Vanta/actions/runs/51762121404) covered iPhone and iPad layouts and four iPhone UI tests including gesture response, address drafts, Trails and saving an image. The unsigned IPA contains the app and widget at version 1.15.0, build 16. Sign both targets. The devices were simulators. Physical iPad window management and third-party video playback remain unverified. Xcode reports a delegate compatibility warning for a future Swift 6 migration.
- The site checks covered 22 viewport sizes in both languages for the planetary tour and 12 sizes for the Link demonstration. The tour includes a fallback without WebGL. The interactive demo simulates sharing and uses example URLs. The film is 30 seconds, 1,800 frames at 1920 × 1080, with stereo audio and English and Russian captions.

---

# VANTA 1.14.0 Mirage

## Windows release checks

The candidate and final package use version 1.14.0 so the stable update path can be tested before promotion. Use isolated Windows profiles for the following checks.

- TypeScript compilation, 94 Node tests and 26 Rust tests. Run `node --test *.test.mjs` and `cargo test --locked --release`.
- `node check-address.cjs --native` covers the first click after navigation, caret placement, range selection, Escape, editing and a second navigation. The portable build was checked at 100%, 125% and 150% display scaling. Shortcut dispatch is simulated.
- `node check-address.cjs en --mirage` exercises independent address drafts, opening a trail, saving, closing and restoring it. Add `--preview` for native Quick Peek creation and dismissal on example.org. Add `--installed-fixture` to check the default-folder UI, cancellation and re-enabling automatic delivery for a different version. The shell receives synthetic release and staged states during these cases. No future public release is required.
- Run `./check-update.ps1` in PowerShell to check stable selection, a simulated outage, a changed release, invalid asset URL and metadata, mismatched digest, incomplete downloads, valid bytes and downgrade prevention without executing a package. A separate live metadata request uses the production script with VANTA_CHECK_ONLY set to yes.
- Build `check-afterexit.cs` with the x64 .NET Framework C# compiler and pass a local VANTA installer as its only argument. It uses a temporary application directory and isolated HKCU keys. The installer waits for the child process, skips replacement on exit code 1 and upgrades on exit code 0. Both preserve the sample profile.
- The packaged Windows installer was tested for upgrade from 1.13.1, migration, injected rollback, file lock handling and removal without deleting the profile. The extracted ZIP also passed `node check-address.cjs en --reloads`, which performs 500 rapid local reloads followed by an address edit and a new navigation. This is a separate test from the optional four-hour soak.

## Responsiveness

`node check-switch.cjs 10 50 100 500 1000` uses eight warmed local pages. In one run per session size, the 95th percentiles in milliseconds from click to next interface frame were 10.0, 9.2, 10.5, 9.5 and 9.4. The comparison with 1.13.1 is [available on the site](https://aqsyloo.github.io/Vanta/mirage.html#timings). Results varied between runs. They exclude network time and page rendering.

`VANTA_STRESS=1` with `node check-switch.cjs 1000` runs 5,000 measured switches. Median was 6.5 ms, p95 was 9.0 ms and one interval exceeded 16.67 ms. The longest interval was 21 ms. `node check-switch.cjs guards` exercises form protection, background sleep and simulated Nexus Link mode changes. These results describe one Windows machine.

## Mobile and website

- Android release and preview compiled with API 35. The signed release certificate matched 1.13.0. Checks include gesture coordinates, search, closing a tab in both directions, cancellation, reopening, update settings, saving an image and a tablet layout. Emulator interaction tests use the preview build.
- The arm64 IPA and search widget carry version 1.14.0. The archive is unsigned. Apple simulator screenshots cover English on iPhone and Russian on iPad. iPhone tests passed for saving a long-pressed image to Photos, draft editing, pulling a card down and closing tab cards. Physical devices and in-place signing are outside these tests.
- `node check-continuum.cjs` verifies the desktop and mobile layouts, Mirage interaction demo, 50 rendered scenes and film dimensions. The 30-second H.264 presentation has 1,800 frames at 1920 × 1080 with AAC stereo. The site provides English and Russian WebVTT tracks.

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
