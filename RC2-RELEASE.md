# VANTA Eclipse 1.0.0-rc.2

Local release candidate for Windows x64. Keep the public installer and ZIP pinned to 0.9.9 during testing.

## Changes since RC 1

- Pick which tabs to reopen after a crash. Private tabs are excluded.
- Search settings by label. Use Diagnostics to export response timings and resource counts, open a separate Safe Mode profile or reset preferences.
- Bring bookmarks over from an older VANTA profile without replacing existing bookmarks.
- Retry failed connections from the new error screen. Certificate errors stay in WebView2.
- The installer shows progress, offers Windows default-app settings after installation and lets you retain the RC profile during removal.
- The bilingual tour uses five planets to introduce workspaces, gaming, wallpapers, offline reading and the performance monitor. Controls include scrolling, keyboard navigation, direct jumps and a motion toggle.

## Verification

Run `node --test *.test.mjs`, `cargo test --release --locked` and the isolated installer harness in SetupSmoke.cs. With Edge and playwright-core installed, run `node check-tour.cjs` for responsive and reduced-motion checks and `node check-tour.cjs motion` for the flight controls.

The Windows preview is unsigned. No certificate, 24-hour soak test, comprehensive security audit or in-place stable-channel update test is claimed. Keep the stable profile separate until upgrade testing is complete.

## English channel draft

**A flight through VANTA**

Five planets, five browser tools. Visit Neptune to see how workspaces separate your tabs, stop at Mars for gaming controls, and fly past Saturn to explore live wallpapers. Earth takes your reading offline. Mercury shows which tabs are still awake.

Eclipse RC 2 is in testing. It adds selective recovery, settings search and a separate Safe Mode profile.

[Explore VANTA](https://aqsyloo.github.io/Vanta/) · [GitHub](https://github.com/aqsyloo/Vanta)
