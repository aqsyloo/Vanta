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
