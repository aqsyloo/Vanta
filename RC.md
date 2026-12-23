# VANTA Eclipse 1.0.0-rc.1

This local Windows x64 candidate combines Beta 1, Beta 2 and the first release candidate. The public download channel remains on 0.9.9.

Run the setup program or extract both files from the ZIP into the same folder and run vanta.exe. Microsoft Edge WebView2 Runtime is required. This preview is unsigned. It uses %LOCALAPPDATA%\VantaBrowserRC for both packages. Uninstalling keeps that profile. The installer does not migrate your regular or Alpha data.

- Setup supports English and Russian, a custom parent folder and optional shortcuts. First launch offers seven optional steps including bookmark import.
- Wallpaper Engine 3.0 includes 32 start-page scenes, live previews, pointer response, rotation, local images and video, and .vantawall scene settings. Import only trusted files.
- Downloads support a priority queue, time windows (local time), category subfolders, session receipts and local SHA-256 comparison up to 256 MiB. Timing relies on a running browser and pausable transfers. Retrying starts a fresh request and may require a new link.
- Shield 2.0 offers daily, weekly and monthly statistics, link parameter cleanup and retention controls. Link checks do not inspect page content.
- Tools include optional session-only text clips, Google Lens for public image URLs and WebM capture with a system picker when supported. Only send public URLs to Google. Save the recording before leaving the panel.

For a new local build, bundle the front end, build the release target with Cargo and run package.ps1. The installer and ZIP have RC-specific names.
