# Privacy in VANTA 2.0.0 Lumen RC

The Windows preview uses `%LOCALAPPDATA%\VantaBrowser-LumenRC` and separate upgrade backups under `%LOCALAPPDATA%\VantaBackups-LumenRC`. Automatic updates start disabled. The setup and ZIP builds share this isolated profile. The Android test package uses a preview ID. The iOS build keeps the existing app ID. Back up your mobile data before testing. The sections on stable channels and paths below describe the public release.

On a first install, you can explicitly copy the Glide library into the RC profile. This includes local settings, bookmarks, history and saved tabs. The installer stores a separate copy of library.json under the RC backups folder. It does not import cookies or the password vault. Existing RC libraries are left in place.

## Lumen RC controls

An optional Windows Hello prompt locks the browser window when you switch into a selected space. These spaces still use one profile and do not have separate data stores. Website media indicators use observed page activity, not an operating system audit. Local templates retain tile layout choices.

Link permissions apply to incoming categories on one approved device during the current session. Disabling a category discards pending items for it. A look transfers only the scene number and material. A shared tab group contains up to 50 HTTPS URLs and may include sensitive URL parameters. Large file preparation can be paused on Windows. The browser retains the selected file reference and partial data in memory while the session is open. It does not resume a file after exit.

## Spaces and permissions

The profile keeps up to 12 layouts, each with up to 64 HTTPS tabs. A layout can include full addresses with query strings and fragments, titles, group names, pins, the split view and a built-in wallpaper number. Private browsing and detached windows are excluded. Review saved layouts separately from history, especially after moving tabs between spaces. The destination reopens pages using its own sessions.

The temporary camera and microphone option prevents new WebView2 permission decisions from being saved. It does not revoke previous grants or interrupt active capture.

## Glide controls

Windows stores the selected material, motion options, Dock pins and game preset with the profile. Pinned URLs can include private paths or query strings. The switcher hides previews in private browsing and streamer mode. Wallpaper schedules use the local clock.

## VANTA Link 3.0

A Windows installation stores a random value in the local profile to derive a separate recognition label for each paired mobile installation. Windows provides that label to an approved peer. Remembering a device is optional. Forgetting a device removes its local recognition entry. Each future session still needs pairing and confirmation.

Save for later keeps an accepted address, including any query string. On Windows the inbox holds up to 30 unique links in memory until exit, with a seven-day visibility limit. On iPhone and iPad it holds up to 50 in memory for the current window. Android stores up to 30 links in local app preferences and drops entries older than seven days on access. Mobile entries may include reading or video progress. Android can also receive HTTPS links via the system share menu. You choose whether to save or open the link. On iOS the Send to PC action is available from VANTA's own share sheet. Sharing an address with another app discloses it to that app.

A paired phone or tablet and a Windows PC exchange selected trails of up to 50 HTTPS addresses and their parent indices. The receiving device must accept a transfer. Closing Link on Windows ends the session. A remembered device ID helps recognition on a future pairing. Pairing still requires a new QR code and approval.

**Share my open tabs** exposes addresses to the approved peer, including paths, query strings and fragments. These can contain private information. Leave the switch off unless you trust the peer. The desktop shares eligible pages from the current space. Private tabs are excluded. Open Link views refresh the list within the session. A listing expires on the host after 12 seconds without refresh. Opening or saving a shared address can retain it in the recipient's normal history. Clipboard transfer requires a user action.

## Release checks and tab trails

The Stable channel is the default. Choosing Beta + RC also checks preview packages. The browser displays a short extract from the GitHub release notes. Switching channels disables automatic installation. You can postpone reminders and automatic staging for 24 hours. Update and restart reopens VANTA after a successful installation.

Windows checks the public aqsyloo/Vanta release list on GitHub at startup and every six hours when enabled. New profiles start with checks on. Existing choices are preserved. Private tabs, a locked browser, safe mode and active gaming suspend scheduled checks. Manual checks use the same release list. When GitHub returns 403 or 429, the Windows client reads a copy of the stable release metadata from aqsyloo.github.io/Vanta/windows-update.json. Packages still come from GitHub Releases. Requests reveal ordinary connection metadata such as an IP address and user agent. VANTA sends no history or tab contents with these requests. Turn off scheduled checks under Settings → General.

Automatic installation is a separate opt-in for the default Windows installation. VANTA downloads a Windows setup package to the temporary directory, verifies its size and SHA-256 against the release metadata and checks the file contents again on exit. Cancel an update before exiting to discard its staged package. A crash or interrupted download can leave temporary files. Matching a digest does not establish a publisher signature. Portable and custom installs use manual downloads. On mobile, manual and optional daily checks use GitHub release metadata. Download and installation require a user action.

