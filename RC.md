# VANTA Eclipse 1.0.0-rc.2

This local Windows x64 candidate updates the existing RC channel and uses its profile. The public download channel remains on 0.9.9.

Run the setup program or extract both files from the ZIP into the same folder and run vanta.exe. Microsoft Edge WebView2 Runtime is required. This preview is unsigned. It uses %LOCALAPPDATA%\VantaBrowserRC for both packages. Uninstalling keeps the profile by default. Windows can move it to the Recycle Bin if you opt in. Stable and Alpha profiles stay separate.

- Select tabs after an unexpected shutdown. No recovered website loads before you make a selection. Use Settings to search for controls, open What's new and access Diagnostics.
- Diagnostics exports a local JSON report without site names or browsing history. Review it before sharing. Reset preferences separately from bookmarks. You can import bookmarks from a 0.9.9 library.json without importing accounts or passwords.
- Launch vanta.exe --safe-mode or use Diagnostics to open a separate troubleshooting profile in %LOCALAPPDATA%\VantaBrowserRC-Safe. It persists on disk. Startup animations, session restore and optional integrations are disabled in this profile. Close the window and open VANTA normally to return.
- Setup supports English and Russian, a custom parent folder and optional shortcuts. First launch offers seven optional steps including bookmark import.
- Wallpaper Engine 3.0 includes 32 start-page scenes, live previews, pointer response, rotation, local images and video, and .vantawall scene settings. Import only trusted files.
- Downloads support a priority queue, time windows (local time), category subfolders, session receipts and local SHA-256 comparison up to 256 MiB. Timing relies on a running browser and pausable transfers. Retrying starts a fresh request and may require a new link.
- Shield 2.0 offers daily, weekly and monthly statistics, link parameter cleanup and retention controls. Link checks do not inspect page content.
- Tools include optional session-only text clips, Google Lens for public image URLs and WebM capture with a system picker when supported. Only send public URLs to Google. Save the recording before leaving the panel.

For a new local build, bundle the front end, build the release target with Cargo and run package.ps1. The installer and ZIP have RC-specific names.
