# VANTA Obsidian for Android

The controls use translucent gradients without live screen blur. Changing tabs keeps the page at full brightness and scale. The address bar keeps an in-progress edit across page updates.

VANTA 1.12.0 supports Android 8.0 and later. The phone and tablet layouts share a horizontal tab strip. Tap the numbered button beside + to open the searchable tab grid. Tap a preview to switch. Swipe it left or right, or use ×, to close it. Normal previews stay in memory only. Private tabs show a lock. Drag a top tab to reorder its section. Swipe down on its title to organize groups. The grid menu can pin the active page, reopen closed normal tabs, or close all tabs in this mode. Swipe along the bottom address bar to switch. Reader saves text from normal pages for offline use. Energy saver freezes the sky and unloads eligible pages earlier. Biometric locking needs Android 9+ with enrollment. Custom hosts extend the filter. Clipboard sharing requires an explicit action. The menu offers three search engines, twenty wallpaper options, an ad and tracker host filter and optional page translation through Google. Downloads use Android Download Manager.

Normal browsing restores all saved HTTPS pages on demand and keeps the last 200 history entries. Private tabs require Android System WebView with multi-profile support. VANTA never falls back to the regular profile for a private tab. See [Privacy](../PRIVACY.md).

Use your system camera to scan a QR from VANTA Connect on Windows or paste the private pairing link in the menu. Check the device ID before approving, then tap Refresh to receive a pending item. Links must use HTTPS. Use VANTA 1.9 on both devices for one file up to 100 MiB with a known size. Batches of up to six files share an 8 MiB limit.

## Build and verification

Use JDK 17, Android SDK 35 and Gradle 8.9. Run `gradle :app:assembleDebug :app:assembleRelease` from this directory. CI verifies the debug signature, exercises the preview on an Android 15 emulator and provides an unsigned release build.

- The preview package `io.github.aqsyloo.vanta.preview` uses a temporary debug signature.
- The release package `io.github.aqsyloo.vanta` installs alongside the preview. It does not import the preview profile.
- The Windows helper `sign-local.ps1` takes the unsigned release APK, a destination, an Android SDK apksigner JAR and an optional Java path. Use `-Initialize` only for the first release of a new identity. Future builds must reuse the same certificate. The helper verifies the signed APK and reports its hash.

## Protect the release identity

The helper keeps the encrypted PKCS#12 file and Windows user-bound DPAPI password in `%LOCALAPPDATA%\VantaSigning`. A copy of the DPAPI file alone is insufficient to recover the password on another machine. While signed in as the original user, make a separately encrypted backup of the keystore with a recoverable password in a private password manager. Never commit signing material or attach it to a build artifact.

## Glass

Swipe up from the unfocused address bar to open the tab grid. Long press an HTTPS link to open a movable, script-free Flow preview. The Glass menu includes a timer, OLED and glass controls. Visit a regular HTTPS page to access Vault and site filtering. Vault requires Android 9+ with biometric authentication and stores one local record per HTTPS origin.

Long press an image and tap Save image. Android 10+ saves supported images to Pictures/VANTA. Android 8 and 9 use the system file picker. Saving supports public HTTPS images up to 32 MiB and small embedded base64 images in regular tabs. Private, authenticated and blob-only sources may be unavailable. No broad storage permission is requested.