Windows keeps unfinished address drafts in memory for the current browser session. Private tabs, Streamer mode and clear-on-exit sessions do not retain drafts across tabs. Trails link tabs within a space. Saving a trail writes titles, addresses and their relationships to the local library. Explicit Quick Peek opens the selected web address and can contact that site and its redirects.

Silk topic grouping uses local tab titles and hostnames. The optional hover preview makes an HTTPS request after a dwell, limited to a link on the same origin. The destination may redirect and observe a visit. Leave this option off to avoid loading sites on hover. Private tabs, Streamer mode and gaming mode disable automatic hover previews. The Shift shortcut remains separate. Scroll controls receive direction signals, never page text.

**Windows profiles.** Settings → General opens up to three additional local browser profiles. Each has a separate WebView2 data folder, settings, library and recovery files under %LOCALAPPDATA%/VantaBrowser-Profile-N. Pre-upgrade copies use VantaBackups-Profile-N. These are separate browsing contexts under the same Windows account. Files in Downloads, the OS clipboard and optional Nexus integration are shared. Extra profiles and backups are kept on uninstall. Exit VANTA before removing their folders manually.

## Search and saved quotes

Spotlight searches local data. Clips keeps excerpts with their titles and source addresses in the Windows library. Remove quotes from Clips when you no longer need them. Session permissions prevent new supported WebView2 decisions from being saved to the profile. They do not clear previous grants.

## Image saving

Saving from a regular Android tab writes a selected image to Pictures/VANTA or a document you choose. HTTPS images are requested separately without copying your WebView cookies. Android uses a temporary file in app cache during the operation. On Apple devices, VANTA requests add-only Photos access. If WebKit omits the menu for a small embedded image in a regular tab, VANTA can save the image directly from memory with your confirmation. Files you explicitly save outside the browser are independent of browsing history.

## Browser controls

Vault stores user-entered records locally. Apple devices use Keychain with current biometrics, Android 9+ uses Android Keystore and a biometric prompt, and Windows uses DPAPI and Windows Hello. Vault does not sync. Changing biometrics or removing a device passcode can make saved records inaccessible. Keep recoverable backups independently. Fill is an explicit action on a matching HTTPS origin in a top-level login form. The site can read filled fields. Review the origin before filling. No automatic form submission.

Flow previews contact the selected site. The preview on Android is a simplified WebView with scripting off and a dedicated profile where supported. Optional cookie rejection attempts to activate known reject buttons on supported consent banners. It cannot cover all sites. Android counts filtered requests in memory. The media controls read playback state locally.

VANTA runs without a VANTA account or a dedicated backend. This page covers Windows and the mobile tab overview. The website and downloads are hosted on GitHub.

The website reads public GitHub release metadata to show download counts. The interactive demo simulates a transfer locally.

## Mobile tab overview

On Android, iPhone and iPad, the tab grid keeps a limited set of page previews in memory. Closing a tab removes its preview from that cache. The grid does not save images to disk or send them to VANTA. Private tabs show a lock instead of a page image. Titles are still visible while viewing private tabs. Searching the grid checks titles, addresses and groups locally.

## Local files

The installer and ZIP use the same Windows account profile at `%LOCALAPPDATA%\VantaBrowser`. Safe Mode uses `VantaBrowser-Safe`. Preview builds use separate profiles.

