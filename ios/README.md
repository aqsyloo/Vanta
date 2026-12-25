# VANTA Mirage for iPhone and iPad

Sign both the Vanta app and the embedded VantaSearch widget with matching provisioning profiles. Use Connect 4 on both devices for a single file up to 100 MiB. Batches share an 8 MiB limit.

The search bar, tab picker and shortcut dock use grouped glass with a solid alternative for Reduce Transparency or Increase Contrast. The address stays left-aligned while editing.

Mirage 1.14.0 uses SwiftUI and WKWebView on iOS and iPadOS 16 or later. The numbered button opens a searchable tab grid. On iPhone, the page menu opens Settings and tools, where you can choose Compact, Bottom or Top. iPad keeps a horizontal tab strip. Selecting a card expands the page from the card position. Reduce Motion skips the zoom. Tap a card to switch. Swipe it left or right, or use ×, to close it. Normal page snapshots are cached in memory only. Private tabs show a lock. Open the menu for private tabs, groups, history, downloads, search engines, wallpapers and the optional third-party host filter. Normal sessions restore saved URLs on demand. Inactive pages load on selection. Private tabs use nonpersistent data stores. Translation is opt-in and shares the current URL with Google.

## Mirage controls

- Drag the address bar upward to shrink the page into the tab overview. Reverse the motion before release to stay on the page. Pull down from the small handle at the top of a card to open it. Short pulls spring back. Horizontal swipes close a tab. Hold a card to pin, duplicate, preview or close it. Private cards omit Flow. Use the tab counter while editing to keep a draft in that tab only. Done discards the draft. Drafts never enter session storage.
- Switch between regular and private tabs using the page menu or the overview. On iPad, drop an HTTPS link on a tab or on + to open a separate tab in the same mode and group. The original page remains in place.
- Try @youtube, @github or @steam followed by a search term. Requests are made only when you submit. Choose any of the 50 scenes from Settings. Reduce Motion and Energy Saver freeze the background.

## GitHub updates

In a regular tab, choose Page menu → Settings and tools → Check for updates. Enable automatic checks to query the GitHub releases API on foreground entry, at most once per day per running session after a successful check. This is off by default. Requests use an ephemeral URL session without browser cookies or tab data. Only newer stable versions with a matching Vanta-unsigned.ipa download show an update link in the page menu and settings. Open the release to download and sign it manually. VANTA never installs an IPA automatically.

## Setup and testing

The macOS build runs Foundation checks for release eligibility, gesture thresholds and search encoding. Simulator checks also cover invalid drops, per-tab drafts, return gestures and saving an image.

For Connect, scan the one-time Windows QR with Camera or paste the private link. Check that the device code matches before approving on the desktop. Tap Refresh for pending transfers. See [Privacy](../PRIVACY.md).

Open Vanta.xcodeproj in Xcode and choose the Vanta target and an iPhone or iPad simulator. Run `bash ios/build.sh` from the repository root on macOS to build both the simulator app and an unsigned device IPA. GitHub Actions uploads both packages, then uses `bash ios/check-simulators.sh` to install and launch the app on two disposable simulators and capture their start screens. Run the smoke script only on a dedicated test Mac. It chooses the first available shut-down iPhone and iPad simulators. The unsigned IPA is a development artifact and cannot be installed directly.

## Signed distribution

Select the appropriate Apple Developer team in Signing & Capabilities and use a bundle identifier registered to that team. Choose a generic iOS device, then Product → Archive. In Organizer, use Distribute App with the distribution method enabled for that account. Choose the export option for a signed IPA or upload to App Store Connect for TestFlight. Keep certificates and provisioning profiles outside the repository. No signing material is used by the build workflow.

To prepare an archive with a local Xcode account, set APPLE_TEAM_ID and BUNDLE_ID and run `bash ios/archive.sh` from the repository root. Open ios/build/Vanta.xcarchive in Organizer. Archiving alone does not publish to TestFlight.

## Glass controls

Drag a top tab to reorder its section. Pin the active page, reopen a normal tab or close all tabs in this mode from the overview menu. Swipe along the bottom address bar to switch. Reader saves plain text from normal pages for offline use. Energy saver freezes the sky and releases eligible inactive pages sooner. Biometric locking is optional and requires enrollment. Custom hosts extend the third-party filter. Clipboard sharing requires an explicit action.

Long press an image and use the system Save to Photos action. In a regular tab, VANTA also offers Save to Photos for small embedded PNG, JPEG, GIF and WebP images when WebKit does not present its own menu. The app declares add-only access. If access was previously denied, review Photos access for VANTA in Settings.
