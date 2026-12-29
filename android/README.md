# VANTA Glide for Android

VANTA 1.16.0 supports Android 8.0 and later. The controls use translucent gradients. The tablet layout keeps a horizontal tab strip with adaptive widths. Phones keep the tab counter next to the address field. Long press the counter to switch between private and regular browsing. The biometric lock, if enabled, still applies.

## Glide RC2

Swipe across the unfocused address bar to preview a nearby tab. A short directional flick switches tabs, and reversing the gesture cancels the switch. Preview motion follows the system animation and Energy Saver settings.

- Pull a card toward you to open it. A light tick marks the selection threshold when haptics are enabled. Reverse the gesture to cancel. A sideways swipe closes the card.
- Scroll down a page to compact the address field. The URL stays visible. Scroll back or tap the field to edit it. Phones dock the menu near the bottom of the display.
- Long press a link for a draggable Flow preview. Use the header to share the address, open a tab or dismiss the preview. To share the current page, long press Search and choose **Share link**.
- In **Downloads**, filter by **All**, **Active** or **Finished**. Progress and speed update in place. Android Download Manager handles transfers. **All files** opens the system downloads view.
- In **Wallpaper**, tap **Glide** to find the newest twelve of 62 scenes. Open **Schedule** to rotate them hourly, every six hours or daily, adjust motion speed or dim bright backgrounds. Picking one scene returns to manual mode. Scheduling uses local time while the app is visible. It does not require an alarm or background service.

## Tabs and navigation

- Tap the counter or swipe up on the unfocused address bar to see all tabs in this mode. Tap a preview or pull down on it to open it. Release early or reverse the drag to cancel. In a long, scrolled grid start at the top edge of the card. Swipe sideways or tap × to close a tab.
- Long press a preview to reorder, or long press its caption for pinning, groups and closing. The grid menu can reopen a closed regular tab. On tablets, drag a top tab to reorder its section and swipe down on its title to organize groups.
- Only normal tabs can have image previews. Private cards show a lock. A single overlay draws the selected card during a gesture. The page keeps its layout size throughout. Energy saver and disabled system animations skip the zoom. Energy saver also freezes the sky, requests smaller previews and unloads eligible pages earlier.
- Swipe along the unfocused address bar to switch. Edits and cursor position stay in memory per tab. Unfocused fields show the page URL. Tap the field again to resume. Use × while editing to discard the draft. Leaving private mode clears private drafts.
- Try `@youtube game trailers`, `@github rust` or `@steam racing`. In a regular tab, long press Search for Paste and go, Copy address and Copy without tracking tags. Link cleanup removes UTM, gclid, fbclid and yclid parameters and preserves the remaining query and fragment.

## Trails and playback

- Choose **Menu → VANTA Trails** to see a tree of regular tabs. Opening a child keeps the current page as its parent. Select a row to open it, return to its parent or close a branch after confirmation. **Restore** brings back the last branch in this session, including its pinned tabs. Relaunching restores saved HTTPS pages and their relationships.
- Hold **Menu** or use **Preferences → Toolbar** to move a control to another slot. **Reset** restores the original order. Preferences also lets you swap Bookmarks for Downloads.
- In fullscreen video, double-tap near either side to seek ten seconds on compatible pages. Pull down through the middle to exit. A short pull springs back.
- Downloads show queued, waiting, running and completed jobs. When enough data is available the list estimates speed and time remaining. Tap a completed file to open or share it using the Android chooser.

## Updates

Open **Menu → Updates** for a manual check. Daily checks are opt-in. The app checks public release metadata from GitHub in regular browsing. The request does not include browsing history. When a newer stable release contains a matching Android APK, the menu and Home show an update indicator. Use Update to open the corresponding VANTA release on GitHub. Download and installation require user action. The app does not request permission to install packages silently. Debug builds have a separate application ID.

## Browsing

Reader saves text from normal pages for offline use. Biometric locking needs Android 9+ with enrollment. Custom hosts extend the filter. Clipboard sharing requires an explicit action. The menu offers three search engines, an ad and tracker host filter and optional page translation through Google.

Normal browsing restores all saved HTTPS pages on demand and keeps the last 200 history entries. Private tabs require Android System WebView with multi-profile support. VANTA never falls back to the regular profile for a private tab. See [Privacy](../PRIVACY.md).

## VANTA Link 3.0

Scan the Windows pairing QR using the system camera or paste the pairing link in **Menu → VANTA Link**. Verify the device ID on the PC. While the panel is open in the foreground, VANTA checks that specific paired device for offers. Received addresses stay in the session list until disconnect. Clipboard access requires an explicit command.

Choose **Save for later** on a link or resume offer to keep the address and any reading or video progress in **Inbox**. Android Share also accepts individual HTTPS links with an explicit choice to open, save or cancel. Saving alone does not navigate. Inbox keeps up to 30 unique addresses in the app's local preferences, excludes private browsing and drops entries older than seven days on access. Select an entry to resume or remove it. Exact position recovery depends on the destination page.

**Inbox → Devices** lets you remember a paired Glide PC or forget it later. The app stores a recognition label locally. Forgetting the connected PC also closes the local session. Future connections still require QR pairing and approval. The phone does not discover devices in the background.

**Show my tabs** is off by default. After confirmation it shares up to 50 regular HTTPS addresses with Windows. Leaving the panel stops sharing. The listing expires on Windows within 12 seconds of its last refresh. To send a whole branch, choose **Send branch** and review the addresses. Both devices need Relay or later for Trails. A branch can contain up to 50 HTTPS links and 512 KiB of UTF-8 data. Single files can be up to 100 MiB with a known size. Batches of up to six files share an 8 MiB limit.

## Build and verification

Use JDK 17, Android SDK 35 and Gradle 8.9. Run `gradle :app:assembleDebug :app:assembleRelease` from this directory. CI verifies the debug signature, exercises the preview on an Android 15 emulator and provides an unsigned release build.

- The preview package `io.github.aqsyloo.vanta.origin.preview` uses a temporary debug signature.
- Light updates Origin 3.0 in place using `io.github.aqsyloo.vanta.origin` and the Origin signing certificate. It installs alongside Lumen 2.0 and preview builds. It does not migrate those profiles. Keep your previous app installed until you have exported the data you need.
- The Windows helper `sign-local.ps1` takes the unsigned release APK, a destination, an Android SDK apksigner JAR and an optional Java path. Use `-Initialize` only for the first release of a new identity. Future builds must reuse the same certificate. The helper verifies the signed APK and reports its hash.

## Protect the release identity

The helper keeps the encrypted PKCS#12 file and Windows user-bound DPAPI password in `%LOCALAPPDATA%\VantaSigning-Origin`. A copy of the DPAPI file alone is insufficient to recover the password on another machine. While signed in as the original user, make a separately encrypted backup of the keystore with a recoverable password in a private password manager. Never commit signing material or attach it to a build artifact.

## Controls

Swipe up from the unfocused address bar to open the tab grid. Long press an HTTPS link to open a movable, script-free Flow preview. The Glass menu includes a timer, OLED and glass controls. Visit a regular HTTPS page to access Vault and site filtering. Vault requires Android 9+ with biometric authentication and stores one local record per HTTPS origin.

Long press an image and tap Save image. Android 10+ saves supported images to Pictures/VANTA. Android 8 and 9 use the system file picker. Saving supports public HTTPS images up to 32 MiB and small embedded base64 images in regular tabs. Private, authenticated and blob-only sources may be unavailable. No broad storage permission is requested.
