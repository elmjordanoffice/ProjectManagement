#!/usr/bin/env bash
# Starts Google's emulator as a phone, in place of one that ran before: apps/e2e/phone/emulator.sh <graphics> <language> <width>x<height> <density>
# <graphics> is what the emulator's `-gpu` takes. Its own log is emulator.log, for when it ends by itself.
set -euo pipefail
graphics=$1 language=$2 size=$3 density=$4
image='system-images;android-36;google_apis;x86_64'
tools=$ANDROID_HOME/cmdline-tools/latest/bin
adb=$ANDROID_HOME/platform-tools/adb
export ANDROID_AVD_HOME=${ANDROID_AVD_HOME:-$PWD/../avd}

ready() {
  timeout 600 "$adb" wait-for-device shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 2; done' || { tail -40 emulator.log; exit 1; }
  # It says so before its own first screen stands.
  timeout 120 "$adb" shell 'while ! dumpsys window displays | grep -q "mCurrentFocus=Window"; do sleep 1; done' || true
  # A machine this slow lets the phone's own start screen hang, and the system asks over our app what to do about it. Now it just ends it.
  "$adb" shell settings put global hide_error_dialogs 1
}

if [ -f emulator.pid ]; then
  kill "$(cat emulator.pid)" 2>/dev/null || true
  sleep 5
else
  (yes || true) 2>/dev/null | "$tools/sdkmanager" --licenses > /dev/null
  "$tools/sdkmanager" --install platform-tools emulator "$image" > /dev/null
fi
mkdir -p "$ANDROID_AVD_HOME"
echo no | "$tools/avdmanager" create avd --force --name phone --package "$image" --device pixel_6 > /dev/null
printf 'hw.cpu.ncore=4\nhw.ramSize=4096\nhw.keyboard=yes\ndisk.dataPartition.size=4096M\n' >> "$ANDROID_AVD_HOME/phone.avd/config.ini"
nohup "$ANDROID_HOME/emulator/emulator" -avd phone -no-window -gpu "$graphics" -no-snapshot -no-metrics -noaudio -no-boot-anim > emulator.log 2>&1 &
echo $! > emulator.pid
ready
if [ "$language" != en-US ]; then
  # As Android's own page on languages has it. The system starts once more, in that language.
  "$adb" root > /dev/null
  "$adb" wait-for-device shell "setprop persist.sys.locale $language; setprop sys.boot_completed 0; stop; sleep 5; start"
  ready
fi
"$adb" shell "wm size $size; wm density $density; settings put secure show_ime_with_hard_keyboard 0"
head -2 emulator.log
echo "Android $("$adb" shell getprop ro.build.version.release), $("$adb" shell getprop persist.sys.locale), $size, graphics by $graphics"
