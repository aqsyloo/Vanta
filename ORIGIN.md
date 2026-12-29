# VANTA 3.0.0 · Origin

The glass tab bar keeps the V menu in the middle. Select the V for workspace tools and settings. The new tab page includes shortcuts to Prisma, Link and Files beneath favorites.

## Work with your tabs

Use Time Machine to review snapshots and restore selected pages alongside the ones you already have open. Organize tabs into folders or save a project to use on another device. Private tabs stay out of exported projects. Treat project files as personal data because they can contain page titles and URLs.

## Downloads and files

Use Prisma to review an address and add a download to the queue. Open the Files view to browse folders. On Windows, direct downloads can use multiple streams and a speed limit. System permissions and available file actions depend on your device.

## Installation

- Windows x64 uses Microsoft Edge WebView2 Runtime. Exit VANTA before running the installer. Both the installer and portable ZIP are unsigned. The stable profile lives in `%LOCALAPPDATA%\VantaBrowser`. Back up your profile before upgrading. The 3.0 beta and 3.1 Light preview profiles remain separate.
- Android 8 and later use the signed Origin package `io.github.aqsyloo.vanta.origin`. The app installs alongside Lumen, with a separate profile. Previous data is not automatically migrated. Keep Lumen installed until you have exported the data you need.
- Both unsigned IPA packages support iPhone and iPad on iOS or iPadOS 16 and later. Sign the app with your own Apple provisioning profile before installing it. The package with a search widget also needs a signed extension.

Use [the release assets](https://github.com/aqsyloo/Vanta/releases/tag/v3.0.0) and check each download against the published SHA-256 list. The Android signing certificate fingerprint is `87A5856B8DB3CE56E78D4EFB93C009BDA6E3854C3FB071CB25EB620CE1780F7C`.
