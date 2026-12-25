# VANTA 2.0.0 Lumen RC

This guide documents the archived [RC branch](https://github.com/aqsyloo/Vanta/tree/release/lumen-2.0.0-rc). For the stable release see the [installation guide](https://aqsyloo.github.io/Vanta/download.html#install).

This preview combines the three planned RC milestones in one build, `2.0.0-rc.1`. The [public release](https://github.com/aqsyloo/Vanta/releases/latest) stays on a separate channel.

## Windows

Use the unsigned Windows x64 setup or extract the entire portable ZIP. Both require the Microsoft Edge WebView2 Runtime and share `%LOCALAPPDATA%\VantaBrowser-LumenRC`. Run only one copy. To build locally, use the Windows toolchain in the README and run `./package.ps1`. The output folder is `../Lumen-RC`.

On first install you can close Glide and opt in to copying its library. The copy includes bookmarks, saved tabs, settings and history. It can contain private addresses. The installer stores a separate library backup in `%LOCALAPPDATA%\VantaBackups-LumenRC` and leaves an existing RC library in place. It does not import cookies or password vault files. The installer stages updated binaries and restores them on a failed replacement. Automatic updates start disabled. Use a new preview package to replace this build.

## iPhone and iPad

The [Apple build and simulator tests](https://github.com/aqsyloo/Vanta/actions/runs/51841369003) produce two unsigned device archives. Download the iOS unsigned artifact and extract the ZIP first.

- **Vanta-AppOnly-unsigned.ipa** contains the browser alone. Start here if your signing service supports only one target.
- **Vanta-unsigned.ipa** includes the widget. Signing must also cover the extension and its entitlements.

Both archives need a valid signature and provisioning for the target device. The device binary is identical in both packages. The simulator build is for testing on a Mac. Back up your existing mobile data before testing as the iOS build uses the same app identifier. Device installation with an external signing service has not been verified.

## Android

The [Android build and emulator tests](https://github.com/aqsyloo/Vanta/actions/runs/51841369033) include a test-signed APK with the separate package ID `io.github.aqsyloo.vanta.preview`. Test signing keys can differ between runs. Keep a backup of data from previous preview builds. Actions downloads may require a GitHub login.

## Explore Lumen

- Compare the glass materials in Lumen Studio and preview a change before applying it. Try one of 12 new scenes in the 104-scene collection. Select the Windows clock to change its format or use Zen for a quieter start page.
- Move the pointer across the Windows Dock. Switch tabs slowly, then quickly. Fast selections skip intermediate highlight animations and offscreen measurements are coalesced. Reduced motion and low-power modes limit effects.
- On mobile, open the tab overview, drag a card and let go before the dismissal threshold. Try a full swipe and switch between the new backgrounds.
- In Windows, right-click an HTTPS tab to open Link 4.1. Approve a device on your local network, review what you want to send and set incoming permissions for that peer. Clipboard access requires an explicit action. You can pause, resume or restart the preparation of a large file within an active session. Clearing the activity view leaves queued transfers in place. Closing the panel ends the session. File progress and pairing do not survive restart.
- Open the [interactive preview](docs/lumen.html), visit the phone comparison and play the [silent 30-second film](docs/lumen-film.mp4). The local file preview uses fallback planetary rendering and expects package files in the sibling Lumen-RC folder. Serve the docs folder over HTTP locally for the WebGL flight. The preview does not replace the live site.

## Verification

Run the JS and Rust tests, then use `check-lumen-package.ps1` with the setup path for the synthetic Glide copy and update-order checks. On an interactive Windows desktop, set `LUMEN_EXE` to the preview executable and `VANTA_TEST_BUILD` to `2.0.0-rc.1`. Use `node check-address.cjs --native`, `node check-address.cjs en --lumen`, `node check-switch.cjs guards` and `node check-switch.cjs 1000`. The last command switches among eight already loaded local tabs in a 1,000-entry session. The next animation frame is a timing proxy. It does not measure when a monitor displays a frame.

### RC checks

The JS suite passed 115 tests and the Rust suite passed 27. Windows UI checks covered English and Russian, native address editing after navigation, tab protection and a sleeping page reporting a second visible frame after wake. Synthetic installer checks covered the library backup, vault exclusion, protection of an existing profile and update ordering. They did not install over a real profile.

Three short Windows runs on the same machine used 120 warm switches each.

| Run | UI change p95 | Next frame p95 | Samples over 16.67 ms to next frame |
| --- | ---: | ---: | ---: |
| 1 | 7.0 ms | 15.6 ms | 2 |
| 2 | 6.3 ms | 14.5 ms | 1 |
| 3 | 6.7 ms | 14.1 ms | 1 |

The next-frame p95 is still above the 10 ms goal. Fresh network loads, prolonged use, physical mobile devices and high-refresh displays require separate verification. The local site checks covered eight scenes at five viewport sizes and the file preview.
