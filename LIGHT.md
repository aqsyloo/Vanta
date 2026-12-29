# VANTA 3.1.0 · Light

## Tabs

Open several pages. When the strip fills, inactive tabs shrink and the current page keeps its title. Select a compact tab to expand it or press the V in the center for browser actions. Drag a tab to highlight its destination.

Hover over a tab on Windows, start a drag on Android, or hold the tab on iPhone or iPad for a preview. Private pages do not show thumbnails. With motion enabled, the active tab shows a moving light on Windows and loading progress on mobile. Reduced motion keeps the highlight still.

## Startup and memory

- Restoring a saved session uses a 650 ms intro instead of the full 3.5 second sequence. The first launch keeps the full animation. This describes the animation length. Actual startup and page loading times depend on the device.
- Windows fits thumbnails within 320 × 240 pixels. The timeline keeps images for at most eight entries and releases them under memory pressure without removing the entries.
- Android caps the tab preview cache at 8 MiB, or 4 MiB on low-RAM devices. iOS and iPadOS use an adaptive cache with a 6 or 10 MiB target. Power saving limits new preview images to 256 pixels wide on mobile.
- These limits apply to preview images only. The WebView and the pages you visit have separate memory requirements.

## Installation

Download [the stable release](https://github.com/aqsyloo/Vanta/releases/tag/v3.1.0) and check the packages against SHA256SUMS.txt.

- **Windows x64** requires Microsoft Edge WebView2 Runtime. Exit VANTA and back up your profile before running the installer. Both packages are unsigned. The stable profile and Light preview profiles remain separate. Extract the entire ZIP for portable use.
- **Android 8+** updates Origin 3.0 in place with the original package ID and signing certificate. Lumen 2.0 and the Light preview remain separate. Do not remove the old app before transferring any data you need.
- **iPhone and iPad** require iOS or iPadOS 16 or later. Each universal IPA requires signing. AppOnly has one signing target. The full package includes a search widget that also needs a signature. Use the same provisioning identity as your previous installation for an update.

The Android signing certificate SHA-256 fingerprint is 87A5856B8DB3CE56E78D4EFB93C009BDA6E3854C3FB071CB25EB620CE1780F7C.
