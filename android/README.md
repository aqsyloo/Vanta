# VANTA Mirage for Android

VANTA 1.14.0 supports Android 8.0 and later. The controls use translucent gradients without live screen blur. The tablet layout keeps a horizontal tab strip. Phones keep the tab counter next to the address field. Long press the counter to switch between private and regular browsing. The biometric lock, if enabled, still applies.

## Tabs and navigation

- Tap the counter or swipe up on the unfocused address bar to see all tabs in this mode. Tap a preview or pull down on it to open it. Release early or reverse the drag to cancel. In a long, scrolled grid start at the top edge of the card. Swipe sideways or tap × to close a tab.
- Long press a preview to reorder, or long press its caption for pinning, groups and closing. The grid menu can reopen a closed regular tab. On tablets, drag a top tab to reorder its section and swipe down on its title to organize groups.
- Only normal tabs can have image previews. Private cards show a lock. A single overlay draws the selected card during a gesture. The page keeps its layout size throughout. Energy saver and disabled system animations skip the zoom. Energy saver also freezes the sky, requests smaller previews and unloads eligible pages earlier.
- Swipe along the unfocused address bar to switch. Edits and cursor position stay in memory per tab. Unfocused fields show the page URL. Tap the field again to resume. Use × while editing to discard the draft. Leaving private mode clears private drafts.
- Try `@youtube game trailers`, `@github rust` or `@steam racing`. In a regular tab, long press Search for Paste and go, Copy address and Copy without tracking tags. Link cleanup removes UTM, gclid, fbclid and yclid parameters and preserves the remaining query and fragment.

## Updates

Open **Menu → Updates** for a manual check. Daily checks are opt-in. The app checks public release metadata from GitHub in regular browsing. The request does not include browsing history. When a newer stable release contains a matching Android APK, the menu and Home show an update indicator. Use Update to open the corresponding VANTA release on GitHub. Download and installation require user action. The app does not request permission to install packages silently. Debug builds have a separate application ID.

## Browsing

Reader saves text from normal pages for offline use. Biometric locking needs Android 9+ with enrollment. Custom hosts extend the filter. Clipboard sharing requires an explicit action. The menu offers three search engines, 50 wallpapers, an ad and tracker host filter and optional page translation through Google. Downloads use Android Download Manager.

Normal browsing restores all saved HTTPS pages on demand and keeps the last 200 history entries. Private tabs require Android System WebView with multi-profile support. VANTA never falls back to the regular profile for a private tab. See [Privacy](../PRIVACY.md).

Use your system camera to scan a QR from VANTA Connect on Windows or paste the private pairing link in the menu. Check the device ID before approving, then tap Refresh to receive a pending item. Links must use HTTPS. Use VANTA 1.9 on both devices for one file up to 100 MiB with a known size. Batches of up to six files share an 8 MiB limit.

## Build and verification

Use JDK 17, Android SDK 35 and Gradle 8.9. Run `gradle :app:assembleDebug :app:assembleRelease` from this directory. CI verifies the debug signature, exercises the preview on an Android 15 emulator and provides an unsigned release build.

- The preview package `io.github.aqsyloo.vanta.preview` uses a temporary debug signature.
- The release package `io.github.aqsyloo.vanta` installs alongside the preview. It does not import the preview profile.
- The Windows helper `sign-local.ps1` takes the unsigned release APK, a destination, an Android SDK apksigner JAR and an optional Java path. Use `-Initialize` only for the first release of a new identity. Future builds must reuse the same certificate. The helper verifies the signed APK and reports its hash.

## Protect the release identity

The helper keeps the encrypted PKCS#12 file and Windows user-bound DPAPI password in `%LOCALAPPDATA%\VantaSigning`. A copy of the DPAPI file alone is insufficient to recover the password on another machine. While signed in as the original user, make a separately encrypted backup of the keystore with a recoverable password in a private password manager. Never commit signing material or attach it to a build artifact.

## Controls

Swipe up from the unfocused address bar to open the tab grid. Long press an HTTPS link to open a movable, script-free Flow preview. The Glass menu includes a timer, OLED and glass controls. Visit a regular HTTPS page to access Vault and site filtering. Vault requires Android 9+ with biometric authentication and stores one local record per HTTPS origin.

Long press an image and tap Save image. Android 10+ saves supported images to Pictures/VANTA. Android 8 and 9 use the system file picker. Saving supports public HTTPS images up to 32 MiB and small embedded base64 images in regular tabs. Private, authenticated and blob-only sources may be unavailable. No broad storage permission is requested.
