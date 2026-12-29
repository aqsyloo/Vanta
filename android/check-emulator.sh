#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
export ANDROID_USER_HOME="$HOME/.android"
export ANDROID_EMULATOR_HOME="$ANDROID_USER_HOME"
export ANDROID_AVD_HOME="$ANDROID_USER_HOME/avd"
mkdir -p capture "$ANDROID_AVD_HOME" build/mirage-tests
javac -encoding UTF-8 -d build/mirage-tests app/src/main/java/io/github/aqsyloo/vanta/Mirage.java app/src/main/java/io/github/aqsyloo/vanta/Relay.java checks/MirageTest.java
java -cp build/mirage-tests io.github.aqsyloo.vanta.MirageTest
image="system-images;android-34;google_apis;x86_64"
sdkmanager "platform-tools" "emulator" "$image"
echo no | avdmanager create avd --name phantom --package "$image" --device pixel_6 --path "$ANDROID_AVD_HOME/phantom.avd"
test -s "$ANDROID_AVD_HOME/phantom.avd/config.ini"
if [ ! -s "$ANDROID_AVD_HOME/phantom.ini" ]; then
  printf 'avd.ini.encoding=UTF-8\npath=%s/phantom.avd\ntarget=android-34\n' "$ANDROID_AVD_HOME" > "$ANDROID_AVD_HOME/phantom.ini"
