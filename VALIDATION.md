# Eclipse 1.0.0 validation

Scope is one Windows x64 development machine with WebView2, temporary profiles and English and Russian UI checks. These are engineering measurements, not performance guarantees.

## Passed locally

- TypeScript check, release compilation, 12 Rust tests and 39 Node tests.
- Installer payload comparison, per-user registration in isolated test keys, shortcuts, upgrade, locked files, uninstall with data retention, optional RC import and existing-library protection. The legacy test simulates the 0.9.9 registry layout and injects a failure after the third binary replacement to check rollback. It uses synthetic data.
- Launched the archived 0.9.9 ZIP and the 1.0.0 application in sequence on the same isolated profile. Its test bookmark and language survived the change. The pre-upgrade library backup matched the original SHA-256 exactly.
- ZIP extraction and comparison against build outputs, onboarding, 32 wallpaper entries, scene presets, language and theme changes, file digest comparison and URL cleanup. Recording used a synthetic canvas. Clipboard tests used a stub.
- Selective recovery, offline error UI, diagnostics, bookmark import, reset, Safe Mode, private history and thumbnail exclusion, standby and wake. A local transfer exercised Gaming pause, scheduled resume, manual pause retention and the final file size.
- Public page titles loaded on YouTube, Twitch, Discord, Telegram Web, Google, Steam and Spotify without signing in.
- Bilingual flight layout at 22 viewport sizes with motion reduced, plus WebGL navigation on Edge. The planetary imagery is a stylized procedural rendering.

## Measurements

- A seeded session with 1,000 loopback URLs kept eight loaded and 992 on standby. Across 48 measured switches after warm-up, median and p95 times to the next animation frame were 8.1 and 11.6 ms. These timings cover the tab strip, not a fully painted website.
- One fresh-profile launch took about 1.02 seconds from process creation to observing the first local page title through the automation connection. OS file caches were not flushed.
- Eight simple loopback pages with five seconds of settling produced 598 MiB of private committed memory for the VANTA process tree and 402 MiB for Edge. The trees had 20 and 16 processes. These are single samples with different shells and automation setups. VANTA memory use warrants further work.

## Remaining coverage

The 24-hour local reload test started before publication. No completed endurance or leak result is claimed here. Chrome was unavailable. Clean installations on separate Windows 10 and 11 machines, real game FPS, authenticated sites, protected media playback, real device permissions, Windows Hello hardware and a production upgrade on an existing user account remain unverified. No independent security audit or Authenticode signature is included.
