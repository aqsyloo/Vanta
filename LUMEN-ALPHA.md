# VANTA 2.0.0 Lumen · Windows preview

This branch combines the first three alpha milestones. Stable distribution remains on 1.16.0 Glide. The mobile and website catalogues include previews of the 30 additional scenes for future builds.

## Build a separate preview

Use the Windows toolchain from the main build instructions. Set the preview flag **at compile time**. The default build uses the regular profile. Renaming a binary does not isolate it.

```powershell
$env:VANTA_PREVIEW = "lumen"
node bundle.mjs
cargo build --release --locked
```

Copy the release executable as `VANTA-Lumen.exe` next to WebView2Loader.dll, PRIVACY.md and THIRD-PARTY-NOTICES.txt. Keep test profiles, caches and WebView2 user data out of the archive. Close the build shell when done. The preview starts with updates disabled and uses a separate local profile.

## Explore the alpha

- Select the scene name on a new tab to open Lumen Studio. Try the clock schedule, favorites and search-only mode. Appearance contains glass controls, including lighter rendering.
- Open the tab manager from the browser logo and choose Spaces. Save a layout, move a group to a different space and restore the saved layout. Layouts preserve internal splits. They exclude detached windows, form state and private tabs.
- Check the media island, both gaming overlays and the weekly privacy report. Camera and microphone permission changes apply to new decisions.

## Run focused checks

Set `LUMEN_EXE` to the absolute path of the copied executable. Run these checks sequentially on an interactive Windows desktop with WebView2 and playwright-core. Set `MIRAGE_OUT` to an existing directory to capture the Lumen screens.

```powershell
node --test *.test.mjs
cargo test --release --locked
node check-address.cjs ru --lumen
node check-address.cjs en --lumen
node check-address.cjs ru --glide
node check-address.cjs --native
```

The switch benchmark measures the time between a scripted tab selection and the next animation frame callback on warm local pages. It does not measure network load or display latency. Real game sessions, physical Nexus pairing, live camera/microphone use, mobile builds and extended endurance testing remain outside this alpha check.
