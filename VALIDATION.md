# VANTA 1.9.0 Aurora validation

## Windows x64

- Passed 81 Node tests, TypeScript checking and 21 Rust release tests. The Connect 4 tests exercise incomplete and out-of-order chunks, approval, device and direction checks, transfer in both directions and a 100 MiB round trip in memory with byte verification.
- Ran `node check-address.cjs` at WebView2 scale factors 1 and 1.25 in disposable Windows profiles, including the extracted release ZIP. Checked the first address click, range selection, Ctrl+L, Ctrl+K, late selection messages, six fast switches between new tabs, empty search state and the position of the input across the search and HTTP icons. The input kept the same x, y and width throughout focus at each scale.
- An earlier build timed out twice on the second new-tab button at 125%. After specializing wallpaper shaders, three consecutive cold runs at that scale passed. A separate scene 21 run took 131 ms from clicking the new-tab button until the search field was visible and confirmed delivery of live frames. This is a local sample.
- Used isolated English and Russian profiles for the shell, wallpapers, favorites, full-screen navigation and separate scene controls. Captured selected text on a local page, found the clip with Spotlight, deleted it and switched to another open tab through search.
- Checked the Windows installer with a disposable registry key and directories. Verified the upgrade from 1.8.0, installed file hashes, backup, rollback after an injected failure, locked-file protection, removal and profile preservation. Compared the ZIP executable with the build output.
- Verified sleep protection for edited pages and the active tab. Simulated Nexus Eco, Monitor and Boost signals.

### Switching tabs

Each row measures 120 switches between eight warm local pages with the indicated session size in a Windows 1.9.0 test build. The interval ends on the next browser interface frame and excludes network and page rendering. These figures do not represent the time to load 1,000 sites.

| Session tabs | Median (ms) | p95 (ms) | Maximum (ms) | Above 16.67 ms |
| --- | ---: | ---: | ---: | ---: |
| 100 | 10.00 | 14.9 | 18.6 | 2 |
| 500 | 9.80 | 13.5 | 16.6 | 0 |
| 1,000 | 9.95 | 13.8 | 16.2 | 0 |

## Mobile

- [Android workflow](https://github.com/aqsyloo/Vanta/actions/runs/51620122610) built debug and release APKs. The debug emulator run covered tab search, short drag, dismissal in both directions, image saving with a visible PNG, reading offline, bookmarks, language persistence and tablet layout. Verified v2 and v3 signatures on the separately signed release package and compared its certificate with the 1.8.0 release.
- [Apple workflow](https://github.com/aqsyloo/Vanta/actions/runs/51619852213) built the unsigned IPA with the VantaSearch extension. Checked the app and widget binaries in the archive. Inspected English iPhone and Russian iPad tab overview and start screens.
- iPhone 16 Pro and iPad Pro 11-inch (M4) used iOS 18.6 simulator runtimes. Both iPhone UI tests passed. The card test covered short drag, dismissal to either side, opening a card and returning to the grid. The image test used long press, saved a photo and checked the browser remained active. The workflow confirmed a new PNG in the simulator photo directory.

## Website

- Checked eight stops in both languages across 22 viewport sizes using Edge, including small portrait and landscape layouts. Verified reduced motion, fallback graphics, the 1080p film and package links.
- Tested the device comparison, 35 distinct wallpaper stills, delivery of at least two live worker frames per scene and the static fallback with WebGL unavailable.

## Test limits

The mobile checks used simulators and an emulator. No physical device installation, home screen widget placement, end-to-end file transfer over a physical LAN, or physical high-refresh panel was tested. The IPA requires signing of the app and its extension. Windows packages are unsigned.
