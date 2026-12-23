#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
export ANDROID_USER_HOME="$HOME/.android"
export ANDROID_EMULATOR_HOME="$ANDROID_USER_HOME"
export ANDROID_AVD_HOME="$ANDROID_USER_HOME/avd"
mkdir -p capture "$ANDROID_AVD_HOME"
image="system-images;android-35;google_apis;x86_64"
sdkmanager "platform-tools" "emulator" "$image"
echo no | avdmanager create avd --name phantom --package "$image" --device pixel_6 --path "$ANDROID_AVD_HOME/phantom.avd"
test -s "$ANDROID_AVD_HOME/phantom.avd/config.ini"
if [ ! -s "$ANDROID_AVD_HOME/phantom.ini" ]; then
  printf 'avd.ini.encoding=UTF-8\npath=%s/phantom.avd\ntarget=android-35\n' "$ANDROID_AVD_HOME" > "$ANDROID_AVD_HOME/phantom.ini"
fi
"$ANDROID_HOME/emulator/emulator" -list-avds
if [ -e /dev/kvm ] && [ ! -w /dev/kvm ]; then sudo setfacl -m "u:$(id -un):rw" /dev/kvm; fi
export PATH="$ANDROID_HOME/platform-tools:$PATH"
"$ANDROID_HOME/emulator/emulator" -avd phantom -no-window -no-snapshot -no-boot-anim -no-audio -gpu swiftshader_indirect -no-metrics > emulator.log 2>&1 &
emu=$!
trap 'adb emu kill || true; tail -n 22 emulator.log' EXIT
for i in {1..120}; do
  kill -0 "$emu"
  if [[ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" == 1 ]]; then break; fi
  sleep 3
done
sleep 12
adb shell input keyevent 82
adb install -t Vanta-Pulse-1.5.0-Android.apk
pkg=io.github.aqsyloo.vanta.preview
start() {
  adb shell am start -W -n "$pkg/io.github.aqsyloo.vanta.BrowserActivity"
  sleep 3
}
screen() {
  for attempt in 1 2 3; do
    adb shell uiautomator dump /sdcard/vanta.xml
    adb exec-out cat /sdcard/vanta.xml > "capture/$1.xml"
    # The fresh AVD may display a Pixel Launcher ANR during first boot.
    if ! grep -q 'Pixel Launcher isn' "capture/$1.xml"; then break; fi
    adb shell input keyevent 4
    sleep 4
  done
  adb exec-out screencap -p > "capture/$1.png"
  grep -q "$pkg" "capture/$1.xml"
}
tap() {
  python3 - "$1" "$2" <<'PY'
import re,sys,subprocess,xml.etree.ElementTree as ET
for el in ET.parse("capture/"+sys.argv[1]+".xml").iter("node"):
    if sys.argv[2] in (el.get("content-desc"),el.get("text")):
        x,y,r,b=map(int,re.findall(r'\d+',el.get("bounds")))
        subprocess.run(["adb","shell","input","tap",str((x+r)//2),str((y+b)//2)],check=True)
        break
else:
    raise Exception("Missing "+sys.argv[2])
PY
  sleep 1
}
start
screen phone
grep -q 'Search the web' capture/phone.xml
tap phone Menu
screen menu
grep -q 'VANTA Connect' capture/menu.xml
tap menu 'VANTA Connect'
screen connect
grep -q 'vanta://pair' capture/connect.xml
adb shell input keyevent 4
sleep 1
tap phone Menu
tap menu Wallpaper
screen wallpaper
tap wallpaper Nebula
screen nebula
tap nebula Menu
tap menu Wallpaper
screen selected
grep -q 'Nebula' capture/selected.xml
tap selected Pulse
sleep 1
tap phone Menu
tap menu History
screen empty
grep -q 'No history yet' capture/empty.xml
adb shell input keyevent 4
sleep 1
tap phone 'New tab'
screen tabs
test "$(grep -o 'content-desc="Close tab"' capture/tabs.xml | wc -l)" -eq 2
tap tabs 'Search'
adb shell input text example.org
adb shell input keyevent 66
sleep 5
screen page
grep -q 'https://example.org' capture/page.xml
tap page Bookmark
tap page Bookmarks
screen bookmarks
grep -q 'https://example.org' capture/bookmarks.xml
adb shell input keyevent 4
sleep 1
screen before-language
tap before-language 'Switch to Russian'
adb shell am force-stop "$pkg"
adb shell wm size 1600x2200
adb shell wm density 300
start
screen restored
grep -q 'https://example.org' capture/restored.xml
tap restored 'Главная'
screen tablet
grep -q 'Начать поиск' capture/tablet.xml
tap tablet 'Закладки'
screen saved
grep -q 'https://example.org' capture/saved.xml
echo 'Android app launch, tabs, URL entry, bookmarks, language persistence and tablet layout passed.'