- Snoozed tabs store the address, title, space and wake time. Time Machine snapshots store non-private pages and layout. Clearing history removes the reading positions and snooze queue. Review saved snapshots separately.
- Site rules and game exceptions can contain site names. When reading progress is enabled for a site, VANTA stores up to 200 page addresses and relative scroll positions in the library. Private tabs skip these features.
- Library data is readable JSON. It can include recent addresses, bookmarks, saved articles, preferences, notes, download records and sessions. The recovery file can contain non-private URLs after a crash. Treat exports and reports as personal data.
- WebView2 manages site storage, cookies and caches per browsing space. Clearing VANTA history leaves saved bookmarks, sessions, downloads and site data in place. Use the site data controls in the relevant space.
- Tab previews keep up to eight thumbnails in memory. Recent pages can also display thumbnails during the session. Dynamic Island shows up to five recent messages. Private tabs and Streamer Mode skip automatic preview capture.
- When you enable page text search in Tabs, VANTA reads up to approximately 96,000 characters from each eligible loaded page in the current space. It skips common form fields and editable regions. Rust compares the text locally and returns a match flag. No text index is saved. Private tabs, Streamer Mode and sleeping pages are excluded.
- Group undo stores up to five groups of addresses and labels in memory. Private tabs are excluded. Clearing history also clears the group list.
- Imported wallpapers stay in local browser storage. The optional accent sampler reads pixels from the wallpaper locally. Media controls read playback state and can change the volume of media elements in a tab.
- Shield stores daily aggregate counts by category when enabled. Older entries without a category count toward Other.
- Private tabs use WebView2 InPrivate and stay out of automatic VANTA history and recovery. Downloads, data you deliberately save and activity visible to websites or the network can persist.
- VANTA Vault uses Windows DPAPI for its local file. Keep your Windows account protected. A profile backup is intended for use under the same Windows account.
- Setup saves snapshots under `%LOCALAPPDATA%\VantaBackups` before upgrades. On a version change the browser also saves a one-time profile snapshot for ZIP upgrades, except in Safe Mode or with clear-on-exit enabled. These files can include readable history, bookmarks, recovery data and an encrypted vault. They exclude WebView2 cookies and caches. Deleting browser history or uninstalling does not remove snapshots. After checking your migration, remove unneeded copies from that folder yourself.
- Uninstall offers to move the browser profile to the Recycle Bin. Safe Mode and external downloads are separate.
- Performance Lab keeps up to an hour of resource samples and a short series of tab switch timings in memory. Gaming can show the detected game name, session times, Nexus connection state, tab counts and resource usage for up to eight sessions. Turn on Streamer Mode to clear this list and suppress game names in new reports.
- The automatic sleep guard uses two flags for edits and active media capture in the top-level document. The toolbar also uses the document language tag to offer translation. The link preview listens for a Shift press. When enabled, it can open the hovered link in a temporary private view, which contacts the destination. The Mini window shortcut is registered with Windows only after you choose a combination. The sleep guard does not collect typed text, field names, audio or video. Embedded frames and custom editors may escape detection. Save work before closing or unloading a tab.

## VANTA Lens

On Windows, Lens uses the installed Windows OCR languages to recognize text in a selected image locally. Choosing Translate sends the extracted text to Google. Check it for personal details first.

## VANTA Connect

Sharing progress includes the HTTPS address, relative reading position and, where available, video time. Only share public pages you trust. Connect 4 supports one file up to 100 MiB. The Windows host buffers one large transfer in memory. Phones stage incoming chunks in temporary storage until complete. A batch can include up to six files totaling 8 MiB. Windows can retain the latest outgoing item and up to four recent short links or texts per device in memory for manual retry until you close the panel.

You can send groups of up to 50 HTTPS tabs. Review the addresses before importing. Windows keeps the most recent 12 transfer events in the panel, including direction, type, size and time. Closing the panel clears that list.

When pairing, a mobile installation sends a random installation ID. If you choose Remember device, Windows keeps a hash of this ID on this profile. Forget device clears that hint. Recognition never approves a connection. Confirm the current code each time. Clipboard text is read only after a paste or share action. Bookmark exchange merges HTTPS links on request and does not propagate deletions.

Choosing Show QR code opens a temporary HTTPS listener on a private IPv4 interface. The QR link contains a one-use pairing secret and the certificate fingerprint. Keep it private, including clipboard copies. Check the six-character device ID before approving a phone. Devices and pending transfers are held in memory. Closing the panel or ending the 15-minute session stops pairing and clears the queues. Refresh on mobile to check for offers. Accepting a tab contacts the destination. Accepted bookmarks and files persist on the receiving device. Transfers use no cloud relay. Only use this feature on a trusted local network.

Reader saves plain text only on request, up to 200,000 characters per page. Saved copies are separate from browsing history. The last 12 closed normal tabs can be reopened during the session. Optional biometric authentication gates access to private tabs. Unloading eligible pages can lose dynamic page state.

On mobile, ordinary tab URLs, groups, history and bookmarks are stored on the device. Private tabs are excluded from history and restore. iOS uses nonpersistent website storage. Android uses a separate WebView profile and attempts to remove it after the last private tab closes and on restart. A crash may leave this profile on disk until cleanup succeeds. Downloads, translation and Connect are unavailable in private tabs. The built-in filter is a short local list of advertising and analytics hosts, not comprehensive protection.

## Network connections

Web pages, searches and links contact their destinations. Translation sends selected text or a page address to Google when requested. Weather uses the configured city with wttr.in. Exchange rate tools can contact open.er-api.com. GitHub hosts updates, releases and repository data. Optional services and the WebView2 runtime have their own data practices.

Shield can refresh domain lists from easylist.to. It supports a subset of EasyList and EasyPrivacy rules. Site exceptions and list refresh controls are available in the browser. Startup release checks can be disabled. Automatic installation on exit is opt-in and limited to the standard installation folder. VANTA verifies the download against the GitHub asset digest. The Windows binaries are unsigned.

For support, redact addresses and personal details before posting to [GitHub Issues](https://github.com/aqsyloo/Vanta/issues). Never attach your profile or vault.
