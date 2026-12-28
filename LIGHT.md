# VANTA 3.1 Light · Preview 1

This branch builds the Light browser for Windows x64, Android, iPhone and iPad. The stable website and the 2.0.0 installer remain separate. Use the portable archive for Windows.

## Trying the new bar

- Open several pages and switch between them. The active tab takes on the page accent when reflection is available. While the page loads, the light below its name sweeps on Windows and follows WebView progress on the mobile apps.
- Open more tabs to fit the window. The active page keeps its title. Select a compact icon to expand it. In the Windows browser, scroll over the strip or use the arrows to change pages.
- Click or tap the central V for actions. Move the pointer across the glass or press the logo to see the light respond.
- Hover over a tab on Windows, hold it on iPhone or iPad, or start a drag on Android to see a preview. The image depends on an available thumbnail. Private pages do not provide thumbnails.
- Drag a tab toward another to see the drop target. Release to reorder. Close a tab to collapse it. Turn on reduced motion for a quieter interface.
- Focus the address field to highlight its edge.

## Packages

- **Windows x64** — unzip the entire archive and launch VANTA.exe with Microsoft Edge WebView2 Runtime installed. The portable preview uses a separate VantaBrowser-Light-Preview profile. The executable has no Authenticode signature.
- **Android 8 or later** — use the debug-signed APK with the package ID `io.github.aqsyloo.vanta.hyperglass`. A previous HyperGlass test APK signed with a different development key cannot be updated in place. Back up browser data before changing installations.
- **iPhone and iPad** — the iOS 16+ universal arm64 target builds unsigned IPA packages. AppOnly excludes the search widget. Sign an IPA with an appropriate provisioning profile before installing it.

## Reproducing the preview

For Windows install the locked JavaScript dependencies, run `node bundle.mjs`, set the environment variable `VANTA_PREVIEW=hyperglass`, then run `cargo build --locked --release --bin vanta`. Place WebView2Loader.dll (x64) and THIRD-PARTY-NOTICES.txt beside the executable. Run `node --test *.test.mjs` and `cargo test --locked --release --bin vanta` to check the application.

Build Android from the android directory with JDK 17, Android SDK 35 and Gradle 8.9 using `gradle :app:assembleDebug`. The iOS workflow runs `bash ios/build.sh` with Xcode and exercises phone and tablet simulators. A manual build of these targets does not publish a release.
