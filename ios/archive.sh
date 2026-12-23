#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
: "${APPLE_TEAM_ID:?Set your Apple Developer team ID}"
: "${BUNDLE_ID:?Set the registered app identifier}"
xcodebuild -project Vanta.xcodeproj -scheme Vanta -destination 'generic/platform=iOS' \
  -archivePath "$PWD/build/Vanta.xcarchive" -configuration Release \
  DEVELOPMENT_TEAM="$APPLE_TEAM_ID" PRODUCT_BUNDLE_IDENTIFIER="$BUNDLE_ID" CODE_SIGN_STYLE=Automatic archive