fi
"$ANDROID_HOME/emulator/emulator" -list-avds
if [ -e /dev/kvm ] && [ ! -w /dev/kvm ]; then sudo setfacl -m "u:$(id -un):rw" /dev/kvm; fi
export PATH="$ANDROID_HOME/platform-tools:$PATH"
"$ANDROID_HOME/emulator/emulator" -avd phantom -no-window -no-snapshot -no-boot-anim -no-audio -gpu off -feature -Vulkan -cores 2 -no-metrics > emulator.log 2>&1 &
emu=$!
trap 'timeout 6 adb logcat -b crash -d | tail -n 40 || true; timeout 5 adb emu kill || true; tail -n 22 emulator.log' EXIT
for i in {1..120}; do
  kill -0 "$emu"
  if [[ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" == 1 ]]; then break; fi
  sleep 3
done
sleep 12
adb shell input keyevent 82
adb install -t Vanta-Origin-3.0.0-Android-QA.apk
pkg=io.github.aqsyloo.vanta.origin.preview
start() {
  adb shell am start -W -n "$pkg/io.github.aqsyloo.vanta.BrowserActivity"
  sleep 3
}
screen() {
  for attempt in 1 2 3; do
    # Android's UiAutomation can exit 137 after writing a complete file.
    # Require a fresh, parseable hierarchy on every capture.
    local path="/sdcard/vanta-$1-$attempt-$RANDOM.xml"
    timeout 28 adb shell uiautomator dump "$path" || echo "Checking dump after UiAutomation exit for $1"
    kill -0 "$emu" || return 1
    if ! timeout 10 adb exec-out cat "$path" > "capture/$1.xml" ||
       ! python3 -c 'import sys,xml.etree.ElementTree as ET; assert ET.parse(sys.argv[1]).getroot().tag=="hierarchy"' "capture/$1.xml"; then
      if [ "$attempt" = 3 ]; then return 1; fi
      sleep 1
      continue
    fi
    # The fresh AVD may display a Pixel Launcher ANR during first boot.
    if ! grep -q 'Pixel Launcher isn' "capture/$1.xml"; then break; fi
    adb shell input keyevent 4
    sleep 4
  done
  adb shell pidof "$pkg" >/dev/null
  adb exec-out screencap -p > "capture/$1.png"
  grep -q "$pkg" "capture/$1.xml"
}
tap() {
  python3 - "$1" "$2" <<'PY'
import re,sys,subprocess,xml.etree.ElementTree as ET
nodes=list(ET.parse("capture/"+sys.argv[1]+".xml").iter("node"))
# A tab title and the plus button both announce "New tab".
for el in sorted(nodes,key=lambda node:(node.get("content-desc")!=sys.argv[2],node.get("class")!="android.widget.ImageButton")):
    if sys.argv[2]==el.get("content-desc") or sys.argv[2].casefold()==el.get("text","").casefold():
        x,y,r,b=map(int,re.findall(r'\d+',el.get("bounds")))
        subprocess.run(["adb","shell","input","tap",str((x+r)//2),str((y+b)//2)],check=True)
        break
else:
    raise Exception("Missing "+sys.argv[2])
PY
  sleep 1
}
swipe_card() {
  python3 - "$1" "$2" <<'PY'
import re,sys,subprocess,xml.etree.ElementTree as ET
nodes=ET.parse("capture/"+sys.argv[1]+".xml").iter("node")
card=next(el for el in nodes if el.get("content-desc")=="Switch to New tab")
x,y,r,b=map(int,re.findall(r'\d+',card.get("bounds")))
cx,cy=(x+r)//2,(y+b)//2
target=cx+int(float(sys.argv[2])*(r-x))
subprocess.run(["adb","shell","input","swipe",str(cx),str(cy),str(target),str(cy),"310"],check=True)
PY
  sleep 1
}
adb shell am start -W -n "$pkg/io.github.aqsyloo.vanta.BrowserActivity" --ez VantaPhotoQA true
sleep 5
screen photoPage
adb shell input swipe 490 880 490 880 1300
sleep 2
screen photoMenu
tap photoMenu "Save image"
sleep 3
screen photoSaved
grep -q 'content-desc="Menu"' capture/photoSaved.xml
adb shell ls /sdcard/Pictures/VANTA | grep -E '^VANTA-.*[.]png'
echo 'Long press image, Save image, visible PNG and live browser passed'
adb shell am force-stop "$pkg"
adb shell pm clear "$pkg"
start
screen phone
grep -q 'Search the web' capture/phone.xml
grep -q 'content-desc="VANTA actions"' capture/phone.xml
for i in {1..5}; do tap phone 'New tab'; done
screen lightCompact
grep -q 'content-desc="All tabs, 6"' capture/lightCompact.xml
python3 - <<'PY'
import re,xml.etree.ElementTree as ET
root=ET.parse("capture/lightCompact.xml")
nodes=list(root.iter("node"))
center=next(e for e in nodes if e.get("content-desc")=="VANTA actions")
bounds=lambda e:list(map(int,re.findall(r'\d+',e.get("bounds"))))
assert abs(sum(bounds(center)[::2])-sum(bounds(nodes[0])[::2]))<=4
assert sum(e.get('content-desc')=="Close tab" for e in nodes)==1
PY
tap lightCompact 'Close tab'
screen lightClosed
grep -q 'content-desc="All tabs, 5"' capture/lightClosed.xml
echo 'Origin bar alignment, compact tabs and closing passed'
adb shell am force-stop "$pkg"
adb shell pm clear "$pkg"
start
screen phone
tap phone Menu
screen menu
grep -q 'VANTA Link' capture/menu.xml
# Exercise Relay against the same freshly installed preview before the main flow.
tap menu 'VANTA Trails'
screen trails
tap trails 'New child'
screen child
grep -q 'content-desc="All tabs, 2"' capture/child.xml
tap child Menu
tap menu 'VANTA Trails'
screen tree
grep -q '↳' capture/tree.xml
tap tree 'New tab'
screen branch
tap branch 'Close branch'
screen confirmBranch
grep -q 'including pinned.*2' capture/confirmBranch.xml
tap confirmBranch Close
screen closedBranch
tap closedBranch Restore
screen restoredBranch
grep -q 'content-desc="All tabs, 2"' capture/restoredBranch.xml
tap restoredBranch Menu
tap menu Downloads
screen downloads
grep -q 'All files\|ALL FILES' capture/downloads.xml
tap downloads Active
screen glideActive
grep -q 'No active downloads' capture/glideActive.xml
tap glideActive Finished
screen glideFinished
grep -q 'No finished downloads' capture/glideFinished.xml
adb shell input keyevent 4
sleep 1
python3 - <<'PY'
import re,subprocess,xml.etree.ElementTree as ET
menu=next(e for e in ET.parse("capture/restoredBranch.xml").iter("node") if e.get("content-desc")=="Menu")
l,t,r,b=map(int,re.findall(r'\d+',menu.get("bounds")))
x,y=(l+r)//2,(t+b)//2
subprocess.run(["adb","shell","input","swipe",str(x),str(y),str(x),str(y),"950"],check=True)
PY
sleep 1
screen toolbar
tap toolbar '1    Back'
screen slots
tap slots 'Position 2'
screen reordered
grep -q '2    Back' capture/reordered.xml
tap reordered Reset
screen originalOrder
grep -q '1    Back' capture/originalOrder.xml
tap originalOrder Done
echo 'Android Trails, restore, downloads and toolbar reorder passed'
adb shell am force-stop "$pkg"
adb shell pm clear "$pkg"
share() {
  adb shell am start -W -n "$pkg/io.github.aqsyloo.vanta.BrowserActivity" \
      -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT "$1"
  sleep 2
}
# Exercise both cold start and singleTask onNewIntent. No shared URL is loaded
# before consent. Saving never opens it or imports it into browsing history.
share 'https://example.org/glide'
screen sharedLink
tap sharedLink 'Save for later'
screen glideHome
grep -q 'content-desc="All tabs, 1"' capture/glideHome.xml
adb shell am force-stop "$pkg"
start
screen inboxRestored
tap inboxRestored Inbox
screen glideInbox
tap glideInbox 'https://example.org/glide'
screen glideSaved
tap glideSaved Remove
screen glideCleared
grep -q 'Save shared links here' capture/glideCleared.xml
tap glideCleared Devices
screen glideDevices
grep -q 'Pair with a Lumen PC' capture/glideDevices.xml
tap glideDevices Done
share 'http://example.org/insecure'
screen ignoredShare
if grep -q 'Save for later' capture/ignoredShare.xml; then exit 1; fi
tap ignoredShare Menu
screen glideMenu
tap glideMenu Wallpaper
screen glideGallery
tap glideGallery Lumen
screen glideCollection
tap glideCollection 'Polar Arc'
screen glideWallpaper
tap glideWallpaper Menu
tap glideMenu Wallpaper
screen glideWallpaperSettings
tap glideWallpaperSettings Schedule
screen glideSchedule
tap glideSchedule 'Dim bright scenes'
screen glareOff
tap glareOff Apply
screen glareApplied
grep -q 'All tabs, 1' capture/glareApplied.xml
echo 'Glide Share, Inbox relaunch, deletion, device manager, strict HTTPS and wallpaper controls passed'
adb shell am force-stop "$pkg"
adb shell pm clear "$pkg"
start
screen phone
tap phone Menu
screen menu
tap menu Updates
screen updatePanel
grep -q 'Check GitHub daily' capture/updatePanel.xml
grep -q '3.0.0' capture/updatePanel.xml
tap updatePanel Done
tap phone Menu
tap menu 'VANTA Link'
screen connect
grep -q 'vanta://pair' capture/connect.xml
adb shell input keyevent 4
sleep 1
tap phone Menu
tap menu Wallpaper
screen wallpaper
tap wallpaper 'Tidal Glass'
screen nebula
tap nebula Menu
tap menu Wallpaper
screen selected
grep -q 'Tidal Glass' capture/selected.xml
tap selected Helix
screen classic
tap classic Menu
tap menu Wallpaper
screen choices
tap choices 'Blue Hour'
sleep 1
tap phone Menu
tap menu History
screen empty
grep -q 'No history yet' capture/empty.xml
adb shell input keyevent 4
sleep 1
tap phone 'New tab'
screen tabs
grep -q 'content-desc="All tabs, 2"' capture/tabs.xml
tap tabs 'Search'
adb shell input text example.org
adb shell input keyevent 66
sleep 5
screen page
grep -q 'https://example.org' capture/page.xml
python3 - <<'PY'
import re,subprocess,xml.etree.ElementTree as ET
bar=next(e for e in ET.parse("capture/page.xml").iter("node") if e.get("class")=="android.widget.EditText")
l,t,r,b=map(int,re.findall(r'\d+',bar.get("bounds")))
x,y=(l+r)//2,(t+b)//2
subprocess.run(["adb","shell","input","swipe",str(x),str(y),str(x),str(y-2*(b-t)),"240"],check=True)
PY
sleep 1
screen overview
tap overview 'Search tabs'
screen searching
grep -q 'Title, address or group' capture/searching.xml
tap searching 'Title, address or group'
adb shell input text example
sleep 1
screen filtered
grep -iq 'Switch to .*example' capture/filtered.xml
if grep -q 'Switch to New tab' capture/filtered.xml; then exit 1; fi
tap filtered Done
screen returned
tap returned 'All tabs, 2'
screen overview2
pull_card() {
  python3 - "$1" "$2" <<'PY'
import re,sys,subprocess,xml.etree.ElementTree as ET
nodes=ET.parse("capture/"+sys.argv[1]+".xml").iter("node")
card=next(el for el in nodes if el.get("content-desc")=="Switch to New tab")
l,t,r,b=map(int,re.findall(r'\d+',card.get("bounds")))
x,y=(l+r)//2,t+(b-t)//3
target=y+int((b-t)*float(sys.argv[2]))
subprocess.run(["adb","shell","input","swipe",str(x),str(y),str(x),str(target),"310"],check=True)
PY
  sleep 1
}
pull_card overview2 0.10
screen cancelledPull
grep -q 'Switch to New tab' capture/cancelledPull.xml
pull_card cancelledPull 0.5
screen blank
grep -q 'Search the web' capture/blank.xml
tap blank 'All tabs, 2'
screen overview3
swipe_card overview3 0.18
screen short
grep -q 'Switch to New tab' capture/short.xml
swipe_card short 0.85
screen single
grep -q '1 tab' capture/single.xml
if grep -q 'Switch to New tab' capture/single.xml; then exit 1; fi
tap single 'New tab'
screen second
tap second 'All tabs, 2'
screen pair
swipe_card pair -0.85
screen left
grep -q '1 tab' capture/left.xml
tap left 'New tab'
screen added
tap added 'All tabs, 2'
screen close
tap close 'Close tab, New tab'
screen remaining
grep -q '1 tab' capture/remaining.xml
tap remaining More
screen tabmenu
tap tabmenu 'Reopen closed tab'
screen reopened
grep -q 'content-desc="All tabs, 2"' capture/reopened.xml
tap reopened 'All tabs, 2'
screen reopenedGrid
tap reopenedGrid 'Close tab, New tab'
screen finalGrid
tap finalGrid More
screen pinMenu
tap pinMenu 'Pin tab'
screen pinned
grep -q '◆' capture/pinned.xml
tap pinned Menu
screen actions
tap actions Reader
screen reader
tap reader 'Save offline'
screen savedArticle
tap savedArticle Menu
screen savedMenu
tap savedMenu 'Offline reading'
screen shelf
tap shelf 'Example Domain'
screen article
grep -q 'documentation examples' capture/article.xml
tap article 'Done'
screen page
grep -q 'content-desc="All tabs, 1"' capture/page.xml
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
tap restored 'Действия VANTA'
screen tabletActions
python3 - <<'PY'
import xml.etree.ElementTree as ET
menu=ET.parse("capture/tabletActions.xml")
assert sum(e.get('text')=="HyperGlass" for e in menu.iter('node'))==1
PY
tap tabletActions 'Главная'
screen tablet
grep -q 'Начать поиск' capture/tablet.xml
tap tablet 'Закладки'
screen saved
grep -q 'https://example.org' capture/saved.xml
echo 'Android app launch, tab search, short drag, right and left swipes, close button, URL entry, bookmarks, language persistence and tablet layout passed.'
