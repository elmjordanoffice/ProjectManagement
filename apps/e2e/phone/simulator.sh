#!/usr/bin/env bash
# Starts a new iPhone in Apple's simulator, on a Mac, in place of the one that ran before: apps/e2e/phone/simulator.sh <kind> <language>
# <kind> as Xcode names it ("iPhone 17"), <language> as en-US or ar-SA.
set -euo pipefail
kind=$1 language=$2
xcrun simctl shutdown all
id=$(xcrun simctl create walk "$kind")
xcrun simctl bootstatus "$id" -b > /dev/null
xcrun simctl spawn "$id" defaults write -g AppleLanguages -array "$language"
xcrun simctl spawn "$id" defaults write -g AppleLocale -string "${language/-/_}"
# The keyboard's own lesson, which would lie over the page.
xcrun simctl spawn "$id" defaults write com.apple.keyboard.preferences DidShowContinuousPathIntroduction -bool true
# The system starts once more, in that language.
xcrun simctl shutdown "$id"
xcrun simctl bootstatus "$id" -b > /dev/null
echo "$kind, $(xcrun simctl spawn "$id" defaults read -g AppleLocale), $(xcrun simctl list devices booted | grep -- '--' | head -1)"
