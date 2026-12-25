# VANTA 2.0.0 Lumen Beta

This preview combines the desktop and mobile Lumen work on `feature/lumen-beta`. The [stable downloads](https://github.com/aqsyloo/Vanta/releases/latest) remain separate. There is no automatic migration from Glide or Alpha on Windows.

## Try it

- Windows x64 requires WebView2 Runtime. Use the beta setup or extract the entire ZIP into its own folder. The installer lets you choose the initial material. Both builds use `%LOCALAPPDATA%\VantaBrowser-LumenBeta` and start with update checks disabled. The preview installer and EXE are unsigned.
- [Android build and emulator checks](https://github.com/aqsyloo/Vanta/actions/runs/51832860045) include the preview APK.
- [iPhone and iPad build and simulator checks](https://github.com/aqsyloo/Vanta/actions/runs/51832860033) include a universal **unsigned** device IPA. GitHub may require sign-in for artifacts and these expire. Back up your mobile data first. Android uses the preview package ID `io.github.aqsyloo.vanta.preview`. The iOS app uses the existing VANTA ID unless changed during signing.
- The [interactive preview](docs/lumen.html) and [30-second film](docs/lumen-film.mp4) live in this branch. Serve the docs folder over HTTP locally for WebGL. The file preview uses packaged artwork. Local download buttons expect the test packages next to the repository in a sibling Lumen-Beta directory.

## What's in this preview

**Appearance and motion.** Compare Crystal, Frost, Obsidian and Diamond. Choose the animation speed or reduce motion. On iOS 26 and later, supported controls use native Liquid Glass. Older systems, Android and Windows use platform-specific materials. Windows offers Ultra, Balanced, Gaming and Eco performance profiles.

**Desktop.** Edit the Home grid, save three tile templates per space, choose a clock style and review links in the inbox. The Island shows download and update progress. After enabling Windows Hello, select spaces that lock the window on entry. This control does not isolate a space's data from the profile. See [privacy details](PRIVACY.md).

**Link 4.** Pair devices on the local network and confirm transfers. Send a built-in look or a group of up to 50 HTTPS links. Review addresses before sharing. Accounts, cookies and passwords are not part of a group. Limit incoming files, text and appearance, bookmarks or tabs for each peer. Windows can pause and resume staging large files up to 100 MiB within one session. Closing the session discards partial data. This is not a cloud backup.

## Preparing an app-only IPA

The standard device archive includes the VantaSearch widget, which is an additional signing target. To test a workflow with a single target, use the unsigned artifact as input on Windows with PowerShell 7 and bsdtar.

```powershell
./package-standalone.ps1 -Source ./Vanta-unsigned.ipa -Destination ./VANTA-2.0.0-Lumen-Beta-AppOnly-unsigned.ipa
```

The script verifies the executable digest and Unix mode. The resulting IPA omits the widget and still needs signing. The default app ID is `io.github.aqsyloo.vanta` and the minimum system version is iOS or iPadOS 16. Use a valid signing identity and a matching provisioning profile for the app and device. Keep signing keys and profiles private. Refer to [Apple's provisioning guide](https://developer.apple.com/documentation/technotes/tn3125-inside-code-signing-provisioning-profiles). Simulator success does not establish that a specific distribution profile works on a physical device.

## Reproduce the Windows build

With the Windows Rust toolchain, Node dependencies, WebView2 loader and .NET Framework compiler installed, run `./package.ps1 -Preview` in PowerShell 7. It builds with `VANTA_PREVIEW=lumen` and compares embedded setup resources and ZIP entries against build outputs. The output folder is `qa-lumen-beta`. Set `LUMEN_EXE` to the extracted executable for Windows QA.

```powershell
node --test *.test.mjs
cargo test --locked --release
node check-address.cjs ru --lumen
node check-address.cjs --native
node check-switch.cjs 1000 1000
node check-lumen-site.cjs
```

The UI checks require the local Playwright test tools and a desktop session. The switching test cycles eight warm tabs in a 1,000-entry session and measures UI response and frame callback intervals. It does not time network loads or measure screen presentation.
