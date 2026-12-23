# VANTA Phantom for Android

This 1.4.0 preview uses the Android system WebView on Android 8.0 and up. It includes a horizontal tab strip, a compact phone toolbar, a wider layout for tablets, bookmarks and English and Russian controls. Enter an HTTPS address or search with DuckDuckGo. Tapping the VANTA mark returns to an empty tab.

Tabs are held in memory. Bookmarks and language preferences stay on the device. WebView uses its standard persistent site data across tabs. Websites can run JavaScript. This preview does not include Windows Shield, private browsing, the Windows wallpaper renderer or Nexus Link.

## Build

Open the android directory in Android Studio or use JDK 17, Android SDK 35 and Gradle 8.9. Run `gradle :app:assembleDebug` from this directory. The resulting APK is in app/build/outputs/apk/debug. The GitHub workflow verifies its signature and version and uploads the APK before the emulator test.

The preview uses the package name `io.github.aqsyloo.vanta.preview` and a debug signature. Each clean CI job may use a different key. Upgrading in place requires the same signing key. Keep a release keystore outside the repository. Uninstalling clears the local bookmarks and site data.

The emulator check runs only on a dedicated Linux test runner. It installs the preview, opens example.org, checks the two-tab layout, saves a bookmark and checks persistence on a wider screen.
