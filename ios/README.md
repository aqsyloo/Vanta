# VANTA Glide for iPhone and iPad

Sign both the Vanta app and the embedded VantaSearch widget with matching provisioning profiles. VANTA Link 3.0 accepts one file up to 100 MiB or up to six files totaling 8 MiB.

The search bar, tab picker and shortcut dock use grouped glass with a solid alternative for Reduce Transparency or Increase Contrast. The address stays left-aligned while editing. Swipe horizontally on either the compact or full bar to preview the adjacent tab. Reverse before releasing to stay on the page.

Glide 1.16.0 (build 18, RC2) uses SwiftUI and WKWebView on iOS and iPadOS 16 or later. The numbered button opens a searchable tab grid. On iPhone, the page menu opens Settings and tools, where you can choose Compact, Bottom or Top. iPad keeps a horizontal tab strip. Selecting a card expands the page from the card position. Reduce Motion skips the zoom. Tap a card to switch. Swipe it left or right, or use ×, to close it. Normal page snapshots are cached in memory only. Private tabs show a lock. Open the menu for private tabs, groups, history, downloads, search engines, wallpapers and the optional third-party host filter. Normal sessions restore saved URLs on demand. Inactive pages load on selection. Private tabs use nonpersistent data stores. Translation is opt-in and shares the current URL with Google.

## Glide controls

- Choose Crystal, Frost or Obsidian in Settings. Obsidian and Energy Saver use solid surfaces. When scrolling a long page, the collapsed address stays on the same edge and keeps the iPhone tab counter within reach. Tap the address to bring the controls back.
- Hold a regular HTTPS link for its destination card. Open the page in Flow or send it to Windows. Share in VANTA opens the iOS share sheet with a Send to PC via VANTA Link action. Confirm the destination and tap Send this link in VANTA. The custom action is available inside this browser.
- Link → Save for later puts an accepted HTTPS page and its optional reading or video position in this window's inbox. Up to 50 distinct links stay in memory across disconnects. Tap a link to open and remove it, or swipe to discard. Quitting the app clears the inbox.
- Remember this PC stores a recognition hint on this device for up to 12 PCs. You still need a new QR code and Windows approval for each session. Forget removes the hint and disconnects the current session if it matches. The status shows an active connection while Link is open.
- Downloads supports search, image filtering and multi-selection. Use Select to share several saved files together.

- Open a link in a new tab to start a branch. Tap Trails from the page menu or tab grid to navigate the tree. Each branch has commands to close or send it, including its descendants. Restore the last closed branch in this window. Only regular HTTPS pages are restored after a relaunch.
- In the Compact bar settings, pick a shortcut for Downloads, Trails or VANTA Link and place the tab counter on either side. The Video submenu supports fullscreen and 10-second jumps. The media row also offers fullscreen for a playing video. Embedded players can restrict these actions. Tap a download in the activity row to see progress, cancel a transfer or share a completed file.
- On supported iPads, use Open in new window or ⌘N to open a regular page in a separate window. This window has its own live tab list and leaves the primary window’s saved session intact.
- In VANTA Link, confirm the device code on Windows. The open sheet refreshes pairing and offers every three seconds, only in the foreground. Choose Accept and open for a page or a reading position, or inspect a received branch and tap Add tabs. A branch supports 1–50 HTTPS pages and a maximum encoded size of 512 KiB. Received tab links remain in memory until disconnection.
- Show my tabs is off by default. When enabled it shares the first 50 regular HTTPS links from this window with the paired PC. Closing Link or leaving the foreground turns sharing off. A listing expires on the PC after 12 seconds without refresh. Private tabs are excluded. Clipboard transfers always require a tap.

## Tab gestures

- Drag the address bar upward to shrink the page into the tab overview. Reverse the motion before release to stay on the page. Pull up or down from the small handle at the top of a card to open it. Short pulls spring back. Horizontal swipes close a tab. Hold a card to pin, duplicate, preview or close it. Private cards omit Flow. Use the tab counter while editing to keep a draft in that tab only. Done discards the draft. Drafts never enter session storage.
- Switch between regular and private tabs using the page menu or the overview. On iPad, drop an HTTPS link on a tab or on + to open a separate tab in the same mode and group. The original page remains in place.
- Try @youtube, @github or @steam followed by a search term. Requests are made only when you submit. Choose any of the 62 scenes from Settings. Liquid, Void, Silk and Aurora each add three designs. Adjust motion speed, dim bright scenes or rotate wallpaper on an hourly or six-hour local schedule that repeats daily. Reduce Motion and Energy Saver freeze the animation.

## GitHub updates

In a regular tab, choose Page menu → Settings and tools → Check for updates. Enable automatic checks to query the GitHub releases API on foreground entry, at most once per day per running session after a successful check. This is off by default. Requests use an ephemeral URL session without browser cookies or tab data. Only newer stable versions with a matching Vanta-unsigned.ipa download show an update link in the page menu and settings. Open the release to download and sign it manually. VANTA never installs an IPA automatically.

## Setup and testing

The macOS build runs Foundation checks for branch encoding, transfer validation, release eligibility, gesture thresholds and search encoding. Simulator checks also cover invalid drops, per-tab drafts, return gestures, branch restoration, private tab exclusion, the Trails sheet and saving an image.

For VANTA Link, scan the one-time Windows QR with Camera or paste the private link. Check that the device code matches before approving on the desktop. Tap Refresh to retry after an interruption. See [Privacy](../PRIVACY.md).

Open Vanta.xcodeproj in Xcode and choose the Vanta target and an iPhone or iPad simulator. Run `bash ios/build.sh` from the repository root on macOS to build both the simulator app and an unsigned device IPA. GitHub Actions uploads both packages, then uses `bash ios/check-simulators.sh` to install and launch the app on two disposable simulators and capture their start screens, tab grids and Trails views. Run the smoke script only on a dedicated test Mac. It chooses the first available shut-down iPhone and iPad simulators. The unsigned IPA is a development artifact and cannot be installed directly.

## Signed distribution

Select the appropriate Apple Developer team in Signing & Capabilities and use a bundle identifier registered to that team. Choose a generic iOS device, then Product → Archive. In Organizer, use Distribute App with the distribution method enabled for that account. Choose the export option for a signed IPA or upload to App Store Connect for TestFlight. Keep certificates and provisioning profiles outside the repository. No signing material is used by the build workflow.

To prepare an archive with a local Xcode account, set APPLE_TEAM_ID and BUNDLE_ID and run `bash ios/archive.sh` from the repository root. Open ios/build/Vanta.xcarchive in Organizer. Archiving alone does not publish to TestFlight.

## Glass controls

Drag a top tab to reorder its section. Pin the active page, reopen a normal tab or close all tabs in this mode from the overview menu. Swipe along the bottom address bar to switch. Reader saves plain text from normal pages for offline use. Energy saver freezes the sky and releases eligible inactive pages sooner. Biometric locking is optional and requires enrollment. Custom hosts extend the third-party filter. Clipboard sharing requires an explicit action.

Long press an image and use the system Save to Photos action. In a regular tab, VANTA also offers Save to Photos for small embedded PNG, JPEG, GIF and WebP images when WebKit does not present its own menu. The app declares add-only access. If access was previously denied, review Photos access for VANTA in Settings.
