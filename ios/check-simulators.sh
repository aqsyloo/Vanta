#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
app="$PWD/build/products/Release-iphonesimulator/Vanta.app"
bundle=$(plutil -extract CFBundleIdentifier raw "$app/Info.plist")
mkdir -p build/screens
device=""
shutdown() {
  if [ -n "$device" ]; then
    xcrun simctl shutdown "$device" || true
    device=""
  fi
}
trap shutdown EXIT
stage=all
if (( $# == 2 )) && [[ "$2" = screens || "$2" = tests ]]; then
  stage="$2"
  set -- "$1"
fi
families=("$@")
if [[ $# == 0 ]]; then families=(iPhone iPad); fi
for family in "${families[@]}"; do
  if [[ "$stage" = tests ]]; then
    device=$(cat build/phone-udid)
    test -n "$device"
  else
  device=$(xcrun simctl list devices available -j | node -e '
    const devices = JSON.parse(require("fs").readFileSync(0, "utf8")).devices;
    const runtimes = Object.keys(devices).filter(k=>k.includes(".iOS-")).sort((a,b)=>b.localeCompare(a,"en",{numeric:true}));
    runtimes.sort((a,b)=>Number(b.includes("iOS-18-"))-Number(a.includes("iOS-18-")));
    for (const runtime of runtimes) {
      const match = devices[runtime].find(d=>d.name.startsWith(process.argv[1]) && d.state === "Shutdown");
      if (match) {
        console.error("Testing", match.name, runtime);
        console.log(match.udid);
        process.exit(0);
      }
    }
    throw Error("No suitable simulator for "+process.argv[1]);
  ' "$family")
  xcrun simctl boot "$device"
  xcrun simctl bootstatus "$device"
  xcrun simctl install "$device" "$app"
  # Exercise both localizations on disposable simulators.
  lang=en
  if [ "$family" = iPad ]; then lang=ru; fi
  data=$(xcrun simctl get_app_container "$device" "$bundle" data)
  test -n "$data" && test -d "$data/tmp"
  launched=$(xcrun simctl launch "$device" "$bundle" -AppleLanguages "($lang)" -VantaTabsQA YES)
  pid=$(echo "$launched" | awk 'END {print $NF}')
  [[ "$pid" =~ ^[0-9]+$ ]]
  for attempt in {1..240}; do
    kill -0 "$pid"
    if [[ -s "$data/tmp/home-visible" ]]; then break; fi
    sleep 1
  done
  test -s "$data/tmp/home-visible"
  sleep 5
  kill -0 "$pid"
  xcrun simctl io "$device" screenshot "build/screens/$family.png"
  test -s "build/screens/$family.png"
  touch "$data/tmp/show-tabs"
  for attempt in {1..240}; do
    kill -0 "$pid"
    if [[ -s "$data/tmp/tabs-visible" ]]; then break; fi
    sleep 1
  done
  test -s "$data/tmp/tabs-visible"
  sleep 4
  kill -0 "$pid"
  xcrun simctl io "$device" screenshot "build/screens/$family-tabs.png"
  test -s "build/screens/$family-tabs.png"
  touch "$data/tmp/show-trails"
  for attempt in {1..120}; do
    kill -0 "$pid"
    if [[ -f "$data/tmp/trails-visible" ]]; then break; fi
    sleep 1
  done
  test -f "$data/tmp/trails-visible"
  sleep 3
  kill -0 "$pid"
  xcrun simctl io "$device" screenshot "build/screens/$family-trails.png"
  test -s "build/screens/$family-trails.png"
  touch "$data/tmp/show-inbox"
  for attempt in {1..120}; do
    kill -0 "$pid"
    if [[ -s "$data/tmp/inbox-visible" ]]; then break; fi
    sleep 1
  done
  test -s "$data/tmp/inbox-visible"
  # onAppear can fire well before the sheet has animated in on a slow simulator.
  if [[ "$family" = iPad ]]; then sleep 16; else sleep 3; fi
  kill -0 "$pid"
  xcrun simctl io "$device" screenshot "build/screens/$family-inbox.png"
  test -s "build/screens/$family-inbox.png"
  if [ "$family" = iPhone ]; then
    xcrun simctl terminate "$device" "$bundle"
    if [[ "$stage" = screens ]]; then
      printf '%s' "$device" > build/phone-udid
      device=""
      continue
    fi
  fi
  fi
  if [ "$family" = iPad ]; then
    # Verify an interactive inbox independently of the screenshot timing.
    xcrun simctl terminate "$device" "$bundle"
    result="$PWD/build/Inbox.xcresult"
    xcodebuild test -resultBundlePath "$result" -project Vanta.xcodeproj -scheme Vanta -configuration Debug \
      -destination "platform=iOS Simulator,id=$device" -parallel-testing-enabled NO \
      -only-testing:VantaUITests/TabGridUITests/testGlideInboxDismissesWithoutNavigation
    xcrun xcresulttool export attachments --path "$result" --output-path "$PWD/build/inbox-attachments"
    node -e '
      const dir=process.argv[1],fs=require("fs");
      const tests=JSON.parse(fs.readFileSync(dir+"/manifest.json","utf8"));
      const item=tests.flatMap(t=>t.attachments||[]).find(a=>a.suggestedHumanReadableName?.startsWith("GlideInbox"));
      if (!item) throw Error("No interactive inbox screenshot");
      fs.copyFileSync(dir+"/"+item.exportedFileName,"build/screens/iPad-interactive.png");
    ' "$PWD/build/inbox-attachments"
  fi
  if [ "$family" = iPhone ]; then
    xcrun simctl privacy "$device" grant photos-add "$bundle"
    result="$PWD/build/Photo.xcresult"
    status=0
    touch "$PWD/build/before-save"
    xcodebuild test -resultBundlePath "$result" -project Vanta.xcodeproj -scheme Vanta -configuration Debug \
      -destination "platform=iOS Simulator,id=$device" -parallel-testing-enabled NO \
      -only-testing:VantaUITests/TabGridUITests || status=$?
    dcim="$HOME/Library/Developer/CoreSimulator/Devices/$device/data/Media/DCIM"
    if [ ! -d "$dcim" ]; then echo 'Missing DCIM directory'; status=1; else
      find "$dcim" -type f -newer "$PWD/build/before-save" -print | tee "$PWD/build/saved-photos"
      if ! grep -Eiq '[.](png|heic|jpe?g)$' "$PWD/build/saved-photos"; then echo 'Missing saved photo'; status=1; fi
    fi
    if xcrun xcresulttool export attachments --path "$result" --output-path "$PWD/build/attachments"; then
      menu=$(node -e '
        const dir=process.argv[1]
        for (const test of JSON.parse(require("fs").readFileSync(dir+"/manifest.json","utf8"))) {
          const menu=test.attachments?.find(a=>a.suggestedHumanReadableName?.startsWith("PhotoMenu"))
          if(menu){console.log(dir+"/"+menu.exportedFileName);break}
        }
      ' "$PWD/build/attachments")
      if [ -f "$menu" ]; then cp "$menu" build/screens/iPhone-photo.png; fi
    fi
    if [ "$status" -ne 0 ]; then exit "$status"; fi
  fi
  shutdown
done
