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
  test "$(plutil -extract CFBundleShortVersionString raw "$component/Info.plist")" = "3.0.0"
  test "$(plutil -extract CFBundleDisplayName raw "$component/Info.plist")" = "VANTA Origin"
  test "$(plutil -extract CFBundleVersion raw "$component/Info.plist")" = "30104"
done
test -n "$(plutil -extract NSPhotoLibraryAddUsageDescription raw "$app/Info.plist")"
test "$(plutil -extract UIDeviceFamily.0 raw "$app/Info.plist")" = 1
test "$(plutil -extract UIDeviceFamily.1 raw "$app/Info.plist")" = 2
test -f "$app/PlugIns/VantaSearch.appex/VantaSearch"
lipo "$app/Vanta" -verify_arch arm64
ditto -ck --keepParent "$work/Payload" "$output/Vanta-unsigned.ipa"
unzip -tq "$output/Vanta-unsigned.ipa"
# Derive an independent single-target device archive, keeping file modes.
standalone="$work/standalone/Payload"
mkdir -p "$standalone"
ditto "$app" "$standalone/Vanta.app"
mv "$standalone/Vanta.app/PlugIns" "$work/optional-extensions"
test -x "$standalone/Vanta.app/Vanta"
cmp "$app/Vanta" "$standalone/Vanta.app/Vanta"
ditto -ck --keepParent "$standalone" "$output/Vanta-AppOnly-unsigned.ipa"
unzip -tq "$output/Vanta-AppOnly-unsigned.ipa"
if unzip -Z1 "$output/Vanta-AppOnly-unsigned.ipa" | grep -E 'PlugIns/|[.]appex/'; then exit 1; fi
cd "$output"
shasum -a 256 Vanta-unsigned.ipa Vanta-AppOnly-unsigned.ipa | tee SHA256SUMS-iOS.txt
