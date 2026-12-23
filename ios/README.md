# VANTA Phantom for iPhone and iPad

This is a SwiftUI and WKWebView prototype for iOS and iPadOS 16 or later. Each tab owns a WebKit view. A horizontal tab strip, compact or wide controls, bookmarks, URL entry, DuckDuckGo search, swipe navigation and language selection are available. Tabs are held in memory. Bookmarks and language are stored on the device. Standard WebKit website data persists between launches. The app does not import the Windows profile or include the Windows filter engine, Gaming mode or Nexus Link.

Open Vanta.xcodeproj in Xcode and choose the Vanta target and an iPhone or iPad simulator. Run `bash ios/build.sh` from the repository root on macOS to build both the simulator app and an unsigned device IPA. GitHub Actions uploads both packages, then uses `bash ios/check-simulators.sh` to install and launch the app on two disposable simulators and capture their start screens. Run the smoke script only on a dedicated test Mac. It chooses the first available shut-down iPhone and iPad simulators. The unsigned IPA is a development artifact and cannot be installed directly.

## Signed distribution

Select the appropriate Apple Developer team in Signing & Capabilities and use a bundle identifier registered to that team. Choose a generic iOS device, then Product → Archive. In Organizer, use Distribute App with the distribution method enabled for that account. Choose the export option for a signed IPA or upload to App Store Connect for TestFlight. Keep certificates and provisioning profiles outside the repository. No signing material is used by the build workflow.
