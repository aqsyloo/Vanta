# VANTA Eclipse 1.0 · combined Alpha 1–3

Local Windows x64 preview, build 1.0.0-alpha.1. The published installer and download site still target 0.9.9. Do not distribute this unsigned build as a stable release.

## Try it

Extract the ZIP and keep vanta.exe and WebView2Loader.dll together. Microsoft Edge WebView2 Runtime is required. Alpha stores browser data under %LOCALAPPDATA%\VantaBrowserAlpha, separately from 0.9.9. Use test accounts only.

- Select **VANTA Home** at the bottom right of a new tab. Pick a preset, add widgets, drag their headers and change width or opacity. Changes are saved for the active space. The palette button opens the original Studio. Select VANTA Home to return. Boards are hidden in Private and Streamer modes.
- Choose **Settings** for Eclipse, Graphite, Midnight, Custom or another theme. Use Ctrl+Space to find motion controls.
- Hover a horizontal tab for a preview. Right-click for protection, grouping or moving a loaded page to its own window. Drag a tab beyond the main window to detach it. The secondary window contains one page. Close that window or select the tab in the main window to bring it back. Detaching preserves the original WebView. Split View supports two to four pages and saved layouts.
- Choose **Performance** to inspect renderer CPU and memory. Shared process figures can appear on more than one row. CPU requires two samples. Deep sleep is off by default. It unloads pages and can discard unsaved edits. Pin or protect important tabs. Enable Restore tabs to reopen regular tabs on startup. Clearing history on exit disables session restore.
- Hover the Island to see system activity, transfers, the timer and media controls. Audio visualization uses the default output meter when available.
- Open **Gaming** to toggle the HUD, adjust its scale and opacity or configure an executable profile. Network rate is aggregate adapter traffic. The HUD runs in a separate window and may be hidden in exclusive fullscreen. Automatic detection checks the foreground window on the primary display. Download pause and resume require WebView2 and server support.

## Optional Nexus Link

Use the companion Nexus build with VANTA link support. It uses the regular Nexus profile. Close the other Nexus instance before launching it. In Nexus, enable VANTA link under Game Boost. In VANTA, enable Nexus Link in Gaming. Both defaults are off.

The apps exchange a short-lived boost request, active profile mode, process count and network rates through two small JSON files under %LOCALAPPDATA%\VantaNexusLink. The most recent status can remain on disk after an abrupt exit. Stale values expire after ten seconds plus the polling interval. The local files are not authenticated. Only enable the link on a trusted Windows account. No browser history, credentials or automatic file imports are shared.

The link follows active modes. Import executable rules using a .nexusprofile export. Nexus Studio wallpaper import is still manual. There is no continuous synchronization of the two configuration databases.

## Build and verification

Use the toolchain documented in README.md. Build the interface and release executable, then run package-alpha.ps1. Run node --test *.test.mjs and cargo test --release --locked. The release installer belongs to the public channel.

This is a test build. Long-duration reliability, high-refresh rendering, system-wide installation, hardware coverage and independent security review remain open.
