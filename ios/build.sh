#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
output="$PWD/build"
mkdir -p "$output"
xcrun swiftc Vanta/Mirage.swift Vanta/Glide.swift MirageTests.swift -o "$output/MirageTests"
"$output/MirageTests"
build() {
  xcodebuild -project Vanta.xcodeproj -target Vanta -configuration Release -sdk "$1" \
    SYMROOT="$output/products" OBJROOT="$output/intermediates" CODE_SIGNING_ALLOWED=NO build
}
if [[ "${DEVICE_ONLY:-false}" != true ]]; then
  build iphonesimulator
  ditto -ck --keepParent "$output/products/Release-iphonesimulator/Vanta.app" "$output/Vanta-Simulator.zip"
fi
build iphoneos
work=$(mktemp -d)
mkdir "$work/Payload"
app="$work/Payload/Vanta.app"
ditto "$output/products/Release-iphoneos/Vanta.app" "$app"
plutil -lint "$app/Info.plist"
for component in "$app" "$app/PlugIns/VantaSearch.appex"; do
  test "$(plutil -extract CFBundleShortVersionString raw "$component/Info.plist")" = "1.16.0"
  test "$(plutil -extract CFBundleVersion raw "$component/Info.plist")" = "18"
done
test -n "$(plutil -extract NSPhotoLibraryAddUsageDescription raw "$app/Info.plist")"
test "$(plutil -extract UIDeviceFamily.0 raw "$app/Info.plist")" = 1
test "$(plutil -extract UIDeviceFamily.1 raw "$app/Info.plist")" = 2
test -f "$app/PlugIns/VantaSearch.appex/VantaSearch"
lipo "$app/Vanta" -verify_arch arm64
ditto -ck --keepParent "$work/Payload" "$output/Vanta-unsigned.ipa"
unzip -tq "$output/Vanta-unsigned.ipa"
shasum -a 256 "$output/Vanta-unsigned.ipa"
